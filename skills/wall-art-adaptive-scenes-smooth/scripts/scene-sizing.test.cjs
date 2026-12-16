const test=require('node:test');
const assert=require('node:assert/strict');
const {planScene}=require('./scene-sizing.cjs');
const {checkFaceRatio}=require('./ratio-calibration.cjs');
const {sizeByKey}=require('./core.cjs');
function room(override={}){
  return {
    id:'02_test',
    camera:{cx:1000,cy:610,ppi:18,yaw:0,distance:150,horizon:1370},
    safe_wall:[100,120,1900,1130],
    furniture:{anchor_x:1000,visual_center_x:1000,width_in_assumed:84},
    ...override
  };
}
test('same room index and unchanged wall scale, only the obstructed room uses medium',()=>{
  const open=room(),obstructed=room({keep_clear:[{label:'basket handle',bounds:[510,900,700,1080]}]});
  const a=planScene(open),b=planScene(obstructed);
  assert.equal(a.size.key,'58x28in');
  assert(Math.abs(a.geometry.front[1][0]-a.geometry.front[0][0]-60*18)<1e-6);
  assert.equal(b.size.key,'46x23in');
  assert(Math.abs(b.geometry.front[1][0]-b.geometry.front[0][0]-46*18)<1e-6);
  assert.deepEqual(b.report.candidates[0].conflicts,['basket handle']);
  assert.equal(a.scene.camera.ppi,b.scene.camera.ppi);
  assert.equal(obstructed.camera.placement_offset_x,undefined);
  assert.equal(sizeByKey().key,'58x28in');
});
test('curtain, narrow furniture and narrow wall can independently favor medium',()=>{
  assert.equal(planScene(room({keep_clear:[{label:'curtain',bounds:[0,200,500,1000]}]})).size.width,46);
  assert.equal(planScene(room({furniture:{anchor_x:1000,visual_center_x:1000,width_in_assumed:63}})).size.width,46);
  assert.equal(planScene(room({safe_wall:[510,150,1490,1060]})).size.width,46);
  assert.equal(planScene(room({display_size:'46x23in'})).size.width,46);
  assert.equal(planScene(room({display_size:'60x30in'})).size.key,'58x28in');
});
test('refuse blocked placements without automatic 40 inch fallback, silent overrides or changes to the ruler',()=>{
  assert.throws(()=>planScene(room({safe_wall:[620,115,1380,1130]})),/no clear placement/);
  assert.throws(()=>planScene(room({display_size:'58x28in',keep_clear:[{label:'lamp',bounds:[370,360,490,700]}]})),/lamp/);
  assert.throws(()=>planScene(room({display_size:'invalid'})),/unsupported/);
  assert.throws(()=>planScene(room({keep_clear:[{label:'bad',bounds:[400,300,390,500]}]})),/Measure/);
});
test('the bottom wrap alone can prevent an otherwise valid fit',()=>{
  const s=room({keep_clear:[{label:'finial',bounds:[900,881,970,1100],gap_in:0}]});
  assert.equal(planScene(s).size.width,46);
});
for(const yaw of [-32,32])test('recenter on both wall views and protect the visible return, yaw '+yaw,()=>{
  const s=room({id:'08_side'});
  s.camera.yaw=yaw;
  s.camera.placement_offset_x=10;
  s.furniture.visual_center_x=1040;
  const large=planScene(s);
  assert.equal(large.size.width,60);
  const edge=yaw>0?0:1;
  const x=(large.geometry.back[edge][0]+large.geometry.front[edge][0])/2;
  const medium=planScene({...s,keep_clear:[{label:'side prop',bounds:[x-1,475,x+1,535],gap_in:0}]});
  assert.equal(medium.size.width,46);
  assert.notEqual(large.scene.camera.placement_offset_x,medium.scene.camera.placement_offset_x);
  for(const p of [large,medium]){
    assert(Math.abs((p.geometry.front[0][0]+p.geometry.front[1][0])/2-1040)<1e-6);
    for(const k of ['cx','cy','yaw','horizon','distance','ppi'])assert.equal(p.scene.camera[k],s.camera[k]);
    assert(checkFaceRatio(p.scene.camera,p.geometry.front,p.size).passed);
  }
});
