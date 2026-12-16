const test=require('node:test'),assert=require('node:assert/strict');
const {measureWall,validateWallPerspective,calibrateCamera,centerOnFurniture}=require('./wall-perspective.cjs');
const {geometry,validateScene,validateLighting}=require('./compose.cjs');
const size=require('./core.cjs').SIZES[0];
function fixture(yaw=21,ppi=20){
 const c={cx:1000,cy:600,ppi,yaw,distance:150,horizon:1300},t=yaw*Math.PI/180,vp=[1000+ppi*150/Math.tan(t),1300];
 const wallY=(x,y)=>y+(x-1000)*(1300-y)/(vp[0]-1000);
 const evidence={horizontal_lines:[400,1450].map((y,i)=>({label:i?'Actual baseboard horizontal':'Actual crown horizontal',points:[[180,wallY(180,y)],[1820,wallY(1820,y)]]})),vertical_lines:[160,1840].map(x=>({label:'Wall vertical at '+x,points:[[x,100],[x,1850]]})),angle_basis:'Synthetic independently specified camera used for geometric regression, not a production measurement.'};
 const x=u=>1000+ppi*u*Math.cos(t)/(1+u*Math.sin(t)/150);
 const m={cy:600,yaw_estimate:yaw,anchor:{left_x:x(-42),right_x:x(42),width_in:84,reference:'Known synthetic wall-parallel 84 inch reference'},wall_perspective:evidence};
 return {c,vp,evidence,m};
}
const lighting=()=>({sources:['Diffuse illumination inferred from the right side of the wall.'],surface_effects:[],foreground_overlap:false,observation:'Even diffuse illumination with no incident pattern on the product wall.'});
test('Visual centering moves the face along the wall without changing convergence or ratio',()=>{
 const {checkFaceRatio}=require('./ratio-calibration.cjs');
 for(const yaw of [-29,21]){
  const {c,evidence}=fixture(yaw),target=1050,moved=centerOnFurniture(c,size,target),g=geometry(moved,size);
  assert(Math.abs((Math.min(...g.front.map(p=>p[0]))+Math.max(...g.front.map(p=>p[0])))/2-target)<1e-6);
  validateWallPerspective(moved,g.front,evidence);checkFaceRatio(moved,g.front,size);
  const s={id:'08_test',light:'upper-right',lighting_plan:lighting(),camera:moved,safe_wall:[50,50,1950,1200],furniture:{anchor_x:c.cx,width_in_assumed:84,visual_center_x:target},wall_perspective:evidence};
  validateScene(s,size);assert.throws(()=>validateScene({...s,furniture:{...s.furniture,visual_center_x:target+60}},size),/visually centered/);
 }
});
for(const yaw of [21,-29])test('Wall camera fit and clear 3cm wrap, yaw '+yaw,()=>{
 const {c,vp,evidence,m}=fixture(yaw),fit=calibrateCamera(m);
 for(const k of Object.keys(c))assert(Math.abs(fit.camera[k]-c[k])<1e-6,k);
 const measured=measureWall(evidence);assert(Math.hypot(measured.vanishing_point[0]-vp[0],measured.vanishing_point[1]-vp[1])<1e-6);
 const g=geometry(fit.camera,size);validateWallPerspective(fit.camera,g.front,evidence);
 validateScene({id:'08_test',light:'upper-right',lighting_plan:lighting(),camera:fit.camera,safe_wall:[80,80,1920,1150],furniture:fit.furniture,wall_perspective:evidence},size);
 const flipped={...c,yaw:-yaw};assert.throws(()=>validateWallPerspective(flipped,geometry(flipped,size).front,evidence),/reversed/);
 const stock={...c,yaw:Math.sign(yaw)*25};assert.throws(()=>validateWallPerspective(stock,geometry(stock,size).front,evidence),/disagrees/);
 const fakeHorizon={...c,horizon:c.horizon+300};assert.throws(()=>validateWallPerspective(fakeHorizon,geometry(fakeHorizon,size).front,evidence),/disagrees/);
});
test('Insufficient or unsupported wall evidence is refused',()=>{
 const {m,evidence}=fixture();assert.throws(()=>calibrateCamera({...m,yaw_estimate:undefined}),/no default/);
 assert.throws(()=>measureWall({...evidence,horizontal_lines:[]}),/measured/);
 const bad=structuredClone(evidence);bad.vertical_lines[0].points[1][0]+=60;assert.throws(()=>measureWall(bad),/converge or roll/);
 const contradiction=structuredClone(evidence);contradiction.horizontal_lines.push({label:'Inconsistent generated seam',points:[[180,1000],[1820,700]]});assert.throws(()=>measureWall(contradiction),/contradict/);
});
test('An off-center artwork follows an independent pinhole projection without horizontal stretch',()=>{
 const opticalX=1000, centerX=1380, distance=125, ppi=12, yaw=34, horizon=1100, cy=700;
 const angle=yaw*Math.PI/180, focal=ppi*distance, lateral=(centerX-opticalX)/ppi;
 const camera={cx:centerX,cy,ppi,yaw,distance,horizon,principal_x:opticalX};
 const expected=[[-30,-15],[30,-15],[30,15],[-30,15]].map(([x,y])=>{
   const cameraDepth=distance+x*Math.sin(angle);
   return [opticalX+focal*(lateral+x*Math.cos(angle))/cameraDepth,
     horizon+focal*((cy-horizon)/ppi+y)/cameraDepth];
 });
 const face=geometry(camera,size).front;
 face.forEach((p,i)=>assert(Math.hypot(p[0]-expected[i][0],p[1]-expected[i][1])<1e-9));
 const legacyWidth=geometry({...camera,principal_x:undefined},size).front;
 assert(face[1][0]-face[0][0]<legacyWidth[1][0]-legacyWidth[0][0]);
 const {checkFaceRatio}=require('./ratio-calibration.cjs');
 checkFaceRatio(camera,face,size);
 assert.throws(()=>checkFaceRatio(camera,legacyWidth,size),/wall plane|ratio|scale/);
});
test('Independent wall height corrects foreground-derived oversizing while preserving wall convergence',()=>{
 const {m,evidence}=fixture(-29),h={points:[[1000,400],[1000,1450]],height_in:90,reference:'Known synthetic90-inch crown-to-baseboard span on mounting wall'};
 const fit=calibrateCamera({...m,wall_height_reference:h});assert(Math.abs(fit.camera.ppi-1050/90)<1e-8);
 assert(Math.abs(fit.camera.ppi*fit.camera.distance-20*150)<1e-7);
 validateWallPerspective(fit.camera,geometry(fit.camera,size).front,evidence);
 assert.throws(()=>calibrateCamera({...m,wall_height_reference:{...h,points:[[800,400],[800,1450]]}}),/center x/);
});
test('Thin side rejected even if perspective matches',()=>{
 const {c,evidence}=fixture(8,18);assert.throws(()=>validateScene({id:'08_test',light:'upper-right',lighting_plan:lighting(),camera:c,safe_wall:[80,80,1920,1150],furniture:{anchor_x:1000,width_in_assumed:84},wall_perspective:evidence},size),/under 8px/);
});
test('Light and occlusion plans require actual top layers only when needed',()=>{
 const s={lighting_plan:lighting()};validateLighting(s);
 s.lighting_plan.surface_effects=['Direct sun patch on upper left face'];assert.throws(()=>validateLighting(s),/require surface_overlay/);
 s.surface_overlay='layers/sun.png';validateLighting(s);
 s.lighting_plan.foreground_overlap=true;assert.throws(()=>validateLighting(s),/foreground layer/);
 s.foreground='layers/pendant.png';validateLighting(s);
 s.lighting_plan.surface_effects=[];assert.throws(()=>validateLighting(s),/undeclared overlay/);
});
test('Close room view remains calibrated without inflating physical scale',()=>{
 for(const yaw of [34,-34]){
  const c={cx:1000,cy:600,ppi:16,yaw,distance:65,horizon:1250},t=yaw*Math.PI/180,vp=[c.cx+c.ppi*c.distance/Math.tan(t),c.horizon],wallY=(x,y)=>y+(x-1000)*(1250-y)/(vp[0]-1000);
  const e={horizontal_lines:[600,1500].map((y,i)=>({label:'Measured wall edge '+i,points:[[300,wallY(300,y)],[1700,wallY(1700,y)]]})),vertical_lines:[100,1900].map(x=>({label:'Upright '+x,points:[[x,100],[x,1800]]})),angle_basis:'Known synthetic close camera to test projection and local depth, independently specified.'};
  const x=u=>c.cx+c.ppi*u*Math.cos(t)/(1+u*Math.sin(t)/c.distance),fit=calibrateCamera({cy:c.cy,yaw_estimate:yaw,anchor:{left_x:x(-32),right_x:x(32),width_in:64,reference:'Known wall parallel 64 inch anchor'},wall_perspective:e});
  assert(Math.abs(fit.camera.distance-65)<1e-8);validateScene({id:'08_close',light:'upper-right',lighting_plan:lighting(),camera:fit.camera,safe_wall:[50,20,1950,1200],furniture:fit.furniture,wall_perspective:e},size);
 }
});
