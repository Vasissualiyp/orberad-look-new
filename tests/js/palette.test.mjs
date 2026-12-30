import assert from 'node:assert/strict';
import test from 'node:test';

import { TOKENS, contrast, tame } from '../../src/orberad_look_new/static/palette.js';

const SCHEMES = ['light', 'dark'];

// the base's --text and state colours, from its css/themes/light.css and dark.css
const BASE = {
  light: {
    text: '#1b1f24',
    states: {
      working: '#2563d9',
      needs_permission: '#a14a08',
      waiting_input: '#7c3aed',
      done: '#17793f',
      idle: '#5b6470',
      error: '#c62828',
      limited: '#8a5b00',
      background: '#0e7490',
      dead: '#646c77',
    },
  },
  dark: {
    text: '#e6e9ee',
    states: {
      working: '#6ea2ff',
      needs_permission: '#f0a64a',
      waiting_input: '#b394ff',
      done: '#4cc38a',
      idle: '#9aa4b1',
      error: '#ff6b6b',
      limited: '#e3b341',
      background: '#4fc1cb',
      dead: '#8a93a1',
    },
  },
};

const LEVELS = [0, 95, 135, 175, 215, 255];
const hex = (rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
// the colour cube of 256-colour terminals without its six greys
const CUBE = LEVELS.flatMap((r) => LEVELS.flatMap((g) => LEVELS.map((b) => [r, g, b])))
  .filter(([r, g, b]) => r !== g || g !== b)
  .map(hex);

test('contrast is the WCAG ratio', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.equal(contrast('#fff', '#000'), 21);
  assert.equal(contrast('#336699', '#336699'), 1);
});

for (const scheme of SCHEMES) {
  const { canvas, node, ring, label } = TOKENS[scheme];

  test(`text reads on canvas and node, ${scheme}`, () => {
    for (const ink of [label, BASE[scheme].text]) {
      for (const ground of [canvas, node]) {
        assert.ok(contrast(ink, ground) >= 4.5, `${ink} on ${ground}`);
      }
    }
  });

  test(`rings show on the node, ${scheme}`, () => {
    for (const [name, colour] of Object.entries({ ring, ...BASE[scheme].states })) {
      assert.ok(contrast(colour, node) >= 3, `${name} on ${node}`);
    }
  });

  test(`tamed identity colours read on the node, ${scheme}`, () => {
    assert.equal(CUBE.length, 210);
    const least = scheme === 'light' ? 4.5 : 7;
    for (const colour of CUBE) {
      const tamed = tame(colour, scheme);
      assert.ok(contrast(tamed, node) >= least, `${colour} became ${tamed}`);
    }
  });
}

test('taming keeps the hue apart', () => {
  const channels = (colour) => [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));
  for (const scheme of SCHEMES) {
    const [r, g, b] = channels(tame('#ff0000', scheme));
    assert.ok(r > g && r > b);
    const blue = channels(tame('#0000ff', scheme));
    assert.ok(blue[2] > blue[0] && blue[2] > blue[1]);
  }
});

test('greys and what is no hex colour stay as they are', () => {
  for (const value of ['#000000', '#ffffff', '#808080', '#5b6470', 'red', '#12345', '']) {
    assert.equal(tame(value, 'light'), value);
    assert.equal(tame(value, 'dark'), value);
  }
});
