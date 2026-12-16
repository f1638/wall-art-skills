// Deterministic compositing for newly generated rooms. No room images are bundled.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const {sharp}=require('./runtime.cjs');
const {N,sizeByKey,homography,inverse,coords,bounds,composite}=require('./core.cjs');
const {expand,createWarp,printedLighting}=require('./warp.cjs');
const {readPsd}=require('ag-psd');
const {validateWallPerspective,horizontalScale}=require('./wall-perspective.cjs');
const {checkFaceRatio}=require('./ratio-calibration.cjs');
const {guideRows,renderGuide}=require('./size-guide.cjs');
const {whitePlacement}=require('./white-placement.cjs');
const {inspectArtwork,prepareArtwork}=require('./artwork-source.cjs');
const ROOT=path.resolve(__dirname,'..'),DEPTH=3/2.54;
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const blank=()=>Buffer.alloc(N*N*4),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const svg=body=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}">${body}</svg>`);
const raw=b=>sharp(b).ensureAlpha().raw().toBuffer();
const jpg=b=>sharp(b,{raw:{width:N,height:N,channels:4}}).removeAlpha().jpeg({quality:95,chromaSubsampling:'4:4:4'}).toBuffer();
const {warp,seamChecks}=createWarp(3);
const {geometry,planScene}=require('./scene-sizing.cjs');
async function mask(q,stroke=.7){return raw(svg(`<polygon points="${q.map(p=>p.join(',')).join(' ')}" fill="white" stroke="white" stroke-width="${stroke}" stroke-linejoin="round"/>`));}
function shade(data,q,kind,size,light,oblique=false){
  const inv=inverse(homography(q)),box=bounds(q,2);
  for(let y=box.top;y<box.bottom;y++)for(let x=box.left;x<box.right;x++){
    const i=(y*N+x)*4;if(!data[i+3])continue;
    let [u,v]=coords(inv,x+.5,y+.5);u=clamp(u,0,1);v=clamp(v,0,1);
    const fold=kind==='left'?1-u:kind==='right'?u:kind==='bottom'?v:0;
    const au=kind==='left'?(1-u)*DEPTH/size.width:kind==='right'?1-u*DEPTH/size.width:u;
    const av=kind==='bottom'?1-v*DEPTH/size.height:v;
    const away=light==='upper-right'?1-au:light==='bilateral'?Math.abs(au-.5)*.3:au;
    const face=1-.035*away-.012*av;
    const litSide=(kind==='left'&&light==='upper-left')||(kind==='right'&&light==='upper-right');
    const dark=kind==='bottom'?.15:litSide?(oblique?.09:.07):(oblique?.24:.18);
    const f=face*(1-dark*fold*fold*(3-2*fold));
    for(let k=0;k<3;k++)data[i+k]=Math.round(data[i+k]*f);
  }
  return data;
}
function grayWrapLighting(data, quad, side, light) {
  const uv = inverse(homography(quad));
  const box = bounds(quad);
  const underneath = side === 'bottom';
  const lit = (side === 'left' && light === 'upper-left') ||
    (side === 'right' && light === 'upper-right');
  for (let y = box.top; y < box.bottom; y++) {
    for (let x = box.left; x < box.right; x++) {
      const index = (y * N + x) * 4;
      if (!data[index + 3]) continue;
      const [u, v] = coords(uv, x + .5, y + .5);
      const depth = clamp(underneath ? v : side === 'left' ? 1 - u : u, 0, 1);
      const opacity = underneath ? .20 + .12 * depth : lit ? .38 : .45;
      const gray = underneath ? 54 - 15 * depth : (lit ? 109 : 88) - 25 * depth;
      const exposure = underneath ? .86 - .14 * depth : 1;
      for (let channel = 0; channel < 3; channel++) {
        data[index + channel] = Math.round((1 - opacity) * exposure * data[index + channel] + opacity * gray);
      }
    }
  }
  // Preserve the existing plane's coverage so its antialiased boundary stays clean.
  return data;
}
// Preserve the job API. A smooth finish adds no synthetic grain and never filters the print.
const FINISH='smooth-matte';
function canvasArt(art){ return art; }
async function shadows(g,c,light,strength=1,settings={}){
  const d=c.ppi*DEPTH;
  const profile=light==='upper-left'?[.75,.65,.30,.28]:light==='upper-right'?[-.75,.65,.30,.28]:light==='bilateral'?[0,.35,.45,.13]:[.18,.5,.45,.20];
  const inv=inverse(homography(g.front)),layers=[];
  for(const contact of [false,true]){
    const dx=d*profile[0]*(contact?.18:(settings.offset_scale??1)),dy=d*profile[1]*(contact?.22:(settings.offset_scale??1));
    const q=g.back.map(([x,y])=>[x+dx,y+dy]);
    const data=await sharp(svg(`<polygon points="${q.map(p=>p.join(',')).join(' ')}" fill="black"/>`)).ensureAlpha().blur(Math.max(.4,d*(contact?.12:profile[2]*(settings.softness??1)))).raw().toBuffer();
    const opacity=(contact?.22*(settings.contact_strength??1):profile[3]*(settings.cast_strength??1))*strength;
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const i=(y*N+x)*4;if(!data[i+3])continue;
      const [u,v]=coords(inv,x+.5,y+.5);
      const clipped=v<0 || (light==='upper-left'&&u<0) || (light==='upper-right'&&u>1) || (light==='bilateral'&&(u<0||u>1));
      data[i+3]=clipped?0:Math.round(data[i+3]*opacity);
    }
    layers.push({data});
  }
  return layers;
}
async function sceneImage(...args){return jpg(await sceneRaster(...args));}
async function sceneRaster(background,art,size,s,foreground=null,surfaceOverlay=null){
  const g=geometry(s.camera,size),layers=await shadows(g,s.camera,s.light,s.shadow_strength??1,s.shadow_profile);
  const coverage=surfaceOverlay?Buffer.alloc(N*N):null;
  const visibleSide=s.camera.yaw>0?'left':s.camera.yaw<0?'right':null;
  for(const kind of ['left','right','bottom','front']){
    const q=g[kind];
    const area=Math.abs(q.reduce((a,p,i)=>a+p[0]*q[(i+1)%4][1]-p[1]*q[(i+1)%4][0],0));
    if(area<1)continue;
    const data=warp(art,size,q,await mask(q,kind==='front'?1.2:.7),kind,false);
    if(coverage)for(let i=0;i<coverage.length;i++)coverage[i]=Math.round(255-(255-coverage[i])*(255-data[i*4+3])/255);
    shade(data,q,kind,size,s.light,visibleSide!==null);
    if(kind===visibleSide||kind==='bottom')grayWrapLighting(data,q,kind,s.light);
    layers.push({data});
  }
  // Incident room light / object shadow goes over the product, not behind it.
  // Clip to all visible product planes so the original wall is never relit twice.
  if(surfaceOverlay){const data=Buffer.from(surfaceOverlay);for(let i=0;i<coverage.length;i++)data[i*4+3]=Math.round(data[i*4+3]*coverage[i]/255);layers.push({data});}
  if(foreground)layers.push({data:foreground});
  return composite(background,layers);
}
function validateLighting(s){
  const p=s.lighting_plan;
  assert(p&&Array.isArray(p.sources)&&p.sources.length>0&&p.sources.every(x=>typeof x==='string'&&x.trim().length>=10),'Record actual/inferred light sources and their state for each scene');
  assert(Array.isArray(p.surface_effects)&&p.surface_effects.every(x=>typeof x==='string'&&x.trim().length>3),'List light/shadow effects that actually cross the product; use [] when none');
  assert(typeof p.observation==='string'&&p.observation.trim().length>=20,'Explain observed illumination and why an overlay is or is not needed');
  assert(typeof p.foreground_overlap==='boolean','Record whether a foreground object actually overlaps the product');
  assert(Boolean(s.surface_overlay)===(p.surface_effects.length>0),'Declared product light/sun/shadow effects require surface_overlay above artwork; do not supply an undeclared overlay');
  assert(Boolean(s.foreground)===p.foreground_overlap,'Foreground overlap requires its separate topmost foreground layer');
}
function validateScene(s,displaySize=sizeByKey()){
  assert(/^(0[2-8])_[a-z0-9_]+$/.test(s.id),'Scene id must be 02_... through 08_...');
  validatePlacement(s,displaySize);
}
function validatePlacement(s,displaySize){
  assert(['upper-left','upper-right','diffuse','bilateral'].includes(s.light),'Specify observed light');
  validateLighting(s);
  const c=s.camera;
  for(const k of ['cx','cy','ppi','yaw','distance','horizon'])assert(Number.isFinite(c[k]),'Invalid camera '+k);
  if(c.principal_x!==undefined)assert(Number.isFinite(c.principal_x)&&c.principal_x>=0&&c.principal_x<=N&&horizontalScale(c)>0,'Invalid horizontal optical center');
  assert(c.ppi>=6&&c.ppi<=30&&c.distance>=60&&c.distance<=1000&&Math.abs(c.yaw)<=35,'Invalid camera calibration');
  assert(c.horizon>c.cy+displaySize.height/2*c.ppi,'This renderer expects a camera below the artwork; visible top views need another renderer');
  assert(Array.isArray(s.safe_wall)&&s.safe_wall.length===4&&s.safe_wall.every(Number.isFinite),'Missing safe wall bounds');
  assert(s.furniture&&Number.isFinite(s.furniture.anchor_x)&&Number.isFinite(s.furniture.width_in_assumed),'Missing furniture anchor/scale estimate');
  assert(Math.abs(c.cx-s.furniture.anchor_x)<=20,'Art must center on furniture wall-plane axis');
  assert(s.furniture.width_in_assumed>=30&&s.furniture.width_in_assumed<=150,'Unreasonable furniture estimate');
  if(s.shadow_strength!==undefined)assert(s.shadow_strength>=0&&s.shadow_strength<=1.5,'Invalid shadow strength');
  if(s.shadow_profile){const p=s.shadow_profile;for(const k of ['contact_strength','cast_strength','softness','offset_scale'])assert(Number.isFinite(p[k])&&p[k]>=0&&p[k]<=2,'Invalid shadow profile '+k);assert(p.observation?.length>=20,'Record scene evidence for contact and cast shadows');}
  const [l,t,r,b]=s.safe_wall;assert(l>=0&&t>=0&&r<=N&&b<=N&&r>l&&b>t,'Invalid safe wall');
  const g=geometry(c,displaySize);
  checkFaceRatio(c,g.front,displaySize);
  if(s.furniture.visual_center_x!==undefined){const center=(Math.min(...g.front.map(p=>p[0]))+Math.max(...g.front.map(p=>p[0])))/2;assert(Math.abs(center-s.furniture.visual_center_x)<=8,'Projected artwork is not visually centered on the furniture anchor');}
  for(const [x,y] of g.front)assert(x>l+12&&x<r-12&&y>t+12&&y<b-12,`Artwork exceeds clear wall: ${s.id}/${displaySize.key}`);
  if(s.id.startsWith('08_')){
    validateWallPerspective(c,g.front,s.wall_perspective);
    const edge=c.yaw>0?[0,3]:[1,2],width=Math.min(...edge.map(i=>Math.abs(g.front[i][0]-g.back[i][0])));
    assert(width>=8,'Oblique 3cm side is under 8px at 2000px: use a closer/clearer consistent room view, not a fake angle or thicker product');
  }
}
function validateDiversity(scenes,chart){
  const entries=[...scenes,chart],normal=s=>s.trim().toLowerCase().replace(/[\s-]+/g,'_');
  for(const s of entries)for(const k of ['scene_role','anchor_type'])assert(typeof s[k]==='string'&&s[k].trim().length>1,'Describe '+k+' for all eight backgrounds');
  const roles=entries.map(s=>normal(s.scene_role));
  const anchors=scenes.map(s=>{const v=normal(s.anchor_type);return /(?:^|_)(sofa|couch|loveseat|settee|sectional)(?:_|$)/.test(v)?'sofa':v;});
  assert.equal(new Set(roles).size,8,'Eight distinct scene functions required, including chart');
  assert.equal(new Set(anchors).size,7,'Seven different anchors in 02–08; sofa aliases count as one. 09 uses its own sofa.');
  // Metadata assists review; different names alone do not establish visual diversity.
}
function chartImage(background,chart,printArt,surface=null) {
  const rows=guideRows(chart);
  for(const row of rows)validatePlacement(row.scene,row.size);
  return renderGuide(chart,rows,async ({size,scene})=>{
    // Reduce aliasing of high-resolution details on small chart panels.
    const width=2*Math.ceil(scene.camera.ppi*size.width/2),height=width/2;
    const data=await sharp(printArt.data,{raw:{width:printArt.width,height:printArt.height,channels:4}})
      .resize(width,height,{fit:'inside'}).raw().toBuffer();
    assert.equal(data.length,width*height*4);
    return sceneRaster(background,{width,height,data},size,scene,null,surface);
  });
}
function loadWhite(){
  const dir=path.join(ROOT,'assets/white'),m=read(path.join(dir,'manifest.json')),bytes=fs.readFileSync(path.join(dir,'01_white.psd'));
  assert.equal(hash(bytes),m.sha256,'Approved white master changed');
  const psd=readPsd(bytes,{useImageData:true,skipCompositeImageData:true,skipThumbnail:true});
  // The immutable PSD supplies the approved silhouettes, light and shadows.
  // Drop the fabric pass before its masks are expanded, for every size.
  for(const group of psd.children.filter(g=>g.children)){
    group.children=group.children.filter(l=>l.name!=='32_Canvas_texture'&&!l.name.endsWith('_canvas_surface'));
  }
  return {manifest:m,psd,background:expand(psd.children[0])};
}
// Suppress fine fibers baked into the white template's return lighting.
// Process the illumination mask alone, before projecting any original pixels.
async function matteReturnMask(l) {
  const {width,height,data}=l.imageData;
  const rgba=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
  const tone=await sharp(rgba,{raw:{width,height,channels:4}}).blur(2.4).raw().toBuffer();
  for(let i=3;i<tone.length;i+=4)tone[i]=rgba[i];
  return {...l,imageData:{width,height,data:tone}};
}
async function whiteImage(w,art,size){
  const p=whitePlacement(w.manifest,size),group=w.psd.children.find(g=>g.children&&g.name.includes(size.key));
  const layers=[];
  for(const l of group.children){
    const isReturn=l.name==='21_Side_wrap'||l.name==='20_Bottom_wrap';
    let data=p.layer(isReturn?await matteReturnMask(l):l);
    if(l.name==='30_ARTWORK_FRONT_REPLACE')data=warp(art,size,p.front_quad,data);
    else if(l.name==='21_Side_wrap')data=warp(art,size,p.side_quad,data,'left',true);
    else if(l.name==='20_Bottom_wrap')data=warp(art,size,p.bottom_quad,data,'bottom',true);
    else data=printedLighting(l.name,data);
    layers.push({data});
  }
  return jpg(composite(w.background,layers));
}
function options(argv){const a={};for(let i=0;i<argv.length;i++){const k=argv[i];assert(['--job','--output','--verify','--resume'].includes(k),'Unknown option '+k);if(['--verify','--resume'].includes(k))a[k.slice(2)]=true;else a[k.slice(2)]=argv[++i];}assert(a.job&&a.output,'Use --job JOB.json --output NEW_SKU_FOLDER');return a;}
function contained(a,b){const rel=path.relative(a,b);return rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel));}
function realTarget(p){let x=path.resolve(p),tail=[];while(!fs.existsSync(x)){tail.unshift(path.basename(x));const next=path.dirname(x);assert(next!==x,'Destination drive is missing');x=next;}return path.join(fs.realpathSync(x),...tail);}
async function main(a=options(process.argv.slice(2))){
  const jobFile=fs.realpathSync(a.job),base=path.dirname(jobFile),job=read(jobFile),out=realTarget(a.output);
  assert(!contained(ROOT,out)&&!contained(out,ROOT),'Output must be outside skill');
  assert(/^\d{6}-\d+CVS1I$/.test(job.sku),'Invalid SKU');assert.equal(path.basename(out),job.sku,'Output folder must equal SKU');
  const size=sizeByKey(job.display_size);assert(size,'display_size must be one supported white-main size');
  assert.equal(job.material,'canvas');assert.equal(job.finish??FINISH,FINISH,'Use smooth-matte in this skill');assert.equal(job.depth_cm,3);assert.equal(job.scenes.length,7);
  assert.equal(new Set(job.scenes.map(s=>s.id.slice(0,2))).size,7);
  const plans=job.scenes.map(planScene);
  const sceneSizes=Object.fromEntries(plans.map(p=>[p.scene.id,p.size.key]));
  for(const p of plans)validateScene(p.scene,p.size);
  validateDiversity(job.scenes,job.chart);
  assert(job.scenes.slice(0,6).every(s=>s.camera.yaw===0)&&Math.abs(job.scenes[6].camera.yaw)>0,'Default: 02–07 frontal, 08 matched to its observed oblique wall');
  const source=path.resolve(base,job.artwork),bytes=fs.readFileSync(source);
  assert(!contained(out,source),'Original must be outside output');
  if(a.verify)await inspectArtwork(bytes,size);
  const art=a.verify?null:await prepareArtwork(bytes,size);
  const rooms=new Map(),foregrounds=new Map(),surfaces=new Map(),roomHashes=[],foregroundHashes=[],surfaceHashes=[];
  async function overlay(file,label){
    const b=fs.readFileSync(path.resolve(base,file)),m=await sharp(b).metadata();
    assert(m.format==='png'&&m.width===m.height&&m.hasAlpha&&!(await sharp(b).stats()).isOpaque,label+' must be an aligned square transparent PNG');
    return {hash:hash(b),data:await sharp(b).resize(N,N).ensureAlpha().raw().toBuffer()};
  }
  for(const s of job.scenes){
    const f=path.resolve(base,s.background),b=fs.readFileSync(f),m=await sharp(b).metadata();
    assert(!contained(ROOT,f),'Do not use bundled common room backgrounds');
    assert(m.width===m.height,'Room background must be square; do not silently crop geometry');
    if(s.id.startsWith('08_'))assert.equal(s.wall_perspective.background_sha256,hash(b),'Wall calibration belongs to a different background; remeasure after edits');
    roomHashes.push(hash(b));rooms.set(s.id,await sharp(b).resize(N,N).ensureAlpha().raw().toBuffer());
    if(s.foreground){const o=await overlay(s.foreground,'Foreground');foregroundHashes.push(o.hash);foregrounds.set(s.id,o.data);}
    if(s.surface_overlay){const o=await overlay(s.surface_overlay,'Surface overlay');surfaceHashes.push(o.hash);surfaces.set(s.id,o.data);}
  }
  const cs=job.chart;assert(typeof cs.background==='string'&&!cs.scene,'Chart needs its own independent background, not a scene reference');
  assert(cs.view==='frontal','Chart needs an inspected frontal wall');
  const cf=path.resolve(base,cs.background),cb=fs.readFileSync(cf),cm=await sharp(cb).metadata();
  assert(!contained(ROOT,cf)&&cm.width===cm.height,'Chart needs a new square generated background');
  roomHashes.push(hash(cb));assert.equal(new Set(roomHashes).size,8,'Eight distinct background files required, including independent chart');
  const chartBackground=await sharp(cb).resize(N,N).ensureAlpha().raw().toBuffer();
  const rows=guideRows(cs);
  for(const row of rows)validatePlacement(row.scene,row.size);
  let chartSurface=null;
  if(cs.surface_overlay){const o=await overlay(cs.surface_overlay,'Chart surface');surfaceHashes.push(o.hash);chartSurface=o.data;}
  const w=loadWhite();
  const engine=hash(Buffer.concat(['compose.cjs','scene-sizing.cjs','size-guide.cjs','white-placement.cjs','artwork-source.cjs','wall-perspective.cjs','ratio-calibration.cjs','core.cjs','warp.cjs','runtime.cjs'].map(f=>fs.readFileSync(path.join(__dirname,f)))));
  const fingerprint=hash(Buffer.from(JSON.stringify({job,source:hash(bytes),roomHashes,foregroundHashes,surfaceHashes,engine,white:w.manifest.sha256,output:out})));
  const stateFile=path.join(base,'render-state.json'),exists=fs.existsSync(stateFile);
  let state;
  if(exists){state=read(stateFile);assert(a.resume||a.verify,'Job already exists; use --resume');assert.equal(state.fingerprint,fingerprint,'Job, inputs, output or renderer changed; use a new job folder');}
  else{assert(!a.verify,'No completed job state');assert(!fs.existsSync(out)||fs.readdirSync(out).length===0,'Output already contains files');state={fingerprint,finish:FINISH,sku:job.sku,source_sha256:hash(bytes),output_layout:'single-set',display_size:size.key,physical_in:[size.width,size.height],status:'incomplete',files:{}};}
  state.scene_sizes=sceneSizes;
  const expected=['01_white',...job.scenes.map(x=>x.id),'09_size_chart'].map(id=>`${id}.jpg`);
  async function verifyFile(f){const b=fs.readFileSync(path.join(out,f)),m=await sharp(b).metadata();assert.equal(hash(b),state.files[f],'JPG changed: '+f);assert(m.format==='jpeg'&&m.width===N&&m.height===N);await sharp(b,{failOn:'warning'}).raw().toBuffer();}
  const save=()=>{const tmp=stateFile+'.tmp';fs.writeFileSync(tmp,JSON.stringify(state,null,2));fs.renameSync(tmp,stateFile);};
  if(!a.verify){
    fs.mkdirSync(out,{recursive:true});save();
    async function emit(id,data){const f=`${id}.jpg`,dest=path.join(out,f);if(fs.existsSync(dest)){assert(state.files[f],'Untracked existing JPG');await verifyFile(f);return;}const tmp=dest+'.tmp';fs.writeFileSync(tmp,data);fs.renameSync(tmp,dest);state.files[f]=hash(data);save();}
    const printArt=canvasArt(art);
    seamChecks(printArt,size);await emit('01_white',await whiteImage(w,printArt,size));
    for(const {scene:s,size:roomSize} of plans){
      seamChecks(printArt,roomSize);
      await emit(s.id,await sceneImage(rooms.get(s.id),printArt,roomSize,s,foregrounds.get(s.id),surfaces.get(s.id)));
    }
    await emit('09_size_chart',await chartImage(chartBackground,cs,printArt,chartSurface));console.log('DONE single nine-image set');
  }
  for(const f of expected)await verifyFile(f);
  const actual=fs.readdirSync(out);assert.equal(actual.length,9,'Exactly nine JPGs directly inside the SKU folder');assert(actual.every(f=>expected.includes(f)));
  state.status='complete';state.jpg=9;save();console.log(JSON.stringify({status:'verified',finish:FINISH,sku:job.sku,jpg:9,output_layout:'single-set',display_size:size.key,scene_sizes:sceneSizes,output:out}));
  const white=whitePlacement(w.manifest,size);
  fs.writeFileSync(path.join(base,'ratio-calibration.json'),JSON.stringify({
    policy:'Physical 2:1 for all faces. Catalog key 58x28in maps to actual 60x30. All views preserve the source.',
    white:{physical_in:[white.width_in,white.height_in],ratio:white.ratio,front_quad:white.front_quad,side_quad:white.side_quad},
    scenes:plans.map(p=>({...p.report,...checkFaceRatio(p.scene.camera,p.geometry.front,p.size)})),
    chart:rows.map(row=>({...row.report,...checkFaceRatio(row.scene.camera,geometry(row.scene.camera,row.size).front,row.size)}))
  },null,2));
}
if(require.main===module)main().catch(e=>{console.error(e.stack);process.exitCode=1;});
module.exports={matteReturnMask,geometry,validateScene,validateLighting,validateDiversity,sceneImage,chartImage,canvasArt,loadWhite,whiteImage,main};
