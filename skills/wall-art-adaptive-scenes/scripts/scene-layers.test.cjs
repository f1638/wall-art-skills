const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path');
const {sharp}=require('./runtime.cjs'),{buildSceneLayers}=require('./scene-layers.cjs');
test('incident patterns require explicit classification and retain aligned narrow light/shade above diffuse strength',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wall-art-light-regression-')),n=128,raw=Buffer.alloc(n*n*3,170),bg=path.join(dir,'wall.png');
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const v=x>=40&&x<50?245:x>=82&&x<90?85:170;for(let k=0;k<3;k++)raw[(y*n+x)*3+k]=v;}
 await sharp(raw,{raw:{width:n,height:n,channels:3}}).png().toFile(bg);
 const args={background:bg,quad:[[300,300],[1700,300],[1700,1700],[300,1700]],outputDir:dir,id:'test'};
 await assert.rejects(buildSceneLayers(args),/Explicitly inspect/);
 const direct=await buildSceneLayers({...args,id:'direct',pattern:true}),diffuse=await buildSceneLayers({...args,id:'diffuse',pattern:false});
 const alpha=async(p,x,y)=>(await sharp(p).ensureAlpha().raw().toBuffer())[(y*n+x)*4+3];
 assert(await alpha(direct.light,45,64)>2*await alpha(diffuse.light,45,64),'Sun stripe must not use diffuse8% cap');
 assert(await alpha(direct.light,45,64)>80);assert(await alpha(direct.light,65,64)<3,'No invented sun stripe in flat region');
 assert(await alpha(direct.shade,85,64)>80);assert(await alpha(direct.shade,65,64)<3,'Dark stripe stays spatially aligned');
 assert.equal(direct.settings.blurRadius,1.2);assert.equal(diffuse.settings.blurRadius,12);assert.equal(direct.foreground,null);
 const resolved=path.resolve(dir);assert(resolved.startsWith(path.resolve(os.tmpdir())+path.sep)&&path.basename(resolved).startsWith('wall-art-light-regression-'));fs.rmSync(resolved,{recursive:true});
});
