const assert=require('assert/strict');
const {horizontalScale}=require('./wall-perspective.cjs');
// Check the mounted face in wall coordinates, never its perspective bounding box.
function supportedRatio(size){
  const r=size.width/size.height;
  assert(Number.isFinite(r)&&Math.abs(r-2)<1e-9,'All physical canvas faces must be 2:1');
  return r;
}
function checkFaceRatio(camera,quad,size){
  const expected=supportedRatio(size),t=camera.yaw*Math.PI/180;
  const scale=horizontalScale(camera);
  const restored=quad.map(([px,py])=>{
    const u=px-camera.cx,x=u/(scale-u*Math.sin(t)/camera.distance),d=1+x*Math.sin(t)/camera.distance;
    return [x,((py-camera.horizon)*d-(camera.cy-camera.horizon))/camera.ppi];
  });
  const [a,b,c,d]=restored,tol=1e-6;
  assert(Math.abs(a[1]-b[1])<tol&&Math.abs(c[1]-d[1])<tol&&Math.abs(a[0]-d[0])<tol&&Math.abs(b[0]-c[0])<tol,'Artwork is not rectangular in the calibrated wall plane');
  const width=(b[0]-a[0]+c[0]-d[0])/2,height=(d[1]-a[1]+c[1]-b[1])/2,ratio=width/height;
  assert(Math.abs(ratio-expected)<tol,'Artwork ratio differs from its selected size after perspective correction');
  assert(Math.abs(width-size.width)<tol&&Math.abs(height-size.height)<tol,'Artwork scale differs from its selected size');
  return {expected_ratio:expected,restored_ratio:ratio,restored_width:width,restored_height:height,check_space:'calibrated_wall_plane',passed:true};
}
function checkFrameRatio(rect,size){
  const expected=supportedRatio(size),ratio=rect.width/rect.height;
  assert(Number.isFinite(ratio)&&Math.abs(ratio-expected)<1e-9,'Size-chart face ratio differs from physical dimensions');
  return {size:size.key,width_px:rect.width,height_px:rect.height,expected_ratio:expected,actual_ratio:ratio,passed:true};
}
module.exports={supportedRatio,checkFaceRatio,checkFrameRatio};
