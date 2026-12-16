const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { sharp } = require('./runtime.cjs');
const { N, sizeByKey } = require('./core.cjs');
const { planScene } = require('./scene-sizing.cjs');
const { guideRows } = require('./size-guide.cjs');
const { whitePlacement } = require('./white-placement.cjs');
const { checkFaceRatio } = require('./ratio-calibration.cjs');

const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const poly = (points, color, width = 5) =>
  `<polygon points="${points.map(point => point.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const line = (a, b, color, dashed = false) =>
  `<path d="M${a.join(' ')} L${b.join(' ')}" fill="none" stroke="${color}" stroke-width="4"${dashed ? ' stroke-dasharray="16 12"' : ''}/>`;
const label = (x, y, value) =>
  `<text x="${x}" y="${y}" font-family="Arial" font-size="23" fill="#702034" stroke="white" stroke-width="3" paint-order="stroke">${value}</text>`;

function grid() {
  let markup = '';
  for (let n = 200; n < N; n += 200) {
    markup += `<path d="M${n} 0v${N} M0 ${n}h${N}" fill="none" stroke="#b62e47" stroke-opacity=".42" stroke-width="2"/>`;
    markup += label(n + 6, 30, n) + label(8, n - 6, n);
  }
  return markup;
}

function extendedLine([a, b], color) {
  const slope = (b[1] - a[1]) / (b[0] - a[0]);
  const atZero = a[1] - slope * a[0];
  return line([0, atZero], [N, atZero + N * slope], color, true);
}

function rectangle(cx, cy, width, height) {
  return [[cx-width/2, cy-height/2], [cx+width/2, cy-height/2],
    [cx+width/2, cy+height/2], [cx-width/2, cy+height/2]];
}

async function guides(jobFile, outputDir, reviewDir) {
  const job = read(jobFile);
  const base = path.dirname(jobFile);
  const size = sizeByKey(job.display_size);
  assert(size && job.scenes.length === 7, 'Expected one supported nine-image job');
  const relative = path.relative(path.resolve(outputDir), path.resolve(reviewDir));
  assert(relative.startsWith('..' + path.sep) || path.isAbsolute(relative), 'Place review outside the delivered JPG directory');
  const manifest = read(path.join(__dirname, '../assets/white/manifest.json'));
  const white = whitePlacement(manifest, size);
  const entries = [{ id: '01_white', face: white.front_quad, details: poly(white.side_quad, '#ffa62b') }];
  for (const input of job.scenes) {
    const { scene, size:roomSize, geometry:{front,back}, report } = planScene(input);
    let details = '';
    const axis = scene.furniture.visual_center_x ?? scene.furniture.anchor_x;
    details += line([axis, 0], [axis, N], '#ffc247', true);
    if (scene.wall_perspective) {
      for (const ref of scene.wall_perspective.horizontal_lines) details += extendedLine(ref.points, '#d91862');
      for (const ref of scene.wall_perspective.vertical_lines) details += line(...ref.points, '#d91862');
      for (const ref of scene.wall_perspective.depth_lines ?? []) details += line(...ref.points, '#9a57ef');
      details += extendedLine([front[0], front[1]], '#0bcce5');
      details += extendedLine([front[3], front[2]], '#0bcce5');
      const visible = scene.camera.yaw > 0 ? [0, 3] : [1, 2];
      details += poly([front[visible[0]], back[visible[0]], back[visible[1]], front[visible[1]]], '#ffa62b');
    }
    const [left, top, right, bottom] = scene.safe_wall;
    details += poly([[left, top], [right, top], [right, bottom], [left, bottom]], '#83ab72', 2);
    for(const {bounds:[x,y,r,b]} of scene.keep_clear ?? [])
      details += poly([[x,y],[r,y],[r,b],[x,b]], '#f35b39', 3);
    details += label(48, 80, roomSize.key+' / '+roomSize.width+' x '+roomSize.height+' in');
    entries.push({ id: scene.id, face: front, background: scene.background, details, sizing:report,
      ratio: checkFaceRatio(scene.camera, front, roomSize) });
  }
  const chart = job.chart;
  const rows = guideRows(chart);
  entries.push({id:'09_size_chart',background:chart.background,
    details:rows.map(({index,face:[l,t,r,b],sofa:[sl,st,sr,sb]})=>{
      const cx=(sl+sr)/2;
      return poly(rectangle((l+r)/2,(t+b)/2,r-l,b-t),['#0bcce5','#ffc247','#d91862'][index],4)
        +poly(rectangle(cx,(st+sb)/2,sr-sl,sb-st),'#83ab72',2)
        +line([cx,t-12],[cx,sb+8],'#ffc247',true);
    }).join(''),ratios:rows.map(r=>r.report)});
  const [cl,ct,cw,ch]=chart.panel_crop,[sl,st,sr,sb]=chart.sofa_bounds;
  const chartGrid=poly(rectangle(cl+cw/2,ct+ch/2,cw,ch),'#0bcce5',3)+
    poly(rectangle((sl+sr)/2,(st+sb)/2,sr-sl,sb-st),'#83ab72',3);
  
  fs.mkdirSync(reviewDir, { recursive: true });
  const backgroundDir = path.join(reviewDir, 'backgrounds');
  fs.mkdirSync(backgroundDir, { recursive: true });
  const entryList = [];
  const overlay = markup => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}">${grid()}${markup}</svg>`);
  for (const entry of entries) {
    const filename = entry.id + '.jpg';
    const source = path.join(outputDir, filename);
    const meta = await sharp(source).metadata();
    assert(meta.width === N && meta.height === N && meta.format === 'jpeg', 'Expected a final 2000×2000 JPG: ' + source);
    const dest = path.join(reviewDir, filename);
    await sharp(source).composite([{ input: overlay(entry.details + (entry.face ? poly(entry.face, '#00d9ed') : '')) }]).jpeg({quality:95}).toFile(dest);
    let backgroundGrid;
    if (entry.background) {
      backgroundGrid = path.join('backgrounds', filename);
      await sharp(path.resolve(base, entry.background)).resize(N, N).composite([{ input: overlay(entry.id==='09_size_chart'?chartGrid:'') }]).jpeg({quality:92}).toFile(path.join(reviewDir, backgroundGrid));
    }
    entryList.push({ id: entry.id, source, guide: filename, background_grid: backgroundGrid,
      face_quad: entry.face, sizing:entry.sizing, ratio_check: entry.ratio, frame_checks: entry.ratios });
  }
  fs.writeFileSync(path.join(reviewDir, 'review-guides.json'), JSON.stringify({
    sku: job.sku, display_size: size.key, grid_px: 200, images: entryList,
    checks: 'Compare guides to actual visible contours, furniture, wall features, and chart labels. Geometry overlay is a review aid and does not establish visual acceptance.'
  }, null, 2));
  return entryList;
}

if (require.main === module) {
  const [job, output, review] = process.argv.slice(2);
  if (!job || !output || !review) {
    console.error('Usage: node review-guides.cjs JOB.json JPG_DIRECTORY REVIEW_DIRECTORY');
    process.exitCode = 1;
  } else guides(job, output, review).then(rows => console.log(`${rows.length} review images`))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { guides };
