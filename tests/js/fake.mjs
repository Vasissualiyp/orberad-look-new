// A small stand-in for the SDK and the few browser things the look's modules touch.

export class Element {
  constructor(tag) {
    this.tag = tag;
    this.attrs = {};
    this.children = [];
    this.parent = null;
  }

  setAttribute(name, value) {
    this.attrs[name] = String(value);
    this.writes = (this.writes ?? 0) + 1;
  }

  getAttribute(name) {
    return name in this.attrs ? this.attrs[name] : null;
  }

  append(...children) {
    for (const child of children) child.parent = this;
    this.children.push(...children);
  }

  remove() {
    this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = null;
  }

  /** Every element below this one, and itself, with the class `name`. */
  all(name) {
    const own = this.attrs.class === name ? [this] : [];
    return own.concat(this.children.flatMap((child) => child.all(name)));
  }
}

/** Put a document, a clock and animation frames in place; `run(ms)` moves them on. */
export function fakeBrowser() {
  const frames = new Map();
  let now = 1000;
  let next = 0;
  globalThis.document = { createElementNS: (_ns, tag) => new Element(tag) };
  globalThis.performance.now = () => now;
  globalThis.requestAnimationFrame = (fn) => {
    frames.set(++next, fn);
    return next;
  };
  globalThis.cancelAnimationFrame = (id) => frames.delete(id);
  return {
    frames,
    run(ms) {
      now += ms;
      const due = [...frames.values()];
      frames.clear();
      for (const fn of due) fn(now);
    },
  };
}

/** `ui`: the store's ui; `settings`: the device's settings of the look. */
export function fakeSdk({ ui = { look: 'calm', selection: [] }, settings = {} } = {}) {
  const contributed = [];
  const onState = new Set();
  const onDevice = new Set();
  const state = { ui };
  const kept = { ...settings };
  const listen = (set, fn) => {
    set.add(fn);
    return () => set.delete(fn);
  };
  const device = {
    reads: 0,
    get() {
      device.reads += 1;
      return { ...kept };
    },
    // as the base's: every listener hears the whole object after a change
    set(_owner, values) {
      Object.assign(kept, values);
      for (const fn of [...onDevice]) fn({ ...kept });
    },
    subscribe: (_owner, fn) => listen(onDevice, fn),
  };
  return {
    contributed,
    listeners: {
      get size() {
        return onState.size + onDevice.size;
      },
    },
    kept,
    device,
    points: { contribute: (name, item) => contributed.push([name, item]) },
    services: { get: (name) => (name === 'core.device_settings' ? device : null) },
    state: { get: () => state, subscribe: (_selector, fn) => listen(onState, fn) },
    /** Change the ui and tell whoever listens. */
    update(patch) {
      Object.assign(state.ui, patch);
      for (const fn of [...onState]) fn();
    },
  };
}
