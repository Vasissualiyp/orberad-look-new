import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { GRAPH, register } from '../../src/orberad_look_new/static/look.js';
import { fakeSdk } from './fake.mjs';

const items = (sdk, point) => sdk.contributed.filter(([name]) => name === point).map(([, x]) => x);

test('the look, its border layer and its switch are contributed', () => {
  const sdk = fakeSdk();
  register(sdk);
  const [theme] = items(sdk, 'core.themes');
  assert.deepEqual(theme, {
    id: 'calm',
    label: 'Calm',
    css: 'look.css',
    kind: 'look',
    graph: GRAPH,
  });
  assert.deepEqual(
    items(sdk, 'core.graph_layers').map((layer) => [layer.id, layer.z]),
    [['look-new.cyber', 45]],
  );
  const [control] = items(sdk, 'core.graph_controls');
  assert.ok(existsSync(new URL(control.icon.url)), 'the control has a picture of its own');
});

test('the sizes are within what the base accepts', () => {
  const radii = [GRAPH.nodeR, GRAPH.subR, GRAPH.rhombR];
  assert.ok(radii.every((r) => r >= 4 && r <= 40));
  assert.ok(GRAPH.namePx >= 9 && GRAPH.namePx <= 18);
  assert.ok([GRAPH.namesFrom, GRAPH.initialsFrom, GRAPH.fitMaxK].every((k) => k >= 0.1 && k <= 4));
});

test('the switch keeps the choice on the device and hides in another design', () => {
  const sdk = fakeSdk();
  register(sdk);
  const [control] = items(sdk, 'core.graph_controls');
  assert.equal(control.pressed(), false);
  assert.equal(control.hidden(), false);
  control.run();
  assert.equal(control.pressed(), true);
  assert.deepEqual(sdk.kept, { cyber: true });
  control.run();
  assert.equal(control.pressed(), false);
  sdk.update({ look: 'base' });
  assert.equal(control.hidden(), true);
});

test('a base without looks gets one warning and nothing that would fail', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const sdk = fakeSdk({ ui: { selection: [] } });
  register(sdk);
  assert.equal(warn.mock.callCount(), 1);
  assert.deepEqual(
    sdk.contributed.map(([name]) => name),
    ['core.themes'],
  );
});

test('no module reaches for the SDK by itself', () => {
  for (const name of ['look.js', 'cyberlayer.js', 'cyber.js', 'palette.js']) {
    const file = new URL(`../../src/orberad_look_new/static/${name}`, import.meta.url);
    assert.doesNotMatch(readFileSync(file, 'utf8'), /@orberad\/sdk|innerHTML|\.style\b/);
  }
});
