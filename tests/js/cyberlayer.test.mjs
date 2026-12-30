import assert from 'node:assert/strict';
import test from 'node:test';

import { createCyberLayer } from '../../src/orberad_look_new/static/cyberlayer.js';
import { Element, fakeBrowser, fakeSdk } from './fake.mjs';

const model = () => ({
  nodes: new Map([['box1/a', { x: 10, y: 20, rad: 17 }]]),
  projects: new Map([['p1', { master: 'box1/lead', x: -5, y: 0, rad: 24 }]]),
});

function graph({ selection = ['box1/a'], cyber = true, reduced = false, look = 'calm' } = {}) {
  const browser = fakeBrowser();
  const sdk = fakeSdk({ ui: { look, selection }, settings: { cyber } });
  const layer = createCyberLayer(sdk);
  const ctx = { g: new Element('g'), model: model(), reduced, camera: { k: 2 }, paints: 0 };
  ctx.paint = () => {
    ctx.paints += 1;
  };
  layer.mount(ctx);
  layer.frame(ctx);
  return { browser, sdk, layer, ctx, borders: () => ctx.g.all('cyb') };
}

const scaleOf = (ctx) => Number(/scale\((.*)\)/.exec(ctx.g.all('cyb-pop')[0].attrs.transform)[1]);

test('one border stands around the selected node, in its radius once settled', () => {
  const { browser, ctx, borders } = graph({ selection: ['box1/a', 'box1/lead'] });
  assert.equal(borders().length, 1);
  assert.equal(borders()[0].attrs.transform, 'translate(10 20)');
  assert.equal(borders()[0].attrs['aria-hidden'], 'true');
  for (const name of ['cyb-a', 'cyb-b', 'cyb-c', 'cyb-ring', 'cyb-head', 'cyb-in']) {
    assert.equal(ctx.g.all(name).length, 1, name);
  }
  assert.equal(ctx.g.all('cyb-dot').length, 2);
  assert.ok(scaleOf(ctx) < 17);
  for (let i = 0; i < 60; i++) browser.run(16);
  assert.equal(scaleOf(ctx), 17);
  assert.equal(browser.frames.size, 0);
});

test('a master agent gets it around its rhombus, and another selection a new one', () => {
  const { sdk, layer, ctx, borders } = graph();
  const first = borders()[0];
  layer.frame(ctx);
  assert.equal(borders()[0], first);
  sdk.update({ selection: ['box1/lead'] });
  assert.ok(ctx.paints > 0);
  layer.frame(ctx);
  assert.equal(borders().length, 1);
  assert.notEqual(borders()[0], first);
  assert.equal(borders()[0].attrs.transform, 'translate(-5 0)');
});

test('nothing without a selection, the choice, the look or a place in the graph', () => {
  for (const options of [
    { selection: [] },
    { selection: ['box1/gone'] },
    { cyber: false },
    { look: 'base' },
  ]) {
    assert.equal(graph(options).borders().length, 0, JSON.stringify(options));
  }
});

test('turning the choice off removes it and stops the pop', () => {
  const { browser, sdk, layer, ctx, borders } = graph();
  assert.equal(browser.frames.size, 1);
  sdk.device.set('look-new', { cyber: false });
  assert.ok(ctx.paints > 0);
  layer.frame(ctx);
  assert.equal(borders().length, 0);
  assert.equal(browser.frames.size, 0);
});

test('with reduced motion it appears at its size and asks for no frames', () => {
  const { browser, ctx } = graph({ reduced: true });
  assert.equal(scaleOf(ctx), 17);
  assert.equal(browser.frames.size, 0);
});

test('the end of the graph ends every listener, frame and element', () => {
  const { browser, sdk, layer, ctx, borders } = graph();
  layer.destroy(ctx);
  assert.equal(sdk.listeners.size, 0);
  assert.equal(browser.frames.size, 0);
  assert.equal(borders().length, 0);
  layer.frame(ctx);
  assert.equal(borders().length, 0);
});

test('a pan or zoom step reads no setting and a still border is written once', () => {
  const { browser, sdk, layer, ctx, borders } = graph({ reduced: true });
  const reads = sdk.device.reads;
  const border = borders()[0];
  const writes = border.writes;
  for (let i = 0; i < 20; i++) layer.frame(ctx);
  assert.equal(sdk.device.reads, reads, 'the setting is kept, not read at every frame');
  assert.equal(border.writes, writes, 'unchanged attributes are not written again');
  ctx.camera.k = 1;
  layer.frame(ctx);
  assert.equal(border.writes, writes + 1, 'only the line width follows the zoom');
  assert.equal(browser.frames.size, 0);
});

test('the choice made later on the device is heard', () => {
  const { sdk, layer, ctx, borders } = graph({ cyber: false });
  assert.equal(borders().length, 0);
  sdk.device.set('look-new', { cyber: true });
  layer.frame(ctx);
  assert.equal(borders().length, 1);
});

test('a graph mounted later reads the choice made while none was shown', () => {
  const first = graph({ cyber: false });
  first.layer.destroy(first.ctx);
  first.sdk.device.set('look-new', { cyber: true });
  const ctx = { g: new Element('g'), model: model(), reduced: true, camera: { k: 1 } };
  ctx.paint = () => {};
  first.layer.mount(ctx);
  first.layer.frame(ctx);
  assert.equal(ctx.g.all('cyb').length, 1);
});
