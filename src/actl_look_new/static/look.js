// The calm look as the browser knows it: its drawn graph sizes and the optional turning border.

import { createCyberLayer } from './cyberlayer.js';

export const LOOK = 'calm';
const OWNER = 'look-new';

/**
 * Drawn sizes of the graph; the layout keeps the base's radii. Names hide below the base's zoom:
 * nearer a phone's fitted view the base does not keep them off the names of the circles.
 */
export const GRAPH = {
  nodeR: 16.5,
  subR: 7,
  rhombR: 24,
  namePx: 11,
  nameMax: 18,
  namesFrom: 0.5,
  initialsFrom: 1.0,
  fitMaxK: 2.0,
};

const settingsOf = (sdk) => sdk.services.get('core.device_settings', '>=1,<2');

/** @param {any} sdk */
export function register(sdk) {
  sdk.points.contribute('core.themes', {
    id: LOOK,
    label: 'Calm',
    css: 'look.css',
    kind: 'look',
    graph: GRAPH,
  });
  if (sdk.state.get().ui.look === undefined) {
    console.warn('look-new: this agentctl-core has no looks (ui.look); nothing changed');
    return;
  }
  const on = () => settingsOf(sdk)?.get(OWNER).cyber === true;
  sdk.points.contribute('core.graph_layers', createCyberLayer(sdk));
  sdk.points.contribute('core.graph_controls', {
    id: 'look-new.cyber',
    label: 'Turning selection border',
    icon: { url: new URL('cyber.svg', import.meta.url).href },
    order: 90,
    pressed: on,
    hidden: () => sdk.state.get().ui.look !== LOOK,
    run: () => settingsOf(sdk)?.set(OWNER, { cyber: !on() }),
  });
}
