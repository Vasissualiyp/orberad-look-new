// The geometry of the turning selection border, pure. It is built once in the unit radius of a
// node and seeded by the agent's ref: the same agent always gets the same pattern.

/** Radii in node radii. */
export const R = { track: 1.62, hex: 1.78, bracket: 1.9, ring: 2.05, tick: 2.1, box: 2.24 };

/** The settling of a newly shown border: amplitude, frequency (Hz), decay and length (s). */
export const POP = { A: 0.62, f: 2.4, tau: 0.14, total: 0.7 };

const TICK = { minor: 0.05, major: 0.13 };
const LEG = 0.14;

/** FNV-1a of a string, as an unsigned 32-bit number. */
export function hashSeed(s) {
  let hash = 2166136261;
  for (const char of String(s)) {
    hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0;
  }
  return hash;
}

/** mulberry32: a deterministic stream of numbers in [0, 1). */
export function rng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The point at `deg` degrees (clockwise on screen) as "x y". */
function point(r, deg) {
  const angle = (deg * Math.PI) / 180;
  return `${+(r * Math.cos(angle)).toFixed(3)} ${+(r * Math.sin(angle)).toFixed(3)}`;
}

const line = (from, to) => `M${from}L${to}`;

const arcTo = (r, a0, a1) => `A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${point(r, a1)}`;

/** One arc from `a0` to `a1` degrees, at most just short of a full turn. */
export function arcPath(r, a0, a1) {
  const end = a0 + Math.min(359.9, Math.max(0, a1 - a0));
  return `M${point(r, a0)}${arcTo(r, a0, end)}`;
}

/**
 * The circle as `count` dashes of different lengths with gaps between them. Every dash is at
 * least `minLen` degrees, every gap at least `minGap`, and together they make one turn.
 * @returns {{a0: number, a1: number}[]}
 */
export function segments(rand, { count = 7, gapFrac = 0.24, minLen = 6, minGap = 3 } = {}) {
  const share = (base, spread, total, least) => {
    const weights = Array.from({ length: count }, () => base + rand() * spread);
    const sum = weights.reduce((a, b) => a + b, 0);
    return weights.map((weight) => least + (weight / sum) * (total - count * least));
  };
  const lengths = share(0.35, 1.9, 360 * (1 - gapFrac), minLen);
  const gaps = share(0.6, 0.9, 360 * gapFrac, minGap);
  let at = rand() * 360;
  return lengths.map((length, i) => {
    const segment = { a0: at, a1: at + length };
    at = segment.a1 + gaps[i];
    return segment;
  });
}

/**
 * Radial marks evenly spread with a little jitter, every `every`-th one long.
 * @returns {{marks: {a: number, major: boolean}[], d: string}}
 */
export function ticks(rand, { r0, count = 48, every = 6, minor = TICK.minor, major = TICK.major }) {
  const step = 360 / count;
  const start = rand() * step;
  const marks = Array.from({ length: count }, (_, i) => ({
    a: start + i * step + (rand() - 0.5) * step * 0.12,
    major: i % every === 0,
  }));
  const d = marks
    .map((mark) => line(point(r0, mark.a), point(r0 + (mark.major ? major : minor), mark.a)))
    .join('');
  return { marks, d };
}

/** Some edges of a hexagon of circumradius `r`; edge `i` joins the corners `i` and `i + 1`. */
export function hexEdges(r, rot, edges) {
  const corner = (i) => point(r, rot + 60 * i);
  return edges.map((i) => line(corner(i), corner(i + 1))).join('');
}

/** A curved bracket around `deg`: an arc of `span` degrees with a short leg inwards at each end. */
export function bracketPath(r, deg, span, leg) {
  const [a0, a1] = [deg - span / 2, deg + span / 2];
  return `${line(point(r - leg, a0), point(r, a0))}${arcTo(r, a0, a1)}L${point(r - leg, a1)}`;
}

/** `k` distinct integers below `n`, in order. */
function pick(rand, n, k) {
  const pool = Array.from({ length: n }, (_, i) => i);
  const chosen = Array.from(
    { length: k },
    () => pool.splice(Math.floor(rand() * pool.length), 1)[0],
  );
  return chosen.sort((a, b) => a - b);
}

const arcs = (r, list) => list.map((s) => arcPath(r, s.a0, s.a1)).join('');

/** Layer a: the outer dashed ring, a short bright head on its longest dash, and the ticks. */
function outerLayer(rand) {
  const dashes = segments(rand, { count: 6 + Math.floor(rand() * 4) });
  const longest = dashes.reduce((best, s) => (s.a1 - s.a0 > best.a1 - best.a0 ? s : best));
  const marks = ticks(rand, {
    r0: R.tick,
    count: 40 + 4 * Math.floor(rand() * 4),
    every: 5 + Math.floor(rand() * 3),
  });
  return {
    ring: arcs(R.ring, dashes),
    head: arcPath(R.ring, longest.a0, Math.min(longest.a1, longest.a0 + 18)),
    ticks: marks.d,
  };
}

/** Layer b: fragments of a hexagon, four brackets and two dots. */
function middleLayer(rand) {
  const at = rand() * 90;
  const span = 26 + rand() * 10;
  const edges = pick(rand, 6, 3 + Math.floor(rand() * 2));
  return {
    hex: hexEdges(R.hex, rand() * 60, edges),
    brackets: [0, 1, 2, 3].map((i) => bracketPath(R.bracket, at + i * 90, span, LEG)).join(''),
    dots: [0, 1].map((i) =>
      point(R.hex, at + 45 + i * 180)
        .split(' ')
        .map(Number),
    ),
  };
}

/** The whole pattern of one agent: three layers that turn separately. */
export function buildPattern(id) {
  const rand = rng(hashSeed(id));
  const a = outerLayer(rand);
  const b = middleLayer(rand);
  const inner = segments(rand, { count: 9 + Math.floor(rand() * 5), gapFrac: 0.35, minLen: 4 });
  return { a, b, c: { ring: arcs(R.track, inner) } };
}

/** The scale `t` seconds after the border appears: a decaying swing that ends at exactly 1. */
export function popScale(t, o = POP) {
  if (!(t >= 0)) return 1 - o.A;
  if (t >= o.total) return 1;
  return 1 - o.A * Math.exp(-t / o.tau) * Math.cos(2 * Math.PI * o.f * t);
}
