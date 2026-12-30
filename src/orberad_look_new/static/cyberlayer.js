// The graph layer that draws the turning border around the one selected agent.

import { buildPattern, popScale, POP, R } from './cyber.js';

const NS = 'http://www.w3.org/2000/svg';
const OWNER = 'look-new';
const LINE = 1.25; // screen pixels

function make(tag, attrs, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
  el.append(...children);
  return el;
}

/** Set an attribute only when its value changes, so that a still border costs no style work. */
function put(el, name, value) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

/** The elements of one agent's border, in the unit radius of its node. */
function build(ref) {
  const { a, b, c } = buildPattern(ref);
  const path = (name, d) => make('path', { class: name, d });
  // an unpainted circle gives the three layers the same bounds
  const box = () => make('circle', { class: 'cyb-box', r: R.box });
  const layer = (name, ...parts) => make('g', { class: name }, box(), ...parts);
  const dots = b.dots.map(([cx, cy]) => make('circle', { class: 'cyb-dot', cx, cy, r: 0.045 }));
  const pop = make(
    'g',
    { class: 'cyb-pop' },
    make('circle', { class: 'cyb-wash', r: 1.82 }),
    layer('cyb-c', path('cyb-in', c.ring)),
    layer('cyb-b', path('cyb-hex', b.hex), path('cyb-br', b.brackets), ...dots),
    layer('cyb-a', path('cyb-ring', a.ring), path('cyb-tk', a.ticks), path('cyb-head', a.head)),
  );
  return { el: make('g', { class: 'cyb', 'aria-hidden': 'true' }, pop), pop };
}

/** The node of an agent, or the project it is the master of. */
function thingOf(model, ref) {
  if (!ref) return null;
  const node = model.nodes.get(ref);
  if (node) return node;
  return [...model.projects.values()].find((project) => project.master === ref) ?? null;
}

/** @param {any} sdk an item of core.graph_layers, for one graph at a time or several */
export function createCyberLayer(sdk) {
  const graphs = new Map(); // the layer's <g> -> what that graph holds

  // read at mount, then kept by the subscription: frame() runs at every step of a pan or zoom
  let settings = null;
  let chosen = false;
  const active = () => chosen && sdk.state.get().ui.look === 'calm';

  function clear(graph) {
    cancelAnimationFrame(graph.raf);
    graph.raf = 0;
    graph.shown?.el.remove();
    graph.shown = null;
  }

  function scale(shown) {
    const t = shown.since === null ? POP.total : (performance.now() - shown.since) / 1000;
    put(shown.pop, 'transform', `scale(${(shown.rad * popScale(t)).toFixed(4)})`);
    if (t >= POP.total) shown.since = null;
  }

  function settle(graph) {
    graph.raf = 0;
    if (!graph.shown) return;
    scale(graph.shown);
    if (graph.shown.since !== null) graph.raf = requestAnimationFrame(() => settle(graph));
  }

  function mount(ctx) {
    settings = sdk.services.get('core.device_settings', '>=1,<2');
    chosen = settings?.get(OWNER).cyber === true; // it may have changed while no graph was there
    const paint = () => ctx.paint();
    const changed = (values) => {
      chosen = values?.cyber === true;
      paint();
    };
    graphs.set(ctx.g, {
      shown: null,
      raf: 0,
      // neither changes the graph's model, so neither brings a frame by itself
      stops: [
        settings?.subscribe(OWNER, changed),
        sdk.state.subscribe((state) => state.ui.selection, paint),
      ],
    });
  }

  function frame(ctx) {
    const graph = graphs.get(ctx.g);
    if (!graph) return;
    const ref = active() ? sdk.state.get().ui.selection[0] : null;
    const thing = thingOf(ctx.model, ref);
    if (!thing) return clear(graph);
    if (graph.shown?.ref !== ref) {
      clear(graph);
      const since = ctx.reduced ? null : performance.now();
      graph.shown = { ...build(ref), ref, since, rad: thing.rad };
      ctx.g.append(graph.shown.el);
    }
    const { shown } = graph;
    shown.rad = thing.rad;
    if (ctx.reduced) shown.since = null;
    put(shown.el, 'transform', `translate(${thing.x} ${thing.y})`);
    scale(shown);
    // the lines keep one width on screen; a non-scaling stroke would cost more at every zoom step
    put(shown.el, 'stroke-width', (LINE / (shown.rad * ctx.camera.k)).toFixed(4));
    if (shown.since !== null && !graph.raf) graph.raf = requestAnimationFrame(() => settle(graph));
  }

  function destroy(ctx) {
    const graph = graphs.get(ctx.g);
    if (!graph) return;
    clear(graph);
    for (const stop of graph.stops) stop?.();
    graphs.delete(ctx.g);
  }

  return { id: 'look-new.cyber', z: 45, mount, frame, destroy };
}
