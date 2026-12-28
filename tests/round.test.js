import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mapPoint } from '../docs/geo.js';
import {
  dangerLevel, deal, decide, levels, matches, ROUND_SIZE,
  swipeDirection, undo, validRound
} from '../docs/round.js';

const tours = JSON.parse(await readFile(new URL('../docs/tours.json', import.meta.url)));
const first = deal(tours);

test('the catalogue contains enough distinct profiles and all the displayed fields', () => {
  assert.ok(tours.length >= ROUND_SIZE);
  assert.equal(new Set(tours.map(t => t.id)).size, tours.length);
  for (const t of tours) {
    assert.match(t.id, /^[a-z0-9-]+$/);
    for (const key of ['name','location','time','aspect','bio','snow','view','prompt','answer']) {
      assert.ok(typeof t[key] === 'string' && t[key].trim(), `${t.id}: ${key}`);
    }
    for (const key of ['freshSnowCm', 'maxSlope', 'ascentM', 'distanceKm', 'views']) {
      assert.ok(Number.isFinite(t[key]) && t[key] >= 0, `${t.id}: ${key}`);
    }
    assert.ok(t.views <= 10 && t.maxSlope <= 90);
    if ('coverY' in t) {
      assert.ok(Number.isFinite(t.coverY) && t.coverY >= 0 && t.coverY <= 100, t.id);
    }
    assert.ok(t.avalancheTomorrow === null || dangerLevel(t.avalancheTomorrow));
    assert.equal(t.photos.length, 3);
  }
});

test('each gallery has three distinct WebP images and descriptive alt text', async () => {
  const files = new Set();
  for (const t of tours) {
    for (const [i, alt] of t.photos.entries()) {
      assert.ok(alt.trim());
      const file = new URL(`../docs/assets/tours/${t.id}-${i + 1}.webp`, import.meta.url);
      const data = await readFile(file);
      assert.equal(data.toString('ascii', 0, 4), 'RIFF');
      assert.equal(data.toString('ascii', 8, 12), 'WEBP');
      assert.ok(data.length > 1024);
      files.add(data.toString('base64'));
    }
  }
  assert.equal(files.size, tours.length * 3);
});

test('every profile has plausible altitudes, a distinct area map and local labels', async () => {
  const maps = new Set();
  for (const { id, startAltitudeM, altitudeM, ascentM, map } of tours) {
    assert.ok(Number.isInteger(startAltitudeM) && Number.isInteger(altitudeM), id);
    assert.ok(altitudeM >= startAltitudeM && altitudeM - startAltitudeM <= ascentM, id);
    assert.ok(Number.isFinite(map.lat) && Math.abs(map.lat) < 90, id);
    assert.ok(Number.isFinite(map.lon) && Math.abs(map.lon) <= 180, id);
    assert.deepEqual(mapPoint(map, map.lat, map.lon), { x: .5, y: .5 });
    assert.ok(map.places.length > 0, id);
    for (const [name, lat, lon] of map.places) {
      const { x, y } = mapPoint(map, lat, lon);
      assert.ok(name.trim() && x > 0 && x < 1 && y > 0 && y < 1, id + ' ' + name);
    }
    const data = await readFile(new URL(`../docs/assets/maps/${id}.webp`, import.meta.url));
    assert.equal(data.toString('ascii', 8, 12), 'WEBP');
    assert.ok(data.length > 1024);
    maps.add(data.toString('base64'));
  }
  assert.equal(maps.size, tours.length);
});

test('ten tours have no repeats and a replay opens differently', () => {
  assert.equal(ROUND_SIZE, 10);
  assert.equal(first.deck[0], tours[0].id);
  let round = first;
  for (let i=0; i<500; i++) {
    assert.ok(validRound(round, tours));
    assert.equal(new Set(round.deck).size, 10);
    assert.equal(round.choices.length, 0);
    const prev = round.deck[0];
    round = deal(tours, prev);
    assert.notEqual(round.deck[0], prev);
  }
  assert.throws(() => deal(tours.slice(0, 9)));
  assert.throws(() => deal([...tours, tours[0]]));
});

test('all 1,024 possible swipe patterns return only right swipes in order', () => {
  for (let mask=0; mask<1024; mask++) {
    let round = first;
    const liked = [];
    for (let n=0; n<10; n++) {
      const isLike = Boolean(mask & (1 << n));
      if (isLike) liked.push(first.deck[n]);
      round = decide(round, isLike);
    }
    assert.deepEqual(matches(round), liked);
    assert.equal(decide(round, true), round);
    assert.equal(round.choices.length, 10);
    assert.equal(first.choices.length, 0);
    const restored = undo(round);
    assert.equal(restored.choices.length, 9);
    assert.deepEqual(decide(restored, round.choices.at(-1)), round);
  }
});

test('empty undo, partial rounds and invalid choices', () => {
  assert.deepEqual(undo(first), first);
  assert.equal(decide(first, 'false'), first);
  const two = decide(decide(first, false), true);
  assert.deepEqual(matches(two), [first.deck[1]]);
  assert.deepEqual(matches(undo(two)), []);
  assert.deepEqual(undo(undo(two)), first);
});

test('corrupt, incomplete or stale local storage cannot corrupt a round', () => {
  assert.ok(validRound(JSON.parse(JSON.stringify(first)), tours));
  for (const value of [
    null, undefined, {}, 2, {...first, deck: []}, {...first, choices: [0]},
    {...first, choices: Array(11).fill(true)}, {...first, deck: Array(10).fill(first.deck[0])},
    {...first, deck: ['missing', ...first.deck.slice(1)]}
  ]) assert.equal(validRound(value, tours), false);
});

test('swiping distinguishes vertical scroll, jitter, flicks, and directional drags', () => {
  for (const sign of [-1, 1]) {
    assert.equal(swipeDirection(0, 260, 0, 400), 0);
    assert.equal(swipeDirection(sign * 120, 194, 2, 400), 0);
    assert.equal(swipeDirection(sign * 20, 1, sign * 2, 400), 0);
    assert.equal(swipeDirection(sign * 55, 2, 0, 400), 0);
    assert.equal(swipeDirection(sign * 55, 2, -sign * 2, 400), 0);
    assert.equal(swipeDirection(sign * 55, 2, sign * 1.2, 400), sign);
    assert.equal(swipeDirection(sign * 90, 2, 0, 300), sign);
    assert.equal(swipeDirection(sign * 125, 5, 0, 470), sign);
  }
});

test('a missing avalanche rating never defaults to a low rating', () => {
  assert.equal(levels[dangerLevel(1)], 'Low');
  assert.equal(levels[dangerLevel(3)], 'Considerable');
  assert.equal(levels[dangerLevel(5)], 'Very high');
  for (const invalid of [-1, 0, 6, 1.5, '2', null, undefined, NaN]) {
    assert.equal(levels[dangerLevel(invalid)], 'Unavailable');
  }
});
