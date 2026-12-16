// Measured wall-line calibration for the level, vertical-preserving compositor.
// The image supplies the perspective; a prompt's requested angle is not evidence.
const assert=require('assert/strict');
const LIMIT_DEG=.5;
const rad=n=>n*Math.PI/180;
function horizontalScale(camera){
  const yaw=rad(camera.yaw);
  const principalX=camera.principal_x??camera.cx;
  return camera.ppi*Math.cos(yaw)-(camera.cx-principalX)*Math.sin(yaw)/camera.distance;
}
function segment(entry,family){
  assert(entry&&typeof entry.label==='string'&&entry.label.trim().length>3,'Name the actual wall feature');
  const p=entry.points;
  assert(Array.isArray(p)&&p.length===2&&p.every(q=>Array.isArray(q)&&q.length===2&&q.every(v=>Number.isFinite(v)&&v>=0&&v<=2000)),'Measure endpoints on the normalized 2000px background');
  const dx=p[1][0]-p[0][0],dy=p[1][1]-p[0][1],length=Math.hypot(dx,dy);
  assert(length>=120,'Wall reference segment is too short');
  if(family==='horizontal')assert(Math.abs(dx)>Math.abs(dy),'Use edges physically horizontal along the same wall');
  if(family==='vertical')assert(Math.atan2(Math.abs(dx),Math.abs(dy))*180/Math.PI<=LIMIT_DEG,'Wall verticals converge or roll: this level-camera renderer cannot match them');
  return {points:p,a:-dy/length,b:dx/length,c:(dy*p[0][0]-dx*p[0][1])/length};
}
function angleError(points,vp){
  const [p,q]=points,dx=q[0]-p[0],dy=q[1]-p[1],vx=vp[0]-(p[0]+q[0])/2,vy=vp[1]-(p[1]+q[1])/2;
  return Math.atan2(Math.abs(dx*vy-dy*vx),Math.abs(dx*vx+dy*vy))*180/Math.PI;
}
function measureWall(e){
  assert(e&&Array.isArray(e.horizontal_lines)&&e.horizontal_lines.length>=2,'Oblique scene needs measured wall_perspective.horizontal_lines, not a guessed angle');
  assert(Array.isArray(e.vertical_lines)&&e.vertical_lines.length>=2,'Measure at least two upright vertical references');
  const lines=e.horizontal_lines.map(x=>segment(x,'horizontal'));
  e.vertical_lines.forEach(x=>segment(x,'vertical'));
  assert(typeof e.angle_basis==='string'&&e.angle_basis.trim().length>=20,'Describe the independent angle estimate and its uncertainty; no fixed +/-25 default');
  assert(new Set(e.horizontal_lines.map(x=>x.label)).size===lines.length,'Use different architectural features');
  const means=lines.map(l=>(l.points[0][1]+l.points[1][1])/2);
  assert(Math.max(...means)-Math.min(...means)>=200,'Wall references must span different heights');
  let aa=0,ab=0,bb=0,ac=0,bc=0;
  for(const l of lines){aa+=l.a*l.a;ab+=l.a*l.b;bb+=l.b*l.b;ac+=l.a*l.c;bc+=l.b*l.c;}
  const det=aa*bb-ab*ab;
  assert(det>1e-8,'Wall lines are parallel/unstable: do not invent a side-view vanishing point');
  const vp=[(ab*bc-bb*ac)/det,(ab*ac-aa*bc)/det];
  assert(vp.every(Number.isFinite)&&Math.abs(vp[0])<1e7,'Unstable wall vanishing point');
  assert(vp[0]<0||vp[0]>2000,'Wall view is outside this restrained camera model');
  const residuals=lines.map(l=>angleError(l.points,vp));
  assert(Math.max(...residuals)<=LIMIT_DEG,'Architectural references contradict one another; inspect or regenerate the room');
  return {vanishing_point:vp,residual_degrees:residuals};
}
function validateWallPerspective(camera,front,e){
  const measured=measureWall(e),t=rad(camera.yaw);
  assert(Math.abs(camera.yaw)>0,'Oblique scene needs a genuine side view');
  assert(Math.sign(measured.vanishing_point[0]-camera.cx)===Math.sign(camera.yaw),'Visible side is reversed relative to the wall');
  const cameraVp=[(camera.principal_x??camera.cx)+camera.ppi*camera.distance/Math.tan(t),camera.horizon];
  const wallErrors=e.horizontal_lines.map(l=>angleError(l.points,cameraVp));
  const faceErrors=[[front[0],front[1]],[front[3],front[2]]].map(p=>angleError(p,measured.vanishing_point));
  assert(Math.max(...wallErrors,...faceErrors)<=LIMIT_DEG,'Artwork perspective disagrees with measured wall lines; recalibrate yaw/distance/horizon together');
  return {...measured,camera_vanishing_point:cameraVp,wall_error_degrees:wallErrors,face_error_degrees:faceErrors};
}
function calibrateCamera(m){
  const measured=measureWall(m.wall_perspective),[vx,horizon]=measured.vanishing_point,a=m.anchor;
  assert(a&&[a.left_x,a.right_x,a.width_in].every(Number.isFinite)&&a.left_x>=0&&a.right_x<=2000&&a.right_x>a.left_x&&a.width_in>=30&&a.width_in<=150,'Specify observed wall-parallel anchor span and plausible physical width');
  assert(typeof a.reference==='string'&&a.reference.length>10,'Describe the actual scale reference and its wall relationship');
  assert(Number.isFinite(m.yaw_estimate)&&Math.abs(m.yaw_estimate)>0&&Math.abs(m.yaw_estimate)<=35,'Supply a scene-specific supported yaw estimate; no default');
  assert(Number.isFinite(m.cy),'Specify practical product center height');
  const l=vx-a.left_x,r=vx-a.right_x;
  assert(l*r>0&&Math.sign(l)===Math.sign(m.yaw_estimate),'Angle sign disagrees with measured wall');
  const cx=vx-2*l*r/(l+r),ratio=(a.right_x-a.left_x)/(2*vx-a.left_x-a.right_x),t=rad(m.yaw_estimate);
  const principalX=m.principal_x??cx;
  assert(Number.isFinite(principalX)&&principalX>=0&&principalX<=2000&&Math.sign(vx-principalX)===Math.sign(m.yaw_estimate),'Invalid horizontal optical center');
  let distance=a.width_in/2*Math.sin(t)/ratio,ppi=(vx-principalX)*Math.tan(t)/distance;
  let scaleEvidence;
  if(m.wall_height_reference){
    const h=m.wall_height_reference,points=h.points;
    assert(Array.isArray(points)&&points.length===2&&points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)),'Measure both wall-height endpoints');
    assert(Math.abs(points[0][0]-points[1][0])<1&&Math.abs(points[0][0]-cx)<1,'Wall-height endpoints must lie at calibrated camera center x');
    assert(Number.isFinite(h.height_in)&&h.height_in>=72&&h.height_in<=180&&typeof h.reference==='string'&&h.reference.length>20,'Describe a plausible independently estimated clear wall height');
    const span=Math.abs(points[1][1]-points[0][1]);assert(span>=300,'Wall-height reference is too short');
    const next=span/h.height_in;scaleEvidence={...h,previous_furniture_ppi:ppi,wall_ppi:next,method:'Independent same-wall vertical scale; furniture supplies placement only'};
    distance*=ppi/next;ppi=next;
  }
  assert(ppi>=6&&ppi<=30&&distance>=60&&distance<=1000,'Observed view/scale is outside the supported renderer; do not clamp measurements');
  const camera={cx,cy:m.cy,ppi,yaw:m.yaw_estimate,distance,horizon};
  if(m.principal_x!==undefined)camera.principal_x=principalX;
  return {camera,furniture:{anchor_x:cx,width_in_assumed:a.width_in,reference:a.reference},wall_perspective:m.wall_perspective,measurement:{...measured,...(scaleEvidence?{wall_scale:scaleEvidence}:{})}};
}
if(require.main===module){
  try{
    const fs=require('fs'),path=require('path'),crypto=require('crypto'),args=process.argv.slice(2);
    assert(args.length===4&&args[0]==='--measure'&&args[2]==='--output','Use --measure measurements.json --output NEW_calibration.json');
    const input=path.resolve(args[1]),out=path.resolve(args[3]);assert(!fs.existsSync(out),'Use a new calibration output file');
    const m=JSON.parse(fs.readFileSync(input,'utf8').replace(/^\uFEFF/,'')),background=path.resolve(path.dirname(input),m.background);
    m.wall_perspective.background_sha256=crypto.createHash('sha256').update(fs.readFileSync(background)).digest('hex');
    fs.writeFileSync(out,JSON.stringify(calibrateCamera(m),null,2));console.log(out);
  }catch(e){console.error(e.message);process.exitCode=1;}
}
function centerOnFurniture(camera,size,targetX){
  assert(Number.isFinite(targetX),'Choose a measured visual center for the furniture');
  const t=rad(camera.yaw),scale=horizontalScale(camera),project=x=>camera.cx+scale*x/(1+x*Math.sin(t)/camera.distance);
  // Translate only the mounted rectangle along its calibrated wall. VP stays fixed.
  const edge=size.width/2,limit=Math.min(100,(camera.distance*.65/Math.max(.01,Math.abs(Math.sin(t))))-edge);
  assert(limit>0,'Camera too close for visual recentering');let lo=-limit,hi=limit;
  const center=x=>(project(x-edge)+project(x+edge))/2;
  assert(targetX>=center(lo)&&targetX<=center(hi),'Visual anchor outside supported placement range');
  for(let i=0;i<70;i++){const mid=(lo+hi)/2;if(center(mid)<targetX)lo=mid;else hi=mid;}
  return {...camera,placement_offset_x:(lo+hi)/2};
}
module.exports={measureWall,validateWallPerspective,calibrateCamera,centerOnFurniture,horizontalScale};
