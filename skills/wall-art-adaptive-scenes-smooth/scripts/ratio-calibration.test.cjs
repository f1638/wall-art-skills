const test=require('node:test'),assert=require('node:assert/strict');
const {checkFaceRatio,checkFrameRatio}=require('./ratio-calibration.cjs'),{geometry}=require('./compose.cjs'),{SIZES}=require('./core.cjs');
for(const yaw of [0,23,-31])test('Selected ratios survive camera projection, yaw '+yaw,()=>{
 const c={cx:1000,cy:600,ppi:20,yaw,distance:145,horizon:1400};
 for(const size of SIZES){const q=geometry(c,size).front,r=checkFaceRatio(c,q,size);assert(Math.abs(r.restored_ratio-size.width/size.height)<1e-9);
  const distorted=q.map(([x,y])=>[x,600+(y-600)*1.08]);assert.throws(()=>checkFaceRatio(c,distorted,size));}
});
test('Large option checks physical 60 by 30, independently from its catalog label',()=>{
 assert.throws(()=>checkFrameRatio({width:1160,height:560},SIZES[0]),/ratio/);
 assert.equal(checkFrameRatio({width:1200,height:600},SIZES[0]).passed,true);
 assert.equal(checkFrameRatio({width:920,height:460},SIZES[1]).passed,true);
});
