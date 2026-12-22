// NUSANTARA KART GP — shared tuning numbers and racer roster.
// Feel targets: top speed feels like ~26 m/s, 0-to-top in about 2.2 s,
// drift sparks charge blue -> orange -> violet, off-road costs 40% speed,
// and the AI rubber-band stays inside plus or minus 8%.

export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 3;
export const ROAD_WIDTH = 2200;
export const CAMERA_HEIGHT = 1220;
export const CAMERA_DEPTH = 0.95;
export const DRAW_DISTANCE = 170;
export const FOG_DENSITY = 4.2;
export const TOTAL_LAPS = 3;
export const RACER_COUNT = 8;

export const MAX_SPEED = 11800;          // world units per second
export const ACCELERATION = MAX_SPEED / 2.2;
export const BRAKING = -MAX_SPEED * 0.9;
export const DECELERATION = -MAX_SPEED / 6;
export const OFFROAD_LIMIT = MAX_SPEED * 0.6;   // the -40% off-road rule
export const CENTRIFUGAL = 0.31;

export const DRIFT_TIERS = [
  { charge: 0.8, color: '#38b6ff', boostTime: 0.6, name: 'BLUE' },
  { charge: 1.7, color: '#ff8a1e', boostTime: 1.7, name: 'ORANGE' },
  { charge: 2.6, color: '#c44dff', boostTime: 2.6, name: 'VIOLET' },
];
export const BOOST_PAD_TIME = 1.2;
export const NITRO_TIME = 2.0;
export const MINI_TURBO_GAIN = 1.25;

export const ITEMS = [
  { id: 'rocket', label: 'ROCKET', glyph: '▲', color: '#ff4757' },
  { id: 'oil', label: 'OIL SLICK', glyph: '●', color: '#2f3542' },
  { id: 'shield', label: 'SHIELD', glyph: '◆', color: '#2ed573' },
  { id: 'nitro', label: 'NITRO', glyph: '★', color: '#ffa502' },
];

export const RACERS = [
  { name: 'YOU', body: '#ff2e63', trim: '#ffe45e', helmet: '#ffffff', skill: 1.0 },
  { name: 'SARI', body: '#00b8d9', trim: '#ffffff', helmet: '#ff2e63', skill: 0.985 },
  { name: 'BIMA', body: '#ffb400', trim: '#273c75', helmet: '#273c75', skill: 0.975 },
  { name: 'DEWI', body: '#7c3aed', trim: '#f9a8d4', helmet: '#fde68a', skill: 0.99 },
  { name: 'ARJUNA', body: '#12b76a', trim: '#fef08a', helmet: '#ffffff', skill: 0.965 },
  { name: 'LARAS', body: '#ff6b35', trim: '#1d3557', helmet: '#a8dadc', skill: 0.955 },
  { name: 'GALIH', body: '#4361ee', trim: '#90e0ef', helmet: '#ffb400', skill: 0.98 },
  { name: 'RANI', body: '#ef476f', trim: '#06d6a0', helmet: '#118ab2', skill: 0.945 },
];

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const overlap = (x1, w1, x2, w2, percent = 1) => {
  const half = (w1 + w2) / 2 * percent;
  return Math.abs(x1 - x2) < half;
};
export const formatTime = (seconds) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};
