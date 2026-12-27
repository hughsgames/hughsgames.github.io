// Makes chunks of the Polis World 2 maps in the background (geo.js), so walking never waits for the land,
// and draws pictures of the maps for the map screens.
import { MAPS, genChunk, mapPixels, farGrid, sectionize, setKeep } from './geo.js';

self.onmessage = (e) => {
  const m = e.data;
  if (m.kind === 'keep') { setKeep(m.cells, m.cells3, m.cells4, m.cells5); return; }
  if (m.kind === 'map') { const px = mapPixels(MAPS[m.map], m.n, m.view); self.postMessage({ kind: 'map', key: m.key, n: m.n, h: px.length / 4 / m.n, px }, [px.buffer]); return; }
  if (m.kind === 'far') { const g = farGrid(MAPS[m.map], m.x0, m.z0, m.step, m.n); self.postMessage({ kind: 'far', id: m.id, x0: m.x0, z0: m.z0, step: m.step, n: m.n, ...g }, [g.h.buffer, g.col.buffer]); return; }
  const c = sectionize(genChunk(MAPS[m.map], m.cx, m.cz)), buffers = c.buffers;
  delete c.buffers;
  self.postMessage({ map: m.map, ...c }, [...buffers, c.tops.buffer, c.bio.buffer]);
};
