const assert = require('node:assert/strict');
const fs = require('node:fs');
const { sharp } = require('./runtime.cjs');
const { SIZES, sizeByKey } = require('./core.cjs');

async function inspectArtwork(bytes, size) {
  const image = sharp(bytes, { failOn: 'warning' });
  const meta = await image.metadata();
  assert(['png', 'jpeg', 'webp'].includes(meta.format) && (meta.pages || 1) === 1 &&
    (!meta.orientation || meta.orientation === 1), 'Use upright single-frame PNG/JPEG/WebP artwork');
  const { width, height } = meta;
  const matchingSizes = SIZES.filter(candidate => width * candidate.height === height * candidate.width)
    .map(candidate => candidate.key);
  assert(width * size.height === height * size.width,
    `Original ${width}×${height} does not match the ${size.width}×${size.height}-inch face. ` +
    `Matching sizes: ${matchingSizes.join(', ') || 'none'}. Supply matching artwork or confirm a matching product size. Cropping, padding, extension and stretching are disabled.`);
  if (meta.hasAlpha) assert((await image.stats()).isOpaque, 'Artwork must be opaque');
  return { width, height, matching_sizes: matchingSizes };
}

async function prepareArtwork(bytes, size) {
  await inspectArtwork(bytes, size);
  const width = size.width * 50;
  const height = size.height * 50;
  const { data, info } = await sharp(bytes, { failOn: 'warning' })
    .resize(width, height, { fit: 'inside' }).ensureAlpha().raw()
    .toBuffer({ resolveWithObject: true });
  assert(info.width === width && info.height === height && info.channels === 4,
    'Artwork must fit the whole face at one uniform scale');
  return { width, height, data };
}

if (require.main === module) {
  (async () => {
    const [file, key = '58x28in'] = process.argv.slice(2);
    const size = sizeByKey(key);
    assert(file && size, 'Use artwork-source.cjs ORIGINAL [58x28in|60x30in|46x23in|40x20in]');
    const bytes = fs.readFileSync(file);
    const result = await inspectArtwork(bytes, size);
    await sharp(bytes, { failOn: 'warning' }).raw().toBuffer();
    console.log(JSON.stringify({ ...result, display_size: size.key, physical_in: [size.width, size.height], crop: false, padding: false }));
  })().catch(error => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { inspectArtwork, prepareArtwork };
