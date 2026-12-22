// The island circuit: a closed loop of pseudo-3D road segments.
// Each segment carries its curve, hill height, roadside scenery, and any
// item boxes or boost pads sitting on it. The loop crosses bridges between
// miniature islands, so scenery alternates sand, grass, palms, split
// candi-bentar gates and bamboo watch towers.
import { SEGMENT_LENGTH, RUMBLE_LENGTH } from './config.js';

const LENGTH = { none: 0, short: 18, medium: 32, long: 48 };
const CURVE = { none: 0, easy: 2, medium: 4, hard: 6 };
const HILL = { none: 0, low: 20, medium: 40, high: 60 };

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    sprites: [],
    itemBoxes: [],
    boostPad: false,
    shortcut: false,
    bridge: false,
    p1: { world: { y: lastY(segments), z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
    color: Math.floor(n / RUMBLE_LENGTH) % 2,
  });
}

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + y * SEGMENT_LENGTH;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, curve * (n / enter), startY + (endY - startY) * easeInOut(n / enter) * (enter / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, startY + (endY - startY) * ((enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, curve * (1 - n / leave), startY + (endY - startY) * ((enter + hold + n) / total));
  }
}

const easeInOut = (t) => t * t * (3 - 2 * t);
const addStraight = (s, n) => addRoad(s, n, n, n, CURVE.none, HILL.none);
const addHill = (s, n, h) => addRoad(s, n, n, n, CURVE.none, h);
const addCurve = (s, n, c, h) => addRoad(s, n, n, n, c, h);
const addSCurves = (s) => {
  addRoad(s, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, HILL.low);
  addRoad(s, LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.medium, HILL.medium);
  addRoad(s, LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.easy, -HILL.low);
  addRoad(s, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.medium, HILL.medium);
  addRoad(s, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, -HILL.medium);
};
const addDownhillToEnd = (s, n) => addRoad(s, n, n, n, -CURVE.easy, -lastY(s) / SEGMENT_LENGTH);

function scatterScenery(segments) {
  for (let n = 10; n < segments.length; n += 2) {
    const seg = segments[n];
    const side = n % 4 === 0 ? 1 : -1;
    // Palms and island mounds hug the road; gates and towers are landmarks.
    if (n % 46 === 0) seg.sprites.push({ kind: 'gate', offset: side * 2.1, scale: 1.25 });
    else if (n % 58 === 0) seg.sprites.push({ kind: 'tower', offset: -side * 2.6, scale: 1.1 });
    else if (n % 6 === 0) seg.sprites.push({ kind: 'palm', offset: side * (1.55 + (n % 5) * 0.22), scale: 0.9 + (n % 3) * 0.18 });
    else if (n % 10 === 0) seg.sprites.push({ kind: 'island', offset: -side * 3.1, scale: 1.5 });
    else if (n % 14 === 0) seg.sprites.push({ kind: 'rock', offset: side * 1.8, scale: 0.8 });
    if (n % 90 === 0) seg.sprites.push({ kind: 'banner', offset: 0, scale: 1 });
  }
  // Bridge stretches: rails instead of islands, water right at the edge.
  const bridgeRanges = [[210, 285], [760, 845], [1180, 1255]];
  for (const [from, to] of bridgeRanges) {
    for (let n = from; n < Math.min(to, segments.length); n++) {
      segments[n].bridge = true;
      if (n % 3 === 0) {
        segments[n].sprites.push({ kind: 'rail', offset: -1.28, scale: 0.55 });
        segments[n].sprites.push({ kind: 'rail', offset: 1.28, scale: 0.55 });
      }
    }
  }
}

function placePickups(segments) {
  const boxRows = [120, 330, 540, 700, 930, 1090, 1320, 1480];
  for (const at of boxRows) {
    if (at >= segments.length) continue;
    for (const x of [-0.62, 0, 0.62]) {
      segments[at].itemBoxes.push({ x, taken: false, respawn: 0, spin: x * 4 });
    }
  }
  // One last row of boxes on the run to the finish gantry.
  for (const x of [-0.62, 0, 0.62]) {
    segments[segments.length - 18].itemBoxes.push({ x, taken: false, respawn: 0, spin: x * 4 });
  }
  const pads = [180, 470, 640, 880, 1010, 1210, 1400];
  for (const at of pads) {
    for (let n = at; n < at + 3 && n < segments.length; n++) segments[n].boostPad = true;
  }
  // The bamboo shortcut: planks inside the big hairpin. Riding them waives
  // the off-road penalty and skips the worst of the centrifugal push.
  for (let n = 560; n < 640 && n < segments.length; n++) {
    segments[n].shortcut = true;
    if (n % 3 === 0) segments[n].sprites.push({ kind: 'plank', offset: 1.35, scale: 0.7 });
  }
}

export function buildTrack() {
  const segments = [];
  addStraight(segments, LENGTH.short);            // start / finish straight
  addCurve(segments, LENGTH.medium, CURVE.easy, HILL.low);
  addHill(segments, LENGTH.medium, HILL.medium);
  addCurve(segments, LENGTH.long, CURVE.medium, HILL.low);   // bridge 1
  addSCurves(segments);
  addCurve(segments, LENGTH.long, -CURVE.hard, HILL.medium); // the hairpin
  addStraight(segments, LENGTH.medium);
  addCurve(segments, LENGTH.long, CURVE.hard, -HILL.low);
  addHill(segments, LENGTH.long, HILL.high);
  addCurve(segments, LENGTH.medium, -CURVE.medium, HILL.low); // bridge 2
  addSCurves(segments);
  addCurve(segments, LENGTH.long, CURVE.medium, HILL.medium);
  addStraight(segments, LENGTH.long);              // bridge 3
  addCurve(segments, LENGTH.long, -CURVE.hard, -HILL.medium);
  addHill(segments, LENGTH.medium, -HILL.low);
  addCurve(segments, LENGTH.medium, CURVE.easy, HILL.none);
  addDownhillToEnd(segments, LENGTH.long);
  // Keep the island hills gentle: scale every height so the whole circuit
  // rises only a few kart-lengths, and the home straight never falls off a
  // cliff that hides the road ahead.
  let maxY = 0;
  for (const seg of segments) maxY = Math.max(maxY, seg.p1.world.y, seg.p2.world.y);
  const heightScale = maxY > 0 ? 5200 / maxY : 1;
  for (const seg of segments) {
    seg.p1.world.y *= heightScale;
    seg.p2.world.y *= heightScale;
  }
  scatterScenery(segments);
  placePickups(segments);
  segments[findSegmentIndex(segments, 0)].finish = true;
  return {
    segments,
    length: segments.length * SEGMENT_LENGTH,
    segmentAt: (z) => segments[findSegmentIndex(segments, z)],
  };
}

export function findSegmentIndex(segments, z) {
  const wrapped = ((z % (segments.length * SEGMENT_LENGTH)) + segments.length * SEGMENT_LENGTH) % (segments.length * SEGMENT_LENGTH);
  return Math.floor(wrapped / SEGMENT_LENGTH) % segments.length;
}

// A stylised closed outline of the island circuit for the minimap: one
// point every few segments around a wobbly island loop, so kart dots travel
// the map in step with their real progress around the track.
export function minimapOutline(segments) {
  const points = [];
  for (let n = 0; n < segments.length; n += 4) {
    const t = (n / segments.length) * Math.PI * 2 - Math.PI / 2;
    const r = 1 + 0.2 * Math.sin(t * 3 + 0.6) + 0.11 * Math.cos(t * 5);
    points.push({ x: Math.cos(t) * r * 1.22, y: Math.sin(t) * r * 0.92, index: n });
  }
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  return { points, minX, maxX, minY, maxY };
}
