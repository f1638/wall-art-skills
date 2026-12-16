const assert = require('node:assert/strict');
const {sharp} = require('./runtime.cjs');
const {N, SIZES} = require('./core.cjs');
const {checkFrameRatio} = require('./ratio-calibration.cjs');

const PANEL = {left:740, top:154, width:1196, height:598, gap:12};
const SOFA = 84;
const ordered = [...SIZES].sort((a,b)=>a.width-b.width);
const labelOf = size => size.label ?? [size.width,size.height];

function guideRows(cs) {
  assert(cs.view==='frontal' && cs.anchor_type==='sofa' && cs.sofa_width_in===SOFA,
    '09 needs a dedicated straight-on 84-inch sofa room. Measure sofa_bounds and panel_crop.');
  const isBox = b => Array.isArray(b) && b.length===4 && b.every(Number.isFinite);
  assert(isBox(cs.sofa_bounds) && isBox(cs.panel_crop) && isBox(cs.safe_wall), 'Measure sofa_bounds, panel_crop and safe_wall at 2000px');
  const [l,t,r,b] = cs.sofa_bounds;
  const [x,y,w,h] = cs.panel_crop;
  assert(cs.panel_crop.every(Number.isInteger) && x>=0 && y>=0 && w>0 && w===2*h && x+w<=N && y+h<=N,
    'panel_crop must be a 2:1 [left,top,width,height] inside the normalized room');
  const scale=PANEL.width/w, ppi=(r-l)/SOFA, cx=(l+r)/2;
  assert(ppi>=6 && ppi<=30 && l>x && r<x+w && t>y && b>t && b<y+h, 'Show the complete sofa');
  assert((b-t)/ppi>=22 && (b-t)/ppi<=45, 'Check sofa proportions and measurement points');
  assert(Math.abs(cx-(x+w/2))*scale<=12,'Center the crop on the sofa');
  assert((y+h-b)*scale>=48,'Leave clear floor below the sofa width arrow');
  assert((r-l)*scale>=520 && (r-l)*scale<=800,'Reframe the whole room to keep the sofa and artwork readable');
  assert(Number.isFinite(cs.gap_in) && cs.gap_in>0,'Enter measured hanging gap in inches');
  assert(!cs.foreground && !cs.lighting_plan?.foreground_overlap, 'Use a clear chart wall with no foreground crossing');
  const baseline=t-cs.gap_in*ppi;
  const [wl,wt,wr,wb] = cs.safe_wall;
  const X = a => PANEL.left+(a-x)*scale;
  return ordered.map((size,index)=>{
    const top=PANEL.top+index*(PANEL.height+PANEL.gap), Y = a => top+(a-y)*scale;
    const camera={cx,cy:baseline-size.height*ppi/2,ppi,yaw:0,horizon:cs.horizon,distance:cs.distance};
    const scene={...cs,id:'09_size_chart',camera,furniture:{anchor_x:cx,visual_center_x:cx,width_in_assumed:SOFA}};
    const width=size.width*ppi*scale, height=size.height*ppi*scale;
    const face=[X(cx)-width/2,Y(baseline)-height,X(cx)+width/2,Y(baseline)];
    const sofa=[X(l),Y(t),X(r),Y(b)];
    assert(face[1]>=top+62 && face[2]+126<=PANEL.left+PANEL.width && sofa[1]-face[3]>=18,
      'Panel clips artwork or annotations. Reframe the whole room.');
    assert(face[0]>=X(wl) && face[1]-55>=Y(wt) && face[2]+78<=X(wr) && face[3]<=Y(wb),
      'Artwork and measurement labels must fit the measured clear wall');
    const labelScale = Math.min(1,(X(wr)-face[2]-22)/88);
    return {size,index,scene,top,face,sofa,labelScale,report:{
      ...checkFrameRatio({width,height},size),physical_in:[size.width,size.height],label_in:labelOf(size),
      face_px:face,sofa_px:sofa,sofa_in:SOFA,width_fraction:width/(sofa[2]-sofa[0]),wall_ppi:ppi,output_ppi:ppi*scale
    }};
  });
}

const ink='#22303b';
function text(x,y,value,size,weight=400,anchor='start',color=ink,family='Segoe UI, Arial, sans-serif',halo=false) {
  const attrs=`x="${x}" y="${y}" text-anchor="${anchor}" font-family="${family}" font-size="${size}" font-weight="${weight}"`;
  return (halo?`<text ${attrs} stroke="#fffbf3" stroke-opacity=".75" stroke-width="3.2" stroke-linejoin="round">${value}</text>`:'')+
    `<text ${attrs} fill="${color}">${value}</text>`;
}
function arrow(x1,y1,x2,y2,gap=0) {
  const len=Math.hypot(x2-x1,y2-y1);
  return `<g transform="translate(${x1} ${y1}) rotate(${y1===y2?0:90})" fill="${ink}">
    <path d="M0 0l12 -5v10z M${len} 0l-12 -5v10z"/>
    <path d="M9 0H${len/2-gap} M${len/2+gap} 0H${len-9}" fill="none" stroke="${ink}" stroke-width="2.2"/>
  </g>`;
}
// Keep the catalog column independent from room geometry and measurement arrows.
const palette={panel:'#faf7f2', digits:'#292521', detail:'#916041', rule:'#d8c8b6'};
const columnX=(64+PANEL.left)/2;
function guideHeader() {
  return text(N/2,79,'Canvas Size Guide',79,400,'middle',palette.digits,'Baskerville Old Face, Times New Roman, serif')
    +`<path d="M310 55H625 M1375 55H1690" stroke="${palette.rule}" stroke-width="2"/>`
    +text(N/2,128,'See each size above the same 84-inch sofa',35,400,'middle','#665c54');
}
function sizeColumn(size,index,mid) {
  const [w,h]=labelOf(size);
  const tier=['SMALL','MEDIUM','LARGE'][index];
  return (index ? `<path d="M136 ${mid-(PANEL.height+PANEL.gap)/2}H668" stroke="${palette.rule}" stroke-width="2"/>` : '')
    +`<text x="${columnX+5}" y="${mid-107}" fill="${palette.detail}" font-family="Segoe UI, Arial, sans-serif" font-size="35" font-weight="600" text-anchor="middle" letter-spacing="10">${tier}</text>`
    +text(columnX,mid+41,`${w} × ${h}`,122,600,'middle',palette.digits)
    +text(columnX,mid+122,'inches',45,400,'middle','#6d6158');
}
function annotations(rows){
  let body=guideHeader()
    +`<rect x="64" y="${PANEL.top}" width="${PANEL.left-64}" height="${rows.length*PANEL.height+(rows.length-1)*PANEL.gap}" fill="${palette.panel}"/>`;
  const captionScale=Math.min(...rows.map(row=>row.labelScale),1);
  for(const {size,index,top,face:[l,t,r,b],sofa:[sl,,sr,sb]} of rows){
    const [width,height]=labelOf(size),mid=top+PANEL.height/2,cx=(l+r)/2;
    body+=sizeColumn(size,index,mid)
      +arrow(l,t-17,r,t-17)+text(cx,t-28,`${width} in W`,26,600,'middle',ink,undefined,true)
      +arrow(r+12,t,r+12,b)
      +`<g transform="translate(${r+22} ${(t+b)/2+9}) scale(${captionScale} 1)">`
      +text(0,0,`${height} in H`,26,600,'start',ink,undefined,true)+'</g>';
    if(index===0){
      const sy=(sb+top+PANEL.height)/2;
      body+=`<path d="M${sl} ${sy-15}v30 M${sr} ${sy-15}v30" stroke="${ink}" stroke-width="2"/>`
        +arrow(sl,sy,sr,sy,90)+text((sl+sr)/2,sy+10,'84 in sofa',32,600,'middle',ink,undefined,true);
    }
  }
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}">${body}</svg>`);
}
async function renderGuide(cs,rows,renderRow){
  const [left,top,width,height]=cs.panel_crop;
  const layers=[];
  for(const row of rows){
    const rgba=await renderRow(row);
    const input=await sharp(rgba,{raw:{width:N,height:N,channels:4}}).extract({left,top,width,height})
      .resize(PANEL.width,PANEL.height,{fit:'inside'}).png().toBuffer();
    layers.push({input,left:PANEL.left,top:row.top});
  }
  layers.push({input:annotations(rows),left:0,top:0});
  return sharp({create:{width:N,height:N,channels:3,background:'#fcfbf9'}})
    .composite(layers).removeAlpha().jpeg({quality:96,chromaSubsampling:'4:4:4'}).toBuffer();
}
module.exports={PANEL,guideRows,renderGuide,annotations};

