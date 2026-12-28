// Optional, offline-at-runtime cartography for Skinder. Run with Node and sharp.
const { readFile, mkdir, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const sharp = require('sharp');
const tours = require('../docs/tours.json');

const cache = process.env.SKINDER_DEM || join(tmpdir(), 'skinder-glo90');
const output = join(__dirname, '../docs/assets/maps');
const size = 1200;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

async function loadTile(south, west) {
  const lat = (south < 0 ? 'S' : 'N') + String(Math.abs(south)).padStart(2, '0');
  const lon = (west < 0 ? 'W' : 'E') + String(Math.abs(west)).padStart(3, '0');
  const key = lat + '_00_' + lon + '_00';
  const file = join(cache, key + '.tif');
  let bytes;
  try {
    bytes = await readFile(file);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const name = 'Copernicus_DSM_COG_30_' + key + '_DEM';
    const response = await fetch('https://copernicus-dem-90m.s3.amazonaws.com/' + name + '/' + name + '.tif');
    if (!response.ok) throw Error(key + ' returned HTTP ' + response.status);
    bytes = Buffer.from(await response.arrayBuffer());
    await writeFile(file, bytes);
  }
  const { data, info } = await sharp(bytes).toColourspace('b-w')
    .raw({ depth: 'float' }).toBuffer({ resolveWithObject: true });
  return { values: new Float32Array(data.buffer, data.byteOffset, data.length / 4), width: info.width, height: info.height };
}

// GLO-90 tiles span one degree each. Sample the full-resolution height grid
// in metres, including the edge shared with the neighbouring tile.
async function surface(map, span) {
  const north = map.lat + span.height / 2;
  const west = map.lon - span.width / 2;
  const tiles = {};
  for (let y = Math.floor(north - span.height - .001); y <= Math.floor(north); ++y) {
    tiles[y] = {};
    for (let x = Math.floor(west); x <= Math.floor(west + span.width + .003); ++x) {
      tiles[y][x] = await loadTile(y, x);
    }
  }
  function row(tileRow, lon, index) {
    const x = Math.floor(lon);
    const { values, width } = tileRow[x];
    const column = (lon - x) * width;
    const i = Math.floor(column), offset = index * width + i;
    const to = i + 1 === width ? tileRow[x + 1].values[index * width] : values[offset + 1];
    return values[offset] + (to - values[offset]) * (column - i);
  }
  const field = new Float32Array(size * size);
  for (let y = 0; y < size; ++y) {
    const lat = north - (y + .5) / size * span.height;
    const key = Math.ceil(lat) - 1;
    const height = tiles[key][Math.floor(west)].height;
    const line = (key + 1 - lat) * height;
    const i = Math.floor(line);
    for (let x = 0; x < size; ++x) {
      const lon = west + (x + .5) / size * span.width;
      const a = row(tiles[key], lon, i);
      const b = i + 1 === height ? row(tiles[key - 1], lon, 0) : row(tiles[key], lon, i + 1);
      field[y * size + x] = a + (b - a) * (line - i);
    }
  }
  return field;
}

function relief(field, km) {
  // Adapt the colour ramp to the land in this square so low hills and
  // high plateaux are as legible as the Alps. Light comes from the NW.
  const land = [];
  for (let i = 0; i < field.length; i += 83) if (field[i] > 0) land.push(field[i]);
  land.sort((a, b) => a - b);
  const low = land[Math.floor(land.length * .025)];
  const range = Math.max(450, land[Math.floor(land.length * .97)] - low);
  const ramp = [[159,204,182],[186,218,191],[221,231,207],[232,231,217],[230,231,228],[244,248,251],[255,255,255]];
  const light = [39,37,29], shadow = [109,90,68];
  const rgb = Buffer.alloc(size * size * 3);
  const slope = size / (2000 * km) * clamp(3500 / range, 1.4, 4);
  for (let i = 0; i < field.length; ++i) {
    const z = field[i];
    const w = i % size ? field[i - 1] : z;
    const e = (i + 1) % size ? field[i + 1] : z;
    const n = i >= size ? field[i - size] : z;
    const s = i + size < field.length ? field[i + size] : z;
    // The DEM has flattened water surfaces, including fjords and glacial lakes.
    if (z <= 0 || (w === z && e === z && n === z && s === z)) {
      rgb[3*i] = 106;
      rgb[3*i+1] = 192;
      rgb[3*i+2] = 223;
      continue;
    }
    const dx = (e - w) * slope, dy = (s - n) * slope;
    const value = (.59 * dx + .52 * dy + .62) / Math.hypot(dx, dy, 1) - .55;
    const tint = value < 0 ? shadow : light;
    const level = clamp((z - low) / range * (ramp.length - 1), 0, ramp.length - 1.001);
    const j = Math.floor(level);
    for (let c = 0; c < 3; c++) {
      const base = ramp[j][c] + (ramp[j+1][c] - ramp[j][c]) * (level - j);
      rgb[3*i+c] = clamp(Math.round(base + value * tint[c]), 0, 255);
    }
  }
  return rgb;
}

async function main() {
  const { MAP_KM, mapSpan } = await import('../docs/geo.js');
  const ids = process.argv.slice(2);
  if (ids.some(id => !tours.some(t => t.id === id))) throw Error('Unknown tour ID');
  await mkdir(cache, { recursive: true });
  await mkdir(output, { recursive: true });
  for (const { id, map } of tours) {
    if (ids.length && !ids.includes(id)) continue;
    if (!/^[a-z0-9-]+$/.test(id)) throw Error('Invalid tour ID');
    const field = await surface(map, mapSpan(map.lat));
    const pixels = relief(field, MAP_KM);
    const raw = { width: size, height: size, channels: 3 };
    const info = await sharp(pixels, { raw }).webp({ quality: 81 }).toFile(join(output, id + '.webp'));
    console.log(id, Math.round(info.size / 1024) + ' KiB');
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
