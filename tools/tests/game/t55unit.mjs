// (test 55) A big animal with one foot under a low branch: the old code used "a wall" (Infinity) as the floor it stands
// on and lifted it straight up. Pulls footGround out of game.js and runs it on a tiny made-up world.
import fs from 'fs';
const file = process.argv[2] || new URL('../../../polis-world/game.js', import.meta.url).pathname;
const src = fs.readFileSync(file, 'utf8');
const grab = (name) => { const i = src.indexOf('function ' + name + '('); let d = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(i, j + 1); };
const LEAF = 9, SOIL = 1;
const blocks = new Map(); const key = (x, y, z) => x + ',' + y + ',' + z;
for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) for (let y = 0; y < 30; y++) blocks.set(key(x, y, z), SOIL);   // ground: top at 30
blocks.set(key(1, 31, 1), LEAF);   // a low branch, one block above the ground, beside the rhino
const world = { get: (x, y, z) => blocks.get(key(x, y, z)) || 0,
  groundY(x, z, cap = 200) { for (let y = Math.min(cap, 200); y >= 0; y--) if (blocks.get(key(x, y, z))) return y + 1; return 0; } };
const IS_SOLID = [0, 1, 0, 0, 0, 0, 0, 0, 0, 1];
const notGround = (b) => b === LEAF, ARBOREAL = new Set();
const code = ['footGround', 'floorUnder'].filter((n) => src.includes('function ' + n + '(')).map(grab).join('\n');
const fg = new Function('world', 'IS_SOLID', 'notGround', 'ARBOREAL', code + '; return footGround;')(world, IS_SOLID, notGround, ARBOREAL);
// The floor update from updateMobs, as each version calls it.
const call = src.includes(', m.kind, true);') ? (m) => fg(m.x, m.z, 0.9, Math.floor(m.y + 1.05), m.kind, true) : (m) => fg(m.x, m.z, 0.9, Math.floor(m.y + 1.05));
const m = { x: 0.5, z: 0.5, y: 30, kind: 'rhino' }; let top = 30;
for (let s = 0; s < 300; s++) { const floor = call(m); m.y = m.y < floor ? Math.min(floor, m.y + (1 / 30) * 6) : Math.max(floor, m.y - (1 / 30) * 10); top = Math.max(top, m.y); }
console.log(`highest the rhino went: ${(top - 30).toFixed(2)} m above the ground; now ${(m.y - 30).toFixed(2)}`);
