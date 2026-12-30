import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { TOKENS } from '../../src/orberad_look_new/static/palette.js';

const read = (name) =>
  readFileSync(
    new URL(`../../src/orberad_look_new/static/${name}`, import.meta.url),
    'utf8',
  ).replace(/\/\*[\s\S]*?\*\//g, '');

const FILES = ['look.css', 'graph.css', 'light.css', 'dark.css'];
const SCOPE = ":root[data-look='calm']";

// the classes of the base that a look may rest on
const CLASSES = new Set(
  [
    'graph-svg k-far k-big nd pj master gc disc core ring halo hollow kind badge name',
    'project-name circle-name count link seen sel picked dim sub tucked stale',
    'list sec sec-head sec-swatch sec-needs card-row card card-title card-meta dot',
    'chat-head chat-title chat-meta rail nav-item rail-count ribbon ribbon-slot',
  ]
    .join(' ')
    .split(' '),
);

/** Split a selector list at the commas that are not inside brackets. */
function split(list) {
  const parts = [''];
  let depth = 0;
  for (const char of list) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === ',' && !depth) parts.push('');
    else parts[parts.length - 1] += char;
  }
  return parts.map((part) => part.trim());
}

/** The selectors of every style rule; at-rules are looked into, keyframes are not rules. */
function selectors(css) {
  const plain = css.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '');
  return [...plain.matchAll(/([^{};]+)\{/g)]
    .map((found) => found[1].trim())
    .filter((head) => !head.startsWith('@'))
    .flatMap(split);
}

for (const file of FILES) {
  test(`${file} styles nothing unless the look is chosen`, () => {
    const found = selectors(read(file));
    assert.ok(found.length);
    for (const selector of found) assert.ok(selector.startsWith(SCOPE), selector);
  });

  test(`${file} rests only on classes the base keeps`, () => {
    for (const selector of selectors(read(file))) {
      for (const [, name] of selector.matchAll(/\.([a-zA-Z_][\w-]*)/g)) {
        assert.ok(CLASSES.has(name) || /^w-|^cyb/.test(name), `${name} in ${selector}`);
      }
    }
  });

  test(`${file} forces nothing`, () => {
    assert.doesNotMatch(read(file), /!\s*important/);
  });
}

for (const scheme of ['light', 'dark']) {
  test(`${scheme}.css holds the tokens of the palette`, () => {
    const css = read(`${scheme}.css`);
    const found = Object.fromEntries(
      [...css.matchAll(/([\w-]+)\s*:\s*([^;{}]+);/g)].map(([, name, value]) => [name, value]),
    );
    const wanted = Object.fromEntries(
      Object.entries(TOKENS[scheme]).map(([key, value]) => [
        `--lk-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`,
        String(value),
      ]),
    );
    assert.deepEqual(found, wanted);
  });
}
