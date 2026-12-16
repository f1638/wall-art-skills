// Build aligned working layers from an inspected, empty generated room.
// This is a bounded green-foliage matte, not a general object segmenter.
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {sharp}=require('./runtime.cjs');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function foliageAlpha(r,g,b){
  const excess=g-.6*r-.4*b;
  return clamp((excess-4)/12,0,1)*clamp((g-b-6)/12,0,1)*clamp((g/r-.72)/.12,0,1);
}
async function buildSceneLayers({background,quad,outputDir,id,regions=[],warm=false,pattern,lightGain,shadeGain,maxLight,maxShade,blurRadius}){
  assert(typeof pattern==='boolean','Explicitly inspect and set pattern=true for sunlight/leaf/window shadows, false for diffuse illumination; no missing-field fallback');
  lightGain??=pattern?1.8:.85;shadeGain??=pattern?1.6:.8;
  maxLight??=pattern?.4:.08;maxShade??=pattern?.38:.1;blurRadius??=pattern?1.2:12;
  assert([lightGain,shadeGain,maxLight,maxShade,blurRadius].every(Number.isFinite)&&lightGain>=0&&lightGain<=3&&shadeGain>=0&&shadeGain<=3&&maxLight>=0&&maxLight<=.55&&maxShade>=0&&maxShade<=.55&&blurRadius>=.3&&blurRadius<=20,'Unsupported incident-light settings');
  const {data:rgb,info}=await sharp(background).removeAlpha().raw().toBuffer({resolveWithObject:true}),n=info.width;
  assert(n===info.height&&info.channels===3,'Use square RGB room');fs.mkdirSync(outputDir,{recursive:true});
  const matte=Buffer.alloc(n*n*4),occupied=new Uint8Array(n*n);
  for(const r of regions){
    assert(r.kind==='green_foliage'&&r.box?.length===4&&r.note?.length>10,'Inspect and describe each bounded foliage region');
    const [l,t,rr,b]=r.box.map(Math.round);assert(l>=0&&t>=0&&rr<=n&&b<=n);
    for(let y=t;y<b;y++)for(let x=l;x<rr;x++){
      const q=y*n+x,i=q*3,j=q*4,a=foliageAlpha(rgb[i],rgb[i+1],rgb[i+2]);
      if(a<.01)continue;
      for(let k=0;k<3;k++)matte[j+k]=rgb[i+k];matte[j+3]=Math.round(a*255);occupied[q]=1;
    }
  }
  const {data:blur,info:blurInfo}=await sharp(rgb,{raw:{width:n,height:n,channels:3}}).greyscale().blur(blurRadius).raw().toBuffer({resolveWithObject:true});
  assert(blurInfo.channels===1&&blur.length===n*n,'Luminance map must be single channel');
  const lum=Float32Array.from(blur),pts=quad.map(p=>p.map(v=>v*n/2000)),pad=12;
  const l=clamp(Math.floor(Math.min(...pts.map(p=>p[0])))-pad,0,n-1),r=clamp(Math.ceil(Math.max(...pts.map(p=>p[0])))+pad,0,n);
  const t=clamp(Math.floor(Math.min(...pts.map(p=>p[1])))-pad,0,n-1),b=clamp(Math.ceil(Math.max(...pts.map(p=>p[1])))+pad,0,n);
  // Foreground color is not incident shade. Estimate underlying wall only here.
  for(let y=t;y<b;y++)for(let x=l;x<r;x++)if(occupied[y*n+x]){
    const samples=[];
    for(const dy of [-20,-45,-80,-120])for(const dx of [-25,0,25]){const xx=clamp(x+dx,l,r-1),yy=clamp(y+dy,t,b-1),q=yy*n+xx;if(!occupied[q])samples.push(blur[q]);}
    samples.sort((a,b)=>a-b);if(samples.length)lum[y*n+x]=samples[Math.floor(samples.length/2)];
  }
  const vals=[];for(let y=t;y<b;y+=2)for(let x=l;x<r;x+=2)if(!occupied[y*n+x])vals.push(lum[y*n+x]);
  vals.sort((a,b)=>a-b);assert(vals.length>50);const ref=vals[Math.floor(vals.length*.5)],dark=Buffer.alloc(n*n*4),light=Buffer.alloc(n*n*4);let maxD=0,maxL=0,litPixels=0,shadePixels=0;
  for(let y=t;y<b;y++)for(let x=l;x<r;x++){
    const j=(y*n+x)*4,v=lum[y*n+x]/ref;
    dark[j+3]=Math.round(255*clamp((1-v)*shadeGain,0,maxShade));
    light[j]=255;light[j+1]=warm?241:250;light[j+2]=warm?219:245;
    light[j+3]=Math.round(255*clamp((v-1)*lightGain,0,maxLight));
    maxD=Math.max(maxD,dark[j+3]);maxL=Math.max(maxL,light[j+3]);if(light[j+3]>5)litPixels++;if(dark[j+3]>5)shadePixels++;
  }
  const save=async(name,data)=>{const p=path.join(outputDir,id+'_'+name+'.png');await sharp(data,{raw:{width:n,height:n,channels:4}}).png().toFile(p);return p;};
  const shade=await save('incident_shade',dark),lightFile=await save('incident_light',light),surface=path.join(outputDir,id+'_surface.png');
  await sharp(dark,{raw:{width:n,height:n,channels:4}}).composite([{input:await sharp(light,{raw:{width:n,height:n,channels:4}}).png().toBuffer()}]).png().toFile(surface);
  const foreground=regions.length?await save('foreground',matte):null;
  return {surface,foreground,shade,light:lightFile,settings:{pattern,lightGain,shadeGain,maxLight,maxShade,blurRadius},max_shade_alpha:maxD,max_light_alpha:maxL,lit_pixels:litPixels,shade_pixels:shadePixels,foreground_pixels:occupied.reduce((a,b)=>a+b,0),reference_luminance:ref,regions,method:'Aligned relative wall illumination above print; explicit incident-pattern classification and inspected strength; optional real foliage above light. No opaque wall patch.'};
}
module.exports={buildSceneLayers,foliageAlpha};
