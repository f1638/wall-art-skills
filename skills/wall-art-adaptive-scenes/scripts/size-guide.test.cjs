const test=require('node:test'),assert=require('node:assert/strict');
const {SIZES,sizeByKey}=require('./core.cjs');
const {guideRows,annotations}=require('./size-guide.cjs');
const {whitePlacement}=require('./white-placement.cjs');
const {geometry,validateDiversity}=require('./compose.cjs');
const manifest=require('../assets/white/manifest.json');
const room={
  view:'frontal',anchor_type:'sofa',scene_role:'guide',sofa_width_in:84,
  sofa_bounds:[580,1087,1434,1424],panel_crop:[111,610,1792,896],
  safe_wall:[380,510,1432,1075],gap_in:6,horizon:1160,distance:195
};
test('Physical-size input selects the same large catalog option',()=>{
  assert.equal(sizeByKey('60x30in'),sizeByKey('58x28in'));
  assert.equal(sizeByKey().width,60);
  assert.equal(sizeByKey().height,30);
  assert.equal(sizeByKey('58x30in'),undefined);
});
test('One fixed sofa, camera and baseline, three 2:1 projections and separate option text',()=>{
  const rows=guideRows(room),near=(a,b)=>assert(Math.abs(a-b)<1e-7);
  const svg=annotations(rows).toString();
  assert.deepEqual(rows.map(r=>r.report.physical_in),[[40,20],[46,23],[60,30]]);
  assert.deepEqual(rows.map(r=>r.report.label_in),[[40,20],[46,23],[58,28]]);
  for (const [i,row] of rows.entries()){
    const [x,y,r,b]=row.face,[left,top,right,foot]=row.sofa;
    near((r-x)/(right-left),[40,46,60][i]/84);
    near((r-x)/(b-y),2);near(top-b,6*(right-left)/84);
    near(x+r,left+right);near(foot-row.top,rows[0].sofa[3]-rows[0].top);
    const projected=geometry(row.scene.camera,row.size).front;
    const [px,py,w]=room.panel_crop;
    near((projected[0][0]-px)*1196/w+740,x);
    near((projected[2][1]-py)*1196/w+row.top,b);
    const [W,H]=row.report.label_in;
    for(const t of [W+' × '+H,W+' in W',H+' in H'])assert(svg.includes('>'+t+'<'));
  }
  assert(!svg.includes('60 × 30')&&!svg.includes('>60 in W<'));
});
test('Invalid crop, changed sofa, obstruction, or lost label clearance fails',()=>{
  for (const bad of [{sofa_width_in:86},{panel_crop:[0,0,2000,1100]},{sofa_bounds:[180,500,1010,1300]},
                     {safe_wall:[380,510,1320,1075]},{foreground:'overlap.png'},{gap_in:1}])
    assert.throws(()=>guideRows({...room,...bad}));
});
test('Only guide sofa is exempt from scene diversity',()=>{
  const scenes=['sofa','table','bookshelf','piano','desk','bed','console'].map((anchor_type,i)=>({anchor_type,scene_role:'room'+i}));
  validateDiversity(scenes,room);
  scenes[3].anchor_type='leather_couch';assert.throws(()=>validateDiversity(scenes,room));
});
test('White plate keeps its perspective, side depth and true face ratio for all sizes',()=>{
  for(const size of SIZES){
    const old=manifest.scene.placements.find(p=>p.size===size.key);
    const p=whitePlacement(manifest,size),[a,b,c,d]=p.front_quad;
    const near=(x,y)=>assert(Math.abs(x-y)<1e-7);
    near((b[0]-a[0])/(old.front_quad[1][0]-old.front_quad[0][0])*old.width_in,size.width);
    near((d[1]-a[1])/(old.front_quad[3][1]-old.front_quad[0][1])*old.height_in,size.height);
    near((d[1]-a[1])/(c[1]-b[1]),(old.front_quad[3][1]-old.front_quad[0][1])/(old.front_quad[2][1]-old.front_quad[1][1]));
    near(a[0]-p.side_quad[0][0],old.front_quad[0][0]-old.side_quad[0][0]);
    assert.deepEqual(p.side_quad[1],a);assert.deepEqual(p.bottom_quad[0],d);assert.deepEqual(p.bottom_quad[1],c);
  }
});
