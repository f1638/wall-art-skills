const fs=require('fs');
const path=require('path');
const assert=require('assert/strict');
const crypto=require('crypto');
const {sharp}=require('./runtime.cjs');
const {writePsdBuffer,readPsd,initializeCanvas}=require('ag-psd');
initializeCanvas(()=>{throw new Error('Canvas API is not used');},(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}));
const OUT=process.env.WALL_ART_OUTPUT_DIR||process.cwd();
const N = 2000;

// key and label identify the catalog option. All geometry uses physical inches.
const SIZES = [
  { key: '58x28in', width: 60, height: 30, cm: [152.4, 76.2], label: [58, 28] },
  { key: '46x23in', width: 46, height: 23, cm: [116.84, 58.42] },
  { key: '40x20in', width: 40, height: 20, cm: [101.6, 50.8] },
];

function sizeByKey(key = '58x28in') {
  return SIZES.find(s => s.key === key || key === `${s.width}x${s.height}in`);
}

const mkdir = dir => fs.mkdirSync(dir, { recursive: true });

const write = (file, data) => { mkdir(path.dirname(file)); fs.writeFileSync(file, data); };

function homography(q) {
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]] = q;
  const dx1=x1-x2, dx2=x3-x2, dx3=x0-x1+x2-x3;
  const dy1=y1-y2, dy2=y3-y2, dy3=y0-y1+y2-y3;
  const den=dx1*dy2-dx2*dy1;
  const g=(dx3*dy2-dx2*dy3)/den, h=(dx1*dy3-dx3*dy1)/den;
  return [x1-x0+g*x1, x3-x0+h*x3, x0, y1-y0+g*y1, y3-y0+h*y3, y0, g, h, 1];
}

function inverse(m) {
  const [a,b,c,d,e,f,g,h,i]=m;
  const r=[e*i-f*h,c*h-b*i,b*f-c*e,f*g-d*i,a*i-c*g,c*d-a*f,d*h-e*g,b*g-a*h,a*e-b*d];
  const det=a*r[0]+b*r[3]+c*r[6];
  return r.map(n=>n/det);
}

function coords(inv,x,y) {
  const z=inv[6]*x+inv[7]*y+inv[8];
  return [(inv[0]*x+inv[1]*y+inv[2])/z,(inv[3]*x+inv[4]*y+inv[5])/z];
}

function bounds(q, pad=0) {
  const left=Math.max(0,Math.floor(Math.min(...q.map(p=>p[0])))-pad);
  const top=Math.max(0,Math.floor(Math.min(...q.map(p=>p[1])))-pad);
  const right=Math.min(N,Math.ceil(Math.max(...q.map(p=>p[0])))+pad);
  const bottom=Math.min(N,Math.ceil(Math.max(...q.map(p=>p[1])))+pad);
  return {left,top,right,bottom,width:right-left,height:bottom-top};
}

function composite(background,layers) {
  const result=Buffer.from(background);
  for(const {data} of layers) for(let i=0;i<result.length;i+=4) {
    const a=data[i+3]/255;
    if(a===0)continue;
    const da=result[i+3]/255, outA=a+da*(1-a);
    for(let c=0;c<3;c++)result[i+c]=Math.round((data[i+c]*a+result[i+c]*da*(1-a))/outA);
    result[i+3]=Math.round(outA*255);
  }
  return result;
}

function psdLayer(name,data) {
  let x0=N,y0=N,x1=0,y1=0;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(data[(y*N+x)*4+3]) {
    x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+1);y1=Math.max(y1,y+1);
  }
  if(x1<=x0)return {name,left:0,top:0,imageData:{width:1,height:1,data:new Uint8ClampedArray(4)}};
  const width=x1-x0,height=y1-y0, cropped=Buffer.alloc(width*height*4);
  for(let y=y0;y<y1;y++)data.copy(cropped,(y-y0)*width*4,(y*N+x0)*4,(y*N+x1)*4);
  return {name,left:x0,top:y0,imageData:{width,height,data:new Uint8ClampedArray(cropped)}};
}

function savePSD(file,background,groups,compositeData,linkedFiles=[]) {
  const psd={width:N,height:N,channels:3,bitsPerChannel:8,colorMode:3,
    imageData:{width:N,height:N,data:new Uint8ClampedArray(compositeData)},
    children:[psdLayer('00_BACKGROUND',background),...groups],linkedFiles};
  write(file,writePsdBuffer(psd,{generateThumbnail:false,trimImageData:false}));
  const check=readPsd(fs.readFileSync(file),{skipLayerImageData:true,skipCompositeImageData:true,skipThumbnail:true});
  if(check.width!==N||check.height!==N||check.children.length!==groups.length+1)throw new Error('Invalid PSD '+file);
  return {file:path.relative(OUT,file).replaceAll('\\','/'),groups:check.children.map(l=>({name:l.name,hidden:!!l.hidden,layers:l.children?.length||1})),linkedFiles:check.linkedFiles?.length||0};
}
module.exports={N,SIZES,sizeByKey,homography,inverse,coords,bounds,composite,psdLayer,savePSD};
