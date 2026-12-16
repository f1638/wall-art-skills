const test=require('node:test');
const assert=require('node:assert/strict');
const {canvasArt,loadWhite,matteReturnMask}=require('./compose.cjs');
const {SIZES}=require('./core.cjs');
test('the surface pass preserves the full print pixel for pixel, including fine grain',()=>{
  const width=100,height=50,data=Buffer.alloc(width*height*4);
  for(let i=0;i<data.length;i+=4)data.set([128,((i/4)%2)*255,101+(i%129),255],i);
  const before=Buffer.from(data),print=canvasArt({width,height,data});
  assert.deepEqual(print.data,before);
  assert.deepEqual(data,before);
});
test('all three approved white groups retain shadows and wraps without any weave layer',()=>{
  const w=loadWhite();
  for(const size of SIZES){
    const group=w.psd.children.find(g=>g.children&&g.name.includes(size.key));
    const names=group.children.map(l=>l.name);
    for(const n of ['10_Soft_cast_shadow','11_Contact_shadow','20_Bottom_wrap','21_Side_wrap','30_ARTWORK_FRONT_REPLACE','31_Surface_lighting','33_Edge_light']) assert(names.includes(n));
    assert(!names.some(n=>n.includes('Canvas_texture')||n.endsWith('_canvas_surface')));
  }
});
test('the return mask suppresses fine fibers while leaving the edge alpha and input untouched',async()=>{
  const width=32,height=32,data=Buffer.alloc(width*height*4);
  for(let i=0;i<data.length;i+=4){
    const x=i/4%width,n=x%2?140:170;
    data.set([n,n,n,x<3?64:255],i);
  }
  const before=Buffer.from(data),result=await matteReturnMask({imageData:{width,height,data}});
  const after=result.imageData.data;
  assert.deepEqual(data,before);
  assert.equal(after.length,data.length);
  for(let i=3;i<data.length;i+=4)assert.equal(after[i],data[i]);
  const at=(width*16+15)*4;
  assert(Math.abs(after[at]-after[at+4])<4);
});
