const assert = require('node:assert/strict');
const {N} = require('./core.cjs');
const {expand} = require('./warp.cjs');

// The approved PSD is immutable. Retarget its lighting, fold masks and
// silhouette before projecting the complete source. Keep the side width.
function whitePlacement(manifest, size) {
  const p = manifest.scene.placements.find(p => p.size === size.key);
  assert(p, 'Missing approved white placement');
  const sx = size.width / p.width_in, sy = size.height / p.height_in;
  if (sx === 1 && sy === 1) return {...p, layer: expand};
  assert(size.key === '58x28in' && p.width_in === 58 && p.height_in === 28);
  const [[a],[b]] = p.front_quad, mid = (a + b) / 2, cy = p.camera.cy;
  // Slight translation keeps the additional two inches and cast inside the page.
  const dx = -12, left = mid + dx + (a - mid)*sx, right = mid + dx + (b - mid)*sx;
  const xTo = x => x < a ? left+x-a : x > b ? right+x-b : mid+dx+(x-mid)*sx;
  const xFrom = x => x < left ? a+x-left : x > right ? b+x-right : mid+(x-mid-dx)/sx;
  const yTo = y => cy+(y-cy)*sy;
  const quad = q => q.map(([x,y]) => [xTo(x),yTo(y)]);
  const front = quad(p.front_quad), side = quad(p.side_quad);
  const bottom = [front[3],front[2], [right-(b-p.bottom_quad[2][0]), yTo(p.bottom_quad[2][1])],side[3]];
  assert(right < N && side[0][0] > 0 && front[0][1] > 0 && front[3][1] < N);
  // The return runs underneath the face. Its visible edge must meet the front.
  function layer(l) {
    const {data,width,height} = l.imageData;
    const dst = Buffer.alloc(N*N*4);
    const minX = Math.max(0,Math.floor(xTo(l.left))-2), maxX = Math.min(N,Math.ceil(xTo(l.right))+2);
    const minY = Math.max(0,Math.floor(yTo(l.top))-2), maxY = Math.min(N,Math.ceil(yTo(l.bottom))+2);
    const values = new Float64Array(4);
    for (let y=minY; y<maxY; y++) {
      const v = cy+(y+.5-cy)/sy-.5-l.top, j = Math.floor(v), fy=v-j;
      for (let x=minX; x<maxX; x++) {
        const u = xFrom(x+.5)-.5-l.left, i = Math.floor(u), fx=u-i;
        values.fill(0);
        for (let a=0; a<2; a++) for (let b=0; b<2; b++) {
          if(i+a<0||i+a>=width||j+b<0||j+b>=height) continue;
          const src=((j+b)*width+i+a)*4;
          const weight=(a?fx:1-fx)*(b?fy:1-fy)*data[src+3];
          values[3]+=weight;
          for(let k=0;k<3;k++)values[k]+=data[src+k]*weight;
        }
        if (values[3]<.5) continue;
        const index = 4*(y*N+x);
        dst[index+3]=Math.round(values[3]);
        for(let k=0;k<3;k++)dst[index+k]=Math.round(values[k]/values[3]);
      }
    }
    return dst;
  }
  return {size:size.key, width_in:size.width,height_in:size.height,ratio:size.width/size.height,
    front_quad:front,side_quad:side,bottom_quad:bottom,layer};
}
module.exports={whitePlacement};
