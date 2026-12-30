import assert from 'node:assert/strict';
import test from 'node:test';

import {
  POP,
  R,
  arcPath,
  bracketPath,
  buildPattern,
  hashSeed,
  hexEdges,
  popScale,
  rng,
  segments,
  ticks,
} from '../../src/orberad_look_new/static/cyber.js';

const REFS = Array.from({ length: 200 }, (_, i) => `box1/agent-${i}`);

/** Distances from the centre of every "x y" pair that a path names as a point. */
const radii = (d) =>
  [...d.matchAll(/(?:[ML]|A[\d.]+ [\d.]+ 0 [01] 1 )(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) =>
    Math.hypot(Number(x), Number(y)),
  );

test('the same ref gives the same pattern, another ref another one', () => {
  assert.deepEqual(buildPattern('box1/alpha'), buildPattern('box1/alpha'));
  assert.notDeepEqual(buildPattern('box1/alpha'), buildPattern('box1/beta'));
  assert.equal(hashSeed('box1/alpha'), hashSeed('box1/alpha'));
});

test('the random stream repeats and stays below one', () => {
  const [a, b] = [rng(7), rng(7)];
  for (let i = 0; i < 100; i++) {
    const value = a();
    assert.equal(value, b());
    assert.ok(value >= 0 && value < 1);
  }
});

test('dashes never overlap and none is shorter than asked', () => {
  for (const [count, gapFrac, minLen] of [
    [6, 0.24, 6],
    [9, 0.24, 6],
    [13, 0.35, 4],
  ]) {
    for (const ref of REFS) {
      const made = segments(rng(hashSeed(ref)), { count, gapFrac, minLen });
      assert.equal(made.length, count);
      made.forEach((segment, i) => {
        assert.ok(segment.a1 - segment.a0 >= minLen - 1e-9);
        const next = i + 1 < count ? made[i + 1].a0 : made[0].a0 + 360;
        assert.ok(next - segment.a1 >= 3 - 1e-9, `gap after dash ${i} of ${ref}`);
      });
    }
  }
});

test('ticks are spread around with the long ones marked', () => {
  const { marks, d } = ticks(rng(1), { r0: R.tick, count: 40, every: 5 });
  assert.equal(marks.length, 40);
  assert.equal(marks.filter((mark) => mark.major).length, 8);
  assert.equal(d.match(/M/g).length, 40);
});

test('arcs, hexagon edges and brackets are drawn as asked', () => {
  assert.equal(arcPath(1, 0, 90), 'M1 0A1 1 0 0 1 0 1');
  assert.match(arcPath(1, 0, 270), /^M1 0A1 1 0 1 1 /);
  assert.equal(hexEdges(1, 0, [0, 3]).match(/M/g).length, 2);
  assert.match(bracketPath(2, 0, 30, 0.14), /^M[^A]+L[^A]+A2 2 0 0 1 [^L]+L[^L]+$/);
});

test('everything lies in the band around the node', () => {
  for (const ref of REFS) {
    const { a, b, c } = buildPattern(ref);
    const paths = [a.ring, a.head, a.ticks, b.hex, b.brackets, c.ring];
    const all = [...paths.flatMap(radii), ...b.dots.map(([x, y]) => Math.hypot(x, y))];
    assert.equal(b.dots.length, 2);
    for (const r of all) assert.ok(r >= 1.53 && r <= R.box, `${r} of ${ref}`);
  }
});

test('the pop starts small, ends at one and does not jump', () => {
  assert.equal(popScale(-1), 1 - POP.A);
  assert.equal(popScale(0), 1 - POP.A);
  assert.equal(popScale(POP.total), 1);
  assert.equal(popScale(5), 1);
  for (let t = 0; t < POP.total + 0.05; t += 0.001) {
    assert.ok(Math.abs(popScale(t + 0.001) - popScale(t)) < 0.02, `at ${t}`);
  }
});
