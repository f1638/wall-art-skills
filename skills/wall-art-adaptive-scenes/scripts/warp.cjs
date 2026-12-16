const assert = require('assert/strict');
const { N, homography, inverse, coords, bounds } = require('./core.cjs');
const blank = () => Buffer.alloc(N * N * 4);
function expand(layer) {
  const full = blank(), { width, height, data } = layer.imageData;
  for (let y = 0; y < height; y++) Buffer.from(data.buffer, data.byteOffset + y * width * 4, width * 4).copy(full, ((y + layer.top) * N + layer.left) * 4);
  return full;
}
function sample(art, x, y) {
  x = Math.max(0, Math.min(art.width - 1, x)); y = Math.max(0, Math.min(art.height - 1, y));
  const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(art.width - 1, x0 + 1), y1 = Math.min(art.height - 1, y0 + 1), tx = x - x0, ty = y - y0;
  const rgb = [0, 0, 0];
  for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) {
    const weight = (j ? ty : 1 - ty) * (k ? tx : 1 - tx), i = ((j ? y1 : y0) * art.width + (k ? x1 : x0)) * 4;
    for (let c = 0; c < 3; c++) rgb[c] += art.data[i + c] * weight;
  }
  return rgb;
}
function createWarp(depthCm) {
  const depthIn = depthCm / 2.54;
  function mapUV(art, size, kind, u, v) {
    const dx = depthIn / size.width * (art.width - 1), dy = depthIn / size.height * (art.height - 1);
    if (kind === 'left') return [(1 - u) * dx, v * (art.height - 1)];
    if (kind === 'right') return [art.width - 1 - u * dx, v * (art.height - 1)];
    if (kind === 'bottom') return [u * (art.width - 1), art.height - 1 - v * dy];
    return [u * (art.width - 1), v * (art.height - 1)];
  }
  function warp(art, size, quad, mask, kind = 'front', shade = false) {
    const output = blank(), box = bounds(quad), inv = inverse(homography(quad));
    for (let y = box.top; y < box.bottom; y++) for (let x = box.left; x < box.right; x++) {
      const i = (y * N + x) * 4, alpha = mask[i + 3];
      if (!alpha) continue;
      const [u, v] = coords(inv, x + .5, y + .5), [sx, sy] = mapUV(art, size, kind, u, v), rgb = sample(art, sx, sy);
      const light = shade ? Math.max(.58, Math.min(.99, (mask[i] * .2126 + mask[i + 1] * .7152 + mask[i + 2] * .0722) / 248)) : 1;
      for (let c = 0; c < 3; c++) output[i + c] = Math.round(rgb[c] * light);
      output[i + 3] = alpha;
    }
    return output;
  }
  function seamChecks(art, size) {
    let maximum = 0;
    for (let i = 0; i <= 64; i++) {
      const t = i / 64;
      for (const [kind, u, v, frontU, frontV] of [['left', 1, t, 0, t], ['right', 0, t, 1, t], ['bottom', t, 0, t, 1]]) {
        const a = sample(art, ...mapUV(art, size, kind, u, v)), b = sample(art, ...mapUV(art, size, 'front', frontU, frontV));
        maximum = Math.max(maximum, ...a.map((value, c) => Math.abs(value - b[c])));
      }
    }
    assert.equal(maximum, 0);
    return maximum;
  }
  return { warp, seamChecks };
}
function printedLighting(name, data, refined = false) {
  if (name === '31_Surface_lighting' || name === '32_Canvas_texture' || name.endsWith('_canvas_surface')) {
    for (let i = 0; i < data.length; i += 4) {
      const textured = name === '32_Canvas_texture' || name.endsWith('_canvas_surface');
      const cap = textured ? (refined ? 19 : 12) : 22;
      if (data[i] > 220) data[i + 3] = Math.min(cap, Math.round(data[i + 3] * (refined && textured ? .32 : .18)));
      else data[i + 3] = Math.min(textured ? (refined ? 23 : 18) : 30, data[i + 3]);
      if (data[i + 3] === 0) data[i] = data[i + 1] = data[i + 2] = 0;
    }
  }
  return data;
}
module.exports = { expand, createWarp, printedLighting };
