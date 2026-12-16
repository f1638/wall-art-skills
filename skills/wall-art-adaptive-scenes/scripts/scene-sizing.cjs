const assert=require('node:assert/strict');
const {N,sizeByKey}=require('./core.cjs');
const {horizontalScale,centerOnFurniture}=require('./wall-perspective.cjs');
const DEPTH=3/2.54;
function geometry(c,size){
  const t=c.yaw*Math.PI/180;
  const faceScale=horizontalScale(c);
  const depthScale=-c.ppi*Math.sin(t)-(c.cx-(c.principal_x??c.cx))*Math.cos(t)/c.distance;
  function project(x,y,z){const d=1+(x*Math.sin(t)+z*Math.cos(t))/c.distance;assert(d>.3,'Camera is too close');return [c.cx+(faceScale*x+depthScale*z)/d,c.horizon+(c.cy-c.horizon+c.ppi*y)/d];}
  const corners=[[-size.width/2,-size.height/2],[size.width/2,-size.height/2],[size.width/2,size.height/2],[-size.width/2,size.height/2]];
  const offset=c.placement_offset_x??0;assert(Number.isFinite(offset)&&Math.abs(offset)<=150,'Invalid wall-plane placement offset');
  const front=corners.map(([x,y])=>project(x+offset,y,0));
  let back=corners.map(([x,y])=>project(x+offset,y,DEPTH));
  if(Math.abs(c.yaw)>0){
    // Calibrated local weak-perspective extrusion. Preserve the face camera,
    // but don't subtract far-plane convergence from the visible 3 cm band.
    // Each vertical edge uses its own projected pixels per physical inch.
    const localPpi=[(front[3][1]-front[0][1])/size.height,(front[2][1]-front[1][1])/size.height];
    back=front.map(([x,y],i)=>{
      const ppi=localPpi[i===1||i===2?1:0];
      return [x-Math.sin(t)*DEPTH*ppi,y+(c.horizon-c.cy)/(c.distance*c.ppi)*DEPTH*ppi];
    });
  }
  return {front,back,left:[back[0],front[0],front[3],back[3]],right:[front[1],back[1],back[2],front[2]],bottom:[front[3],front[2],back[2],back[3]]};
}

function checkBox(box, name) {
  assert(Array.isArray(box) && box.length===4 && box.every(Number.isFinite) &&
    box[0]>=0 && box[1]>=0 && box[2]<=N && box[3]<=N && box[0]<box[2] && box[1]<box[3],
    'Measure '+name+' as [left,top,right,bottom] on the 2000px background');
}

// Test the projected faces, including the returns. An empty corner of an
// oblique bounding box need not touch the print. A touching edge is a hit.
function hitsBox(quad,[l,t,r,b],pad) {
  const box=[[l-pad,t-pad],[r+pad,t-pad],[r+pad,b+pad],[l-pad,b+pad]];
  const axes=[[1,0],[0,1],...quad.map(([x,y],i)=>{
    const [u,v]=quad[(i+1)%quad.length];
    return [y-v,u-x];
  })];
  return axes.every(([a,b])=>{
    const dot=([x,y])=>a*x+b*y;
    const q=quad.map(dot), w=box.map(dot);
    return Math.max(...q)>=Math.min(...w) && Math.max(...w)>=Math.min(...q);
  });
}

// The operator measures the wall and nearby objects on the empty room.
// A size change never changes the room ruler, camera, horizon or hanging axis.
function planScene(scene) {
  const {id,camera:c,furniture:f,safe_wall:wall,keep_clear:objects=[]}=scene;
  checkBox(wall,id+' safe_wall');
  assert(Number.isFinite(c.ppi) && c.ppi>0 && Number.isFinite(f.width_in_assumed) && f.width_in_assumed>0,
    id+' needs a measured room scale');
  assert(Array.isArray(objects),id+' keep_clear must be an array');
  for(const obj of objects){
    assert(typeof obj.label==='string' && obj.label.trim(),id+' name each protected object');
    checkBox(obj.bounds,id+' '+obj.label);
    assert(obj.gap_in===undefined || (Number.isFinite(obj.gap_in)&&obj.gap_in>=0),'Invalid keep_clear gap_in');
  }
  const mode=scene.display_size===undefined?'auto':scene.display_size;
  const keys=mode==='auto'?['58x28in','46x23in']:[mode];
  const options=keys.map(key=>{
    const size=sizeByKey(key);
    assert(size,id+' unsupported scene display_size '+key);
    const camera=f.visual_center_x===undefined ? {...c} : centerOnFurniture(c,size,f.visual_center_x);
    const g=geometry(camera,size);
    const points=[...g.front,...g.back];
    const [l,t,r,b]=wall;
    const margin=Math.min(...points.map(([x,y])=>Math.min(x-l,y-t,r-x,b-y)));
    const problems=[];
    if(margin<=12)problems.push('wall clearance');
    if(c.horizon<=c.cy+size.height*c.ppi/2)problems.push('camera height');
    if(c.yaw!==0){
      const edge=c.yaw>0?0:1;
      if(Math.abs(g.front[edge][0]-g.back[edge][0])<8)problems.push('3 cm side visibility');
    }
    for(const obj of objects){
      const gap=(obj.gap_in??3)*c.ppi;
      if(Object.values(g).some(q=>hitsBox(q,obj.bounds,gap)))problems.push(obj.label);
    }
    const report={display_size:size.key,physical_in:[size.width,size.height],min_wall_px:margin,
      furniture_fraction:size.width/f.width_in_assumed,conflicts:problems};
    return {size,scene:{...scene,camera,display_size:size.key},report};
  });
  const valid=options.filter(o=>o.report.conflicts.length===0);
  assert(valid.length,id+' no clear placement. Check the measured wall, hanging height and objects. '+
    options.map(o=>o.size.key+' '+o.report.conflicts.join(', ')).join(' / '));
  // Soft composition preferences only when both catalog options actually fit.
  const crowded=valid.length===2 && (valid[0].report.furniture_fraction>.85 || valid[0].report.min_wall_px<3*c.ppi);
  const chosen=valid[crowded?1:0];
  return {size:chosen.size,scene:chosen.scene,geometry:geometry(chosen.scene.camera,chosen.size),
    report:{id,mode,display_size:chosen.size.key,physical_in:chosen.report.physical_in,
      reason:mode!=='auto'?'requested size':valid.length===1?'only clear fit':crowded?'more space around art':'wide wall and anchor',
      candidates:options.map(o=>o.report)}};
}

module.exports={geometry,planScene};
if(require.main===module){
  const fs=require('node:fs');
  const job=JSON.parse(fs.readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,''));
  console.log(JSON.stringify(job.scenes.map(s=>{
    const p=planScene(s);
    return {...p.report,front_quad:p.geometry.front,back_quad:p.geometry.back};
  }),null,2));
}
