const test = require('node:test');
const assert = require('node:assert/strict');
const { sharp } = require('./runtime.cjs');
const { SIZES } = require('./core.cjs');
const { inspectArtwork, prepareArtwork } = require('./artwork-source.cjs');

test('A 2:1 original fits all products including the large catalog option', async () => {
  const original = await sharp({
    create: { width: 200, height: 100, channels: 3, background: '#926f43' }
  }).png().toBuffer();
  for (const size of SIZES) {
    const result = await inspectArtwork(original, size);
    assert.deepEqual(result.matching_sizes, ['58x28in', '46x23in', '40x20in']);
  }
  const oldRatio = await sharp({create:{width:116,height:56,channels:3,background:'white'}}).png().toBuffer();
  await assert.rejects(prepareArtwork(oldRatio, SIZES[0]), /Matching sizes: none/);
});

test('A matched original retains the colored content at all four corners after resampling', async () => {
  const width = 120;
  const height = 60;
  const colors = [[231, 27, 47], [23, 201, 77], [41, 70, 218], [240, 180, 36]];
  const rgb = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const corner = Number(x >= width/2) + 2*Number(y >= height/2);
      rgb.set(colors[corner], (y*width+x)*3);
    }
  }
  const original = await sharp(rgb, {raw:{width,height,channels:3}}).png().toBuffer();
  const face = await prepareArtwork(original, SIZES[0]);
  assert.deepEqual([face.width,face.height],[3000,1500]);
  const indices = [0,face.width-1,(face.height-1)*face.width,face.width*face.height-1];
  for (const [i, index] of indices.entries()) {
    assert.deepEqual([...face.data.subarray(index*4,index*4+4)],[...colors[i],255]);
  }
});
