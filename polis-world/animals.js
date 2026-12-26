// Polis World (computer version): wild animals of the ancient world, and how each one reacts when you bother it.
// Some fight back (a tiger, a boar, an elephant), some run (a deer, a horse), a parrot flies off, and a turtle heads
// for the sea. Their bodies are built from boxes, all merged into one mesh, with legs (or wings) that move.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { mergeBoxes } from './scenery.js';

// temper: 'fight' bites back when hit · 'flee' runs · 'fly' takes off · 'sea' heads for the water.
// bite: how many hearts a bite costs (out of 10); fast: speed when angry or frightened.
export const WILD = {
  tiger: { hp: 16, speed: 1.6, fast: 4.1, temper: 'fight', bite: 2, drops: [['tigerLeather', 1, 2]], name: 'tiger', size: [0.62, 0.62, 1.5],
    fact: 'Tigers live in the forests of India, China and Southeast Asia. They are the biggest cats in the world, and each tiger\'s stripes are different, like fingerprints.' },
  jaguar: { hp: 14, speed: 1.6, fast: 4.0, temper: 'fight', bite: 2, drops: [['leather', 1, 2]], name: 'jaguar', size: [0.55, 0.55, 1.3],
    fact: 'The people of Teotihuacan and the Maya admired the jaguar for its strength. Warriors dressed in jaguar skins.' },
  boar: { hp: 10, speed: 1.5, fast: 3.8, temper: 'fight', bite: 1, drops: [['rawPork', 1, 3], ['leather', 0, 1]], name: 'wild boar', size: [0.6, 0.6, 1.1],
    fact: 'Wild boars are the wild ancestors of farm pigs. In Greek myths, the hero Heracles caught the fierce Erymanthian Boar.' },
  elephant: { hp: 30, speed: 1.0, fast: 3.4, temper: 'fight', bite: 3, push: 9, drops: [['leather', 1, 3]], name: 'elephant', size: [1.4, 1.5, 2.3],
    fact: 'Asian elephants were trained to carry loads and even fight in battles. Hannibal of Carthage took elephants over the Alps!' },
  crocodile: { hp: 16, speed: 0.8, fast: 3.6, temper: 'fight', bite: 2, drops: [['crocodileLeather', 1, 2]], name: 'crocodile', size: [0.6, 0.35, 2.3], swims: true,
    fact: 'Nile crocodiles were sacred to the Egyptian god Sobek. Some temples kept tame crocodiles wearing golden earrings!' },
  deer: { hp: 8, speed: 1.6, fast: 5.2, temper: 'flee', drops: [['venison', 1, 2], ['leather', 0, 1]], name: 'deer', size: [0.55, 0.75, 1.15],
    fact: 'Deer were hunted all over the ancient world. Artemis, the Greek goddess of hunting, is often shown with a deer.' },
  horse: { hp: 12, speed: 1.5, fast: 5.6, temper: 'flee', drops: [['leather', 1, 2]], name: 'wild horse', size: [0.6, 0.85, 1.5],
    fact: 'Horses pulled chariots in Egypt, Persia and Rome. The Persian royal road had stations with fresh horses for messengers.' },
  panda: { hp: 14, speed: 0.9, fast: 2.6, temper: 'flee', drops: [], name: 'giant panda', size: [0.8, 0.8, 1.2],
    fact: 'Giant pandas live in the bamboo forests of Sichuan, the land of Shu. They eat bamboo for up to 14 hours a day.' },
  llama: { hp: 10, speed: 1.3, fast: 4.4, temper: 'flee', drops: [['wool', 1, 3]], name: 'llama', size: [0.5, 0.75, 1.0],
    fact: 'Llamas come from the Andes mountains of South America, where the Inca later used them to carry loads.' },
  parrot: { hp: 3, speed: 1.1, fast: 6.5, temper: 'fly', drops: [['redFeather', 1, 1], ['blueFeather', 0, 1], ['greenFeather', 0, 1]], name: 'parrot', size: [0.25, 0.3, 0.35],
    fact: 'Bright macaw feathers were traded hundreds of kilometres across ancient Mexico. Rich Romans kept parrots that could talk!' },
  turtle: { hp: 8, speed: 0.6, fast: 1.5, temper: 'sea', drops: [['rawTurtle', 1, 1]], name: 'sea turtle', size: [0.75, 0.35, 0.95], swims: true,
    fact: 'Sea turtles come ashore to lay their eggs on sandy beaches, then head back to the sea. Some live for more than 50 years.' },
  // Added later: the rest of the ancient world's wildlife, each kind where it really lived.
  lion: { hp: 18, speed: 1.5, fast: 4.2, temper: 'fight', bite: 2, drops: [['leather', 1, 2]], name: 'lion', size: [0.66, 0.7, 1.6],
    fact: 'Lions once lived all round the Mediterranean and across the Middle East, not just in Africa. Assyrian kings hunted them, and the Greeks told of the lion of Nemea that Heracles fought.' },
  wolf: { hp: 10, speed: 1.8, fast: 5.4, temper: 'fight', bite: 1, drops: [['leather', 1, 2]], name: 'wolf', size: [0.5, 0.55, 1.2],
    fact: 'Rome\'s founding story says a she-wolf fed the twins Romulus and Remus. Wolves hunt in family packs, and every farmer in the ancient world worried about them.' },
  bear: { hp: 22, speed: 1.2, fast: 3.9, temper: 'fight', bite: 2, drops: [['leather', 1, 3]], name: 'brown bear', size: [0.85, 0.9, 1.3],
    fact: 'Brown bears lived in the forests and mountains of Europe and Anatolia. The Romans sometimes brought them to the arena, and the Greeks linked them to Artemis.' },
  aurochs: { hp: 24, speed: 1.2, fast: 4.0, temper: 'fight', bite: 2, push: 7, drops: [['rawBeef', 2, 3], ['leather', 1, 2]], name: 'aurochs', size: [0.9, 1.1, 1.8],
    fact: 'The aurochs was the huge wild ox that all farm cattle came from. It stood as tall as a person at the shoulder. The last one died in Poland in 1627.' },
  ibex: { hp: 9, speed: 1.6, fast: 5.0, temper: 'flee', drops: [['goatMeat', 1, 2], ['leather', 0, 1]], name: 'ibex', size: [0.5, 0.75, 1.0],
    fact: 'Ibex are wild mountain goats with long curved horns. They walk on cliffs so steep nothing can follow them, which is why hunters admired them so much.' },
  gazelle: { hp: 7, speed: 1.8, fast: 6.0, temper: 'flee', drops: [['rawBeef', 1, 2], ['leather', 0, 1]], name: 'gazelle', size: [0.45, 0.7, 1.0],
    fact: 'Gazelles live where there is very little water, in the deserts of Egypt and Arabia. Egyptian tomb paintings show them being hunted, and some were kept almost like pets.' },
  ostrich: { hp: 12, speed: 1.6, fast: 6.2, temper: 'flee', drops: [['whiteFeather', 2, 3]], name: 'ostrich', size: [0.6, 1.5, 0.8],
    fact: 'The ostrich is the biggest bird in the world and cannot fly, but it can run faster than a horse. Egyptians used its feathers as a symbol of truth, and its eggs as cups.' },
  hippo: { hp: 30, speed: 0.9, fast: 3.6, temper: 'fight', bite: 3, push: 8, drops: [['leather', 1, 3]], name: 'hippopotamus', size: [1.1, 0.95, 2.2], swims: true,
    fact: 'Hippos filled the Nile in ancient times. Egyptians feared them, because a hippo could smash a reed boat, and the goddess Taweret, who protected mothers and babies, had a hippo\'s body.' },
  monkey: { hp: 6, speed: 1.6, fast: 5.0, temper: 'flee', drops: [], name: 'macaque', size: [0.35, 0.5, 0.5],
    fact: 'Macaques live all through the forests of India and Southeast Asia, and around temples like Angkor. Egyptians kept baboons, and the god Thoth was sometimes shown as one.' },
  peacock: { hp: 5, speed: 1.2, fast: 4.4, temper: 'flee', drops: [['blueFeather', 1, 2], ['greenFeather', 1, 2]], name: 'peacock', size: [0.4, 0.7, 0.6],
    fact: 'Peacocks come from India. Traders carried them west along the trade routes, and in Greece and Rome they were so rare and so expensive that keeping one showed how rich you were.' },
  yak: { hp: 20, speed: 1.0, fast: 3.4, temper: 'flee', drops: [['rawBeef', 1, 3], ['wool', 1, 3]], name: 'yak', size: [0.85, 1.0, 1.6],
    fact: 'Yaks carry loads high in the mountains of Tibet and western China, where the air is too thin for most animals. Their long shaggy hair keeps out the cold, and they give milk, wool and butter.' },
  fox: { hp: 5, speed: 1.7, fast: 5.2, temper: 'flee', drops: [['leather', 0, 1]], name: 'fox', size: [0.3, 0.38, 0.8],
    fact: 'Foxes live nearly everywhere, from Egypt to Britain. Aesop, who told fables in Greece, made the fox the clever trickster of his stories.' },
  pangolin: { hp: 6, speed: 0.8, fast: 2.2, temper: 'flee', drops: [['pangolinScute', 1, 2]], name: 'pangolin', size: [0.32, 0.28, 0.75],
    fact: 'A pangolin is covered in overlapping scales made of the same stuff as your fingernails. It eats ants and termites with a tongue longer than its body, and rolls into a ball when it is scared.' },
  // December 2026: the wild ancestors of the farm animals (sheep → mouflon, cattle → aurochs and pigs → wild boar are above).
  junglefowl: { hp: 4, speed: 1.6, fast: 4.8, temper: 'flee', drops: [['rawChicken', 1, 1], ['redFeather', 1, 2], ['greenFeather', 0, 1]], name: 'red junglefowl', size: [0.32, 0.42, 0.45],
    fact: 'Every chicken in the world comes from the red junglefowl, a shy wild bird of the forests of south-east Asia. People tamed it about 3,500 years ago — at first for cockfights and for telling the time (it crows at dawn), and only later for eggs.' },
  bezoar: { hp: 9, speed: 1.6, fast: 5.0, temper: 'flee', drops: [['goatMeat', 1, 2], ['leather', 0, 1]], name: 'wild goat', size: [0.5, 0.65, 0.95],
    fact: 'This is the bezoar ibex, the wild goat that all farm goats come from. Goats were tamed in the Zagros mountains of Persia about 10,000 years ago, among the very first farm animals.' },
  wildCamel: { hp: 16, speed: 1.3, fast: 4.4, temper: 'flee', drops: [['leather', 1, 3]], name: 'wild camel', size: [0.8, 1.15, 1.6],
    fact: 'Wild two-humped camels still live in the Gobi desert, and they can drink salty water no other animal can. Camels were tamed about 4,500 years ago, and they made the Silk Road and the desert trade routes possible.' },
  guanaco: { hp: 10, speed: 1.4, fast: 5.2, temper: 'flee', drops: [['wool', 1, 2], ['leather', 0, 1]], name: 'guanaco', size: [0.5, 0.8, 1.0],
    fact: 'The guanaco is the wild animal the llama was tamed from, high in the Andes, about 6,000 years ago. Guanacos can run at 55 km an hour and live where the air is too thin for most animals.' },
  // The one creature here that never lived: a griffon, guarding its nest on the highest peaks.
  // ---------- Polis World 2: more of the ancient world's wildlife ----------
  snowLeopard: { hp: 14, speed: 1.6, fast: 4.6, temper: 'fight', bite: 2, drops: [['leather', 1, 2]], name: 'snow leopard', size: [0.5, 0.6, 1.3],
    fact: 'Snow leopards live high in the Himalaya and the mountains of Central Asia. Their huge furry tails keep them warm and help them balance on cliffs.' },
  leopard: { hp: 14, speed: 1.6, fast: 4.6, temper: 'fight', bite: 2, drops: [['leather', 1, 2]], name: 'leopard', size: [0.52, 0.6, 1.3],
    fact: 'Leopards climb trees and carry their food up into the branches, out of reach of lions and hyenas. Ancient Egyptian priests wore leopard skins.' },
  cheetah: { hp: 10, speed: 1.6, fast: 7.5, temper: 'flee', drops: [['leather', 1, 1]], name: 'cheetah', size: [0.45, 0.7, 1.25],
    fact: 'The cheetah is the fastest animal on land. Egyptian pharaohs and Persian kings kept tame cheetahs and took them hunting.' },
  lynx: { hp: 10, speed: 1.5, fast: 4.6, temper: 'fight', bite: 1, drops: [['leather', 1, 1]], name: 'lynx', size: [0.45, 0.55, 0.95],
    fact: 'A lynx has tufts of black fur on its ears and big furry feet that work like snowshoes. The Greeks believed lynxes could see through walls.' },
  hyena: { hp: 12, speed: 1.5, fast: 4.4, temper: 'fight', bite: 1, drops: [['leather', 1, 1]], name: 'hyena', size: [0.5, 0.7, 1.2],
    fact: 'Striped hyenas lived in Egypt and the Middle East. They mostly eat what other animals leave behind, and their laugh-like call carries far at night.' },
  jackal: { hp: 6, speed: 1.7, fast: 5.2, temper: 'flee', drops: [['leather', 0, 1]], name: 'golden jackal', size: [0.35, 0.5, 0.85],
    fact: 'The Egyptian god Anubis, who watched over the dead, had the head of a jackal. Jackals were often seen prowling round desert tombs.' },
  waterBuffalo: { hp: 22, speed: 1.1, fast: 3.6, temper: 'fight', bite: 2, push: 7, drops: [['rawBeef', 2, 3], ['leather', 1, 2]], name: 'water buffalo', size: [0.9, 1.1, 1.8],
    fact: 'Water buffaloes love wallowing in mud. Farmers in India, China and Southeast Asia have used them to plough wet rice fields for thousands of years.' },
  rhino: { hp: 34, speed: 1.0, fast: 3.8, temper: 'fight', bite: 3, push: 9, drops: [['leather', 2, 3]], name: 'rhinoceros', size: [1.0, 1.2, 2.0],
    fact: 'Indian rhinos have one horn and thick folds of skin that look like armour plates. Seals from Mohenjo-daro, 4,500 years old, show rhinos.' },
  tapir: { hp: 14, speed: 1.1, fast: 3.4, temper: 'flee', drops: [['leather', 1, 2]], name: 'tapir', size: [0.6, 0.8, 1.5],
    fact: 'A tapir has a short bendy trunk for grabbing leaves. Baby tapirs are covered in stripes and spots like a watermelon.' },
  coati: { hp: 5, speed: 1.4, fast: 4.4, temper: 'flee', drops: [], name: 'coati', size: [0.3, 0.35, 0.7],
    fact: 'Coatis hold their long striped tails straight up as they walk through the jungle in groups, sniffing out insects and fruit.' },
  armadillo: { hp: 6, speed: 0.9, fast: 2.6, temper: 'flee', drops: [['armadilloScute', 1, 2]], name: 'armadillo', size: [0.32, 0.28, 0.6],
    fact: 'An armadillo is covered in bony bands of armour. The Maya called it a "turtle-rabbit". It digs burrows with its strong claws.' },
  mouflon: { hp: 9, speed: 1.6, fast: 5.0, temper: 'flee', drops: [['rawMutton', 1, 2], ['wool', 1, 2]], name: 'mouflon', size: [0.5, 0.7, 1.0],
    fact: 'The mouflon is a wild sheep with great curling horns. It still lives wild on the islands of Corsica, Sardinia and Cyprus.' },
  iguana: { hp: 5, speed: 0.9, fast: 3.0, temper: 'flee', drops: [], name: 'iguana', size: [0.3, 0.25, 1.1],
    fact: 'Green iguanas bask in the sun on the Maya ruins of Tulum. They are good swimmers and can drop from high branches without getting hurt.' },
  cobra: { hp: 4, speed: 0.8, fast: 2.6, temper: 'fight', bite: 2, drops: [], name: 'cobra', size: [0.25, 0.4, 1.0],
    fact: 'The Egyptian cobra was the symbol of the goddess Wadjet. Pharaohs wore a golden cobra, the uraeus, on the front of their crowns.' },
  scorpion: { hp: 3, speed: 0.9, fast: 2.4, temper: 'fight', bite: 1, drops: [], name: 'scorpion', size: [0.3, 0.15, 0.4],
    fact: 'The Egyptian goddess Serket had a scorpion on her head and was said to protect people from stings.' },
  gibbon: { hp: 6, speed: 1.4, fast: 5.6, temper: 'flee', drops: [], name: 'gibbon', size: [0.35, 0.6, 0.4],
    fact: 'Gibbons swing through the treetops on their very long arms and sing loud songs together every morning. Chinese painters loved them.' },
  redPanda: { hp: 6, speed: 1.1, fast: 3.6, temper: 'flee', drops: [], name: 'red panda', size: [0.35, 0.4, 0.7],
    fact: 'The red panda lives in the cool mountain forests of the Himalaya. It was called a panda first, long before the giant panda.' },
  flamingo: { hp: 4, speed: 1.0, fast: 6.0, temper: 'fly', drops: [['whiteFeather', 1, 2], ['redFeather', 0, 1]], name: 'flamingo', size: [0.35, 1.2, 0.5],
    fact: 'Flamingos are pink because of the tiny shrimps they eat. The Egyptians used the flamingo as a picture-sign for the colour red.' },
  ibis: { hp: 3, speed: 1.0, fast: 6.0, temper: 'fly', drops: [['whiteFeather', 1, 2]], name: 'sacred ibis', size: [0.3, 0.7, 0.5],
    fact: 'The ibis was the bird of Thoth, the Egyptian god of writing and wisdom. Millions of ibis mummies have been found in Egypt.' },
  crane: { hp: 4, speed: 1.1, fast: 6.0, temper: 'fly', drops: [['whiteFeather', 1, 3]], name: 'crane', size: [0.35, 1.2, 0.6],
    fact: 'In China the crane stood for a long life. Cranes dance with each other, bowing and leaping with their wings spread.' },
  pelican: { hp: 5, speed: 1.0, fast: 5.0, temper: 'fly', drops: [['whiteFeather', 1, 3]], name: 'pelican', size: [0.5, 0.8, 0.8],
    fact: 'A pelican scoops up fish in the big pouch under its beak. Pelicans have lived round the Nile and the Mediterranean since ancient times.' },
  toucan: { hp: 3, speed: 1.1, fast: 6.5, temper: 'fly', drops: [['yellowFeather', 1, 1], ['redFeather', 0, 1]], name: 'toucan', size: [0.25, 0.35, 0.45],
    fact: 'A toucan\'s huge colourful beak is light and hollow, and helps it reach fruit at the very ends of the branches.' },
  griffon: { hp: 40, speed: 1.9, fast: 6.4, temper: 'fight', bite: 4, push: 8, drops: [['yellowFeather', 2, 4], ['whiteFeather', 1, 2], ['leather', 1, 2]], name: 'griffon', size: [0.9, 1.25, 1.9],
    fact: 'A griffon has the head and wings of an eagle and the body of a lion. The Greeks said griffons lived in the far mountains and dug gold out of the ground, and guarded it fiercely. Nobody has ever found one — but people told stories about them for more than 3,000 years.' },
};

const box = (list, x0, y0, z0, x1, y1, z1, color) => {
  const m = new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).multiply(new THREE.Matrix4().makeScale(x1 - x0, y1 - y0, z1 - z0));
  list.push({ m, color });
};
const cbox = (list, x, y, z, w, h, d, color) => box(list, x - w / 2, y - h / 2, z - d / 2, x + w / 2, y + h / 2, z + d / 2, color);
const geoCache = new Map();

/// A leg (or flipper, or wing) that swings from a pivot.
function limb(w, h, d, color, x, y, z, hoof) {
  const list = [];
  box(list, -w / 2, -h, -d / 2, w / 2, 0, d / 2, color);
  if (hoof) box(list, -w / 2 - 0.005, -h, -d / 2 - 0.005, w / 2 + 0.005, -h + 0.08, d / 2 + 0.005, hoof);
  const key = 'limb' + [w, h, d, color, hoof].join();
  if (!geoCache.has(key)) geoCache.set(key, mergeBoxes(list));
  const p = new THREE.Group(); p.position.set(x, y, z);
  return { p, geo: geoCache.get(key) };
}

/// Builds the body (one merged mesh) and the moving parts of a wild animal. Bow is +z.
// Where each grazing or pecking animal's neck bends: [height, how far forward], in metres from its middle on the ground.
const HEAD = {
  horse: [1.3, 0.675], deer: [1.13, 0.475], llama: [1.3, 0.425], ibex: [1.13, 0.475], gazelle: [1.19, 0.475],
  sheep: [0.82, 0.45], cow: [0.98, 0.64], pig: [0.55, 0.45], goat: [0.75, 0.4], camel: [1.15, 0.5], chicken: [0.52, 0.06], duck: [0.45, 0.1],
};
// What each animal does with its time when nothing is bothering it.
//   graze: wanders slowly and puts its head down to eat grass · peck: pecks at the ground · fly: takes off now and
//   then and flies a loop · swim: keeps to the water and swims about (and comes ashore now and then) · wade: stands
//   in the shallows · rest: lies down through the hot middle of the day · root: snuffles the ground
export const HABIT = {
  horse: 'graze', deer: 'graze', llama: 'graze', ibex: 'graze', gazelle: 'graze', sheep: 'graze', cow: 'graze', goat: 'graze', camel: 'graze',
  aurochs: 'graze', yak: 'graze', waterBuffalo: 'graze', rhino: 'graze', tapir: 'graze', mouflon: 'graze', elephant: 'graze', panda: 'graze',
  chicken: 'peck', duck: 'peck', peacock: 'peck', ostrich: 'peck', coati: 'root', armadillo: 'root', pangolin: 'root', junglefowl: 'peck', bezoar: 'graze', wildCamel: 'graze', guanaco: 'graze', pig: 'root', boar: 'root',
  parrot: 'fly', toucan: 'fly', pelican: 'fly', flamingo: 'wade', ibis: 'wade', crane: 'wade',
  turtle: 'swim', crocodile: 'swim', hippo: 'swim',
  lion: 'rest', tiger: 'rest', jaguar: 'rest', leopard: 'rest', snowLeopard: 'rest', cheetah: 'rest', lynx: 'rest', bear: 'rest', wolf: 'rest', hyena: 'rest',
};
export function buildWild(kind) {
  const L = [], parts = [];
  let legH = 0.4;
  const legs4 = (w, l, h, thick, color, hoof, y = h) => { legH = h; for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(limb(thick, h, thick, color, sx * w, y, sz * l, hoof)); };
  // Eyes, each with a bright speck of light in it (it makes an animal look alive), and a pale rim round it.
  const eyes = (x, y, z, c = 0x111111) => { for (const s of [-1, 1]) { cbox(L, s * x, y, z, 0.07, 0.07, 0.02, c); cbox(L, s * x + s * 0.012, y + 0.014, z + 0.011, 0.022, 0.022, 0.006, 0xfafafa); } };
  let headPivot = HEAD[kind] || null;   // [y, z]: where the neck bends (grazing animals lower their heads)
  switch (kind) {
    // ---------- Polis World 2: more of the ancient world's wildlife ----------
    case 'snowLeopard': case 'leopard': case 'cheetah': case 'lynx': case 'hyena': case 'jackal': {
      // Cats and dogs of the wild, all on one plan: a body, a head, a tail, spots or stripes.
      const [c, mark, h, len, tail, headW] = {
        snowLeopard: [0xd9d6ce, 0x4a4a46, 0.36, 1.0, 0.95, 0.3], leopard: [0xdba24a, 0x2a2018, 0.4, 1.0, 0.8, 0.3], cheetah: [0xe0b868, 0x1a1a18, 0.46, 0.95, 0.75, 0.26],
        lynx: [0xae9068, 0x3a2a1e, 0.38, 0.8, 0.14, 0.3], hyena: [0xb8a07a, 0x3a3026, 0.46, 0.9, 0.3, 0.32], jackal: [0xc89850, 0x6a4a2a, 0.34, 0.7, 0.32, 0.24],
      }[kind];
      legs4(0.16, len * 0.33, h, 0.11, c, mark);
      const back = kind === 'hyena' ? 0.12 : 0;   // a hyena's back slopes down to its tail
      cbox(L, 0, h + 0.17 + back * 0.5, len * 0.12, 0.36, 0.32 + back, len * 0.45, c);
      cbox(L, 0, h + 0.15, -len * 0.18, 0.34, 0.3, len * 0.4, c);
      for (let k = 0; k < 14; k++) {
        const sx = (k % 3 - 1) * 0.12, sz = -len * 0.35 + (k * 0.13) % (len * 0.75);
        if (kind === 'hyena' || kind === 'jackal') { if (k % 3 === 1) cbox(L, 0, h + 0.33 + back, sz, 0.08, 0.04, 0.12, mark); }
        else cbox(L, sx, h + 0.33 + (k % 2) * 0.01, sz, 0.07, 0.03, 0.07, mark);
      }
      cbox(L, 0, h + 0.3 + back, len * 0.45, headW, 0.26, 0.26, c);
      cbox(L, 0, h + 0.24 + back, len * 0.45 + 0.16, headW * 0.6, 0.14, 0.12, kind === 'jackal' || kind === 'hyena' ? c : 0xe8e0d4);
      cbox(L, 0, h + 0.27 + back, len * 0.45 + 0.225, 0.06, 0.05, 0.02, 0x1a1a1a);
      eyes(0.08, h + 0.36 + back, len * 0.45 + 0.13);
      for (const sd of [-1, 1]) { cbox(L, sd * headW * 0.32, h + 0.47 + back, len * 0.45, 0.08, 0.1 + (kind === 'jackal' ? 0.06 : 0), 0.05, c); if (kind === 'lynx') cbox(L, sd * headW * 0.32, h + 0.58, len * 0.45, 0.03, 0.08, 0.03, mark); }
      if (kind === 'cheetah') for (const sd of [-1, 1]) cbox(L, sd * 0.06, h + 0.27, len * 0.45 + 0.13, 0.02, 0.12, 0.02, mark);   // the tear lines
      for (let k = 0; k < 5; k++) if (k * 0.2 < tail) cbox(L, 0, h + 0.22 - k * 0.04 + (kind === 'snowLeopard' ? k * 0.03 : 0), -len * 0.42 - k * 0.18, 0.1 + (kind === 'snowLeopard' ? 0.05 : 0), 0.1, 0.2, k === 4 ? mark : c);
      break;
    }
    case 'waterBuffalo': case 'rhino': case 'tapir': {
      const [c, dk, h, w, len] = { waterBuffalo: [0x3e3c3a, 0x262422, 0.62, 0.8, 1.6], rhino: [0x8a8680, 0x5a5650, 0.6, 0.95, 1.8], tapir: [0x2c2a2c, 0x181818, 0.52, 0.55, 1.3] }[kind];
      legs4(w * 0.36, len * 0.32, h, 0.2, c, dk);
      cbox(L, 0, h + 0.36, 0, w, 0.72, len, c);
      if (kind === 'tapir') cbox(L, 0, h + 0.38, -0.1, w + 0.02, 0.6, 0.5, 0xe8e4dc);   // a white saddle
      if (kind === 'rhino') for (const z of [-0.3, 0.35]) cbox(L, 0, h + 0.4, z, w + 0.04, 0.7, 0.06, dk);   // folds of armour
      cbox(L, 0, h + 0.36, len * 0.5 + 0.22, w * 0.5, 0.44, 0.48, c);
      eyes(w * 0.22, h + 0.5, len * 0.5 + 0.43);
      if (kind === 'waterBuffalo') for (const sd of [-1, 1]) { cbox(L, sd * 0.34, h + 0.64, len * 0.5 + 0.2, 0.36, 0.1, 0.12, 0xd8d0c0); cbox(L, sd * 0.56, h + 0.56, len * 0.5 + 0.12, 0.1, 0.18, 0.1, 0xd8d0c0); }
      if (kind === 'rhino') { cbox(L, 0, h + 0.42, len * 0.5 + 0.5, 0.12, 0.34, 0.12, 0xb8b0a0); for (const sd of [-1, 1]) cbox(L, sd * 0.18, h + 0.66, len * 0.5 + 0.1, 0.08, 0.12, 0.05, c); }
      if (kind === 'tapir') cbox(L, 0, h + 0.2, len * 0.5 + 0.5, 0.14, 0.24, 0.14, c);   // the little trunk
      cbox(L, 0, h + 0.4, -len * 0.5 - 0.06, 0.06, 0.32, 0.06, dk);
      break;
    }
    case 'mouflon': {
      const c = 0x8a5a34, pale = 0xe8dcc8;
      legs4(0.16, 0.3, 0.42, 0.09, 0x6a4a2a, 0x2a2018);
      cbox(L, 0, 0.66, 0, 0.42, 0.42, 0.86, c); cbox(L, 0, 0.5, 0, 0.36, 0.1, 0.7, pale);
      for (const sd of [-1, 1]) cbox(L, sd * 0.215, 0.68, -0.05, 0.02, 0.2, 0.3, pale);
      cbox(L, 0, 0.86, 0.5, 0.24, 0.26, 0.3, c); cbox(L, 0, 0.8, 0.68, 0.16, 0.14, 0.1, pale); eyes(0.08, 0.9, 0.655);
      for (const sd of [-1, 1]) { cbox(L, sd * 0.16, 1.02, 0.44, 0.1, 0.1, 0.18, 0xb8a888); cbox(L, sd * 0.24, 0.94, 0.36, 0.1, 0.18, 0.1, 0xb8a888); cbox(L, sd * 0.24, 0.84, 0.48, 0.1, 0.1, 0.14, 0xb8a888); }
      break;
    }
    case 'coati': case 'redPanda': case 'armadillo': {
      const [c, dk, ring] = { coati: [0x8a6a4a, 0x3a2a1e, 0xd8c8a8], redPanda: [0xc0502a, 0x2a1a14, 0xe8c8a0], armadillo: [0x9a8a78, 0x6a5a4a, 0xb8a890] }[kind];
      legs4(0.1, 0.2, 0.16, 0.07, dk);
      if (kind === 'armadillo') { cbox(L, 0, 0.32, 0, 0.3, 0.24, 0.56, c); for (let k = 0; k < 6; k++) cbox(L, 0, 0.45, -0.22 + k * 0.09, 0.32, 0.03, 0.03, dk); cbox(L, 0, 0.26, 0.34, 0.12, 0.12, 0.16, ring); eyes(0.04, 0.3, 0.42); cbox(L, 0, 0.22, -0.36, 0.05, 0.05, 0.2, c); break; }
      cbox(L, 0, 0.3, 0, 0.26, 0.24, 0.5, c);
      cbox(L, 0, 0.36, 0.3, 0.22, 0.2, 0.2, kind === 'redPanda' ? c : c);
      cbox(L, 0, 0.32, 0.44, kind === 'coati' ? 0.08 : 0.12, 0.08, kind === 'coati' ? 0.16 : 0.08, kind === 'redPanda' ? ring : c);
      if (kind === 'redPanda') for (const sd of [-1, 1]) cbox(L, sd * 0.07, 0.38, 0.405, 0.05, 0.08, 0.01, ring);
      eyes(0.06, 0.4, 0.405);
      for (const sd of [-1, 1]) cbox(L, sd * 0.08, 0.48, 0.3, 0.06, 0.06, 0.04, kind === 'redPanda' ? ring : c);
      // The ringed tail: straight up for a coati, long and bushy behind a red panda.
      for (let k = 0; k < 6; k++) kind === 'coati' ? cbox(L, 0, 0.42 + k * 0.08, -0.26, 0.06, 0.08, 0.06, k % 2 ? ring : dk) : cbox(L, 0, 0.3 - k * 0.01, -0.3 - k * 0.08, 0.14, 0.14, 0.08, k % 2 ? ring : c);
      break;
    }
    case 'iguana': case 'cobra': case 'scorpion': {
      legH = 0.02;
      if (kind === 'iguana') {
        const c = 0x5a9a3a, dk = 0x2f5a22;
        legs4(0.14, 0.2, 0.1, 0.06, c);
        cbox(L, 0, 0.16, 0, 0.22, 0.14, 0.5, c); cbox(L, 0, 0.18, 0.32, 0.14, 0.12, 0.18, c); eyes(0.06, 0.21, 0.4);
        for (let k = 0; k < 6; k++) cbox(L, 0, 0.25, -0.2 + k * 0.1, 0.02, 0.05, 0.03, dk);
        for (let k = 0; k < 5; k++) cbox(L, 0, 0.12, -0.3 - k * 0.12, 0.08 - k * 0.01, 0.06, 0.12, k % 2 ? dk : c);
      } else if (kind === 'cobra') {
        const c = 0x6a5030, pale = 0xc8b088;
        for (let k = 0; k < 8; k++) cbox(L, Math.sin(k * 0.9) * 0.1, 0.05, -0.4 + k * 0.08, 0.08, 0.08, 0.1, c);
        for (let k = 0; k < 4; k++) cbox(L, 0, 0.1 + k * 0.08, 0.26, 0.08, 0.1, 0.08, c);
        cbox(L, 0, 0.36, 0.28, 0.22, 0.16, 0.04, c); cbox(L, 0, 0.36, 0.3, 0.12, 0.1, 0.01, pale);   // the hood
        cbox(L, 0, 0.44, 0.32, 0.1, 0.06, 0.12, c); eyes(0.03, 0.46, 0.385);
      } else {
        const c = 0x2a2420;
        for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) cbox(L, sd * 0.14, 0.04, -0.06 + k * 0.06, 0.1, 0.02, 0.02, c);
        cbox(L, 0, 0.06, 0, 0.14, 0.06, 0.22, c);
        for (const sd of [-1, 1]) { cbox(L, sd * 0.1, 0.06, 0.16, 0.04, 0.04, 0.1, c); cbox(L, sd * 0.12, 0.06, 0.24, 0.07, 0.05, 0.05, c); }
        for (let k = 0; k < 5; k++) cbox(L, 0, 0.08 + k * 0.05, -0.14 - Math.min(k, 3) * 0.04 + (k > 3 ? 0.04 : 0), 0.04, 0.04, 0.05, k === 4 ? 0x8a2a1a : c);
      }
      break;
    }
    case 'gibbon': {
      const c = 0x4a3a2c, face = 0x1a1410, pale = 0xd8c8a8;
      legH = 0.25;
      for (const [sx, sz] of [[-1, -1], [1, -1]]) parts.push(limb(0.07, 0.25, 0.07, c, sx * 0.08, 0.25, sz * 0.02));
      for (const sx of [-1, 1]) parts.push(limb(0.06, 0.55, 0.06, c, sx * 0.18, 0.68, 0.04));   // long arms
      cbox(L, 0, 0.5, 0, 0.24, 0.32, 0.2, c); cbox(L, 0, 0.75, 0.02, 0.2, 0.18, 0.18, c);
      cbox(L, 0, 0.74, 0.11, 0.14, 0.12, 0.02, pale); cbox(L, 0, 0.74, 0.12, 0.1, 0.08, 0.01, face); eyes(0.03, 0.77, 0.125);
      break;
    }
    case 'flamingo': case 'ibis': case 'crane': case 'pelican': case 'toucan': {
      // Birds: long legs (or short), a body, a neck, a bill, and wings that flap.
      const [body, wingC, billC, legC, legLen, neck, bill] = {
        flamingo: [0xf2a0a8, 0xe07080, 0x2a2a2a, 0xe8808a, 0.6, 0.5, 0.18], ibis: [0xf4f2ec, 0x1a1a1a, 0x1a1a1a, 0x2a2a2a, 0.36, 0.26, 0.24],
        crane: [0xb8bcc0, 0x3a3a3a, 0x3a3a2a, 0x3a3a3a, 0.62, 0.48, 0.16], pelican: [0xf4f2ec, 0x2a2a2a, 0xe8a83a, 0x9a9a9a, 0.24, 0.3, 0.42],
        toucan: [0x1a1a1a, 0x1a1a1a, 0xf08a1a, 0x4a6aa8, 0.1, 0.06, 0.22],
      }[kind];
      legH = legLen;
      parts.push(limb(0.04, legLen, 0.04, legC, -0.06, legLen, 0), limb(0.04, legLen, 0.04, legC, 0.06, legLen, 0));
      const by = legLen + 0.14, bw = kind === 'pelican' ? 0.34 : kind === 'toucan' ? 0.18 : 0.24;
      cbox(L, 0, by, 0, bw, bw * 0.9, bw * 1.6, body);
      for (let k = 0; k < 4; k++) cbox(L, 0, by + 0.1 + (neck * k) / 4, bw * 0.6 + (kind === 'flamingo' && k === 2 ? 0.06 : 0), 0.07, neck / 4 + 0.02, 0.07, body);
      const hy = by + 0.12 + neck;
      cbox(L, 0, hy, bw * 0.62, 0.12, 0.12, 0.14, kind === 'crane' ? 0x1a1a1a : body);
      if (kind === 'crane') cbox(L, 0, hy + 0.07, bw * 0.62, 0.07, 0.02, 0.07, 0xc82a2a);   // the red cap
      if (kind === 'toucan') cbox(L, 0, hy - 0.04, bw * 0.7, 0.1, 0.06, 0.04, 0xf2e04a);
      cbox(L, 0, hy - (kind === 'flamingo' || kind === 'ibis' ? 0.04 : 0), bw * 0.62 + 0.07 + bill / 2, 0.05 + (kind === 'pelican' || kind === 'toucan' ? 0.04 : 0), kind === 'pelican' ? 0.1 : 0.05, bill, billC);
      if (kind === 'flamingo' || kind === 'ibis') cbox(L, 0, hy - 0.1, bw * 0.62 + 0.07 + bill, 0.04, 0.08, 0.04, billC);   // the bill bends down
      eyes(0.05, hy + 0.02, bw * 0.62 + 0.07);
      cbox(L, 0, by + 0.02, -bw * 0.8 - 0.06, bw * 0.6, 0.05, 0.14, wingC);
      for (const sd of [-1, 1]) {
        const list = []; box(list, sd > 0 ? 0 : -0.34, -0.03, -0.2, sd > 0 ? 0.34 : 0, 0.03, 0.12, body); box(list, sd > 0 ? 0.18 : -0.34, -0.035, -0.2, sd > 0 ? 0.34 : -0.18, 0.035, 0.12, wingC);
        const key = kind + 'wing' + sd; if (!geoCache.has(key)) geoCache.set(key, mergeBoxes(list));
        const p = new THREE.Group(); p.position.set(sd * bw * 0.5, by + 0.06, 0); parts.push({ p, geo: geoCache.get(key), wing: sd });
      }
      break;
    }
    // ---------- the animals people keep ----------
    case 'sheep': {
      const wool = 0xf0ece2, face = 0x4a4038;
      legs4(0.2, 0.3, 0.42, 0.11, 0x58504a, 0x332c28);
      cbox(L, 0, 0.76, 0, 0.6, 0.56, 1.0, wool);
      // Lumps of fleece, so a sheep looks woolly instead of square.
      for (const [bx, by, bz] of [[-0.26, 0.98, 0.26], [0.26, 0.98, -0.08], [0, 1.02, 0.08], [-0.2, 0.96, -0.32], [0.24, 1.0, 0.32], [0, 0.94, -0.42], [-0.3, 0.74, 0.0], [0.3, 0.74, 0.14]]) cbox(L, bx, by, bz, 0.3, 0.2, 0.3, wool);
      cbox(L, 0, 0.88, 0.6, 0.28, 0.32, 0.3, face);
      cbox(L, 0, 0.82, 0.76, 0.2, 0.18, 0.06, 0x6a5e54);
      cbox(L, 0, 1.04, 0.54, 0.34, 0.18, 0.26, wool);
      for (const s of [-1, 1]) cbox(L, s * 0.19, 0.94, 0.58, 0.14, 0.07, 0.1, face);
      eyes(0.1, 0.94, 0.755);
      cbox(L, 0, 0.78, -0.54, 0.16, 0.2, 0.1, wool);
      break;
    }
    case 'cow': {
      const hide = 0x5c3c26, patch = 0xe9e2d5, horn = 0xe8dcc0;
      legs4(0.28, 0.5, 0.56, 0.16, 0x3a2618, 0x241610);
      cbox(L, 0, 0.94, 0, 0.78, 0.68, 1.32, hide);
      for (const s of [-1, 1]) cbox(L, s * 0.4, 0.98, s * 0.24, 0.02, 0.38, 0.5, patch);
      cbox(L, 0, 1.27, 0.1, 0.48, 0.02, 0.46, patch);
      cbox(L, 0, 0.62, 0, 0.68, 0.06, 1.2, 0xd8c8b8);
      cbox(L, 0, 1.04, 0.86, 0.44, 0.44, 0.44, hide);
      cbox(L, 0, 0.94, 1.1, 0.32, 0.24, 0.1, patch);
      eyes(0.17, 1.13, 1.085);
      for (const s of [-1, 1]) {
        cbox(L, s * 0.26, 1.27, 0.82, 0.12, 0.09, 0.09, horn);
        cbox(L, s * 0.37, 1.33, 0.82, 0.12, 0.08, 0.08, horn);
        cbox(L, s * 0.29, 1.08, 0.76, 0.16, 0.08, 0.1, hide);
      }
      cbox(L, 0, 0.68, -0.44, 0.22, 0.18, 0.18, 0xe8c0b8);
      cbox(L, 0, 0.94, -0.72, 0.08, 0.42, 0.08, hide);
      cbox(L, 0, 0.7, -0.74, 0.11, 0.18, 0.11, 0x3a2618);
      break;
    }
    case 'pig': {
      const skin = 0xe7a6a0, pale = 0xf0bdb6;
      legs4(0.22, 0.34, 0.3, 0.12, 0xd38f88, 0x8a5a54);
      cbox(L, 0, 0.58, 0, 0.62, 0.56, 0.96, skin);
      cbox(L, 0, 0.6, 0.58, 0.4, 0.38, 0.3, pale);
      cbox(L, 0, 0.54, 0.78, 0.24, 0.2, 0.1, 0xf5cdc6);
      for (const s of [-1, 1]) cbox(L, s * 0.07, 0.54, 0.835, 0.05, 0.07, 0.02, 0xb07a74);
      for (const s of [-1, 1]) cbox(L, s * 0.17, 0.8, 0.56, 0.15, 0.15, 0.05, pale);
      eyes(0.12, 0.7, 0.73);
      cbox(L, 0, 0.7, -0.5, 0.06, 0.06, 0.12, skin);
      cbox(L, 0.07, 0.76, -0.56, 0.14, 0.06, 0.06, skin);
      break;
    }
    // A mallard: brown body, a bottle-green head and a broad flat bill.
    case 'duck': {
      const feather = 0x8a7a52, head = 0x2f6b3a, beak = 0xe5a83a, wing = 0x6f6242;
      legH = 0.18;
      parts.push(limb(0.06, 0.18, 0.07, beak, -0.08, 0.18, 0), limb(0.06, 0.18, 0.07, beak, 0.08, 0.18, 0));
      cbox(L, 0, 0.36, 0, 0.32, 0.3, 0.52, feather);
      cbox(L, 0, 0.3, -0.3, 0.2, 0.16, 0.14, feather);          // the tail, tipped up
      cbox(L, 0, 0.58, 0.18, 0.2, 0.22, 0.2, head);
      cbox(L, 0, 0.44, 0.1, 0.17, 0.05, 0.14, 0xf0ead8);        // the white ring round its neck
      cbox(L, 0, 0.555, 0.33, 0.14, 0.07, 0.14, beak);          // the flat bill
      eyes(0.07, 0.625, 0.235);
      for (const s of [-1, 1]) cbox(L, s * 0.17, 0.38, -0.02, 0.05, 0.2, 0.38, wing);
      for (const s of [-1, 1]) cbox(L, s * 0.17, 0.42, -0.12, 0.055, 0.07, 0.12, 0x3a5a9a);   // the blue flash
      break;
    }
    case 'chicken': {
      const feather = 0xf2f0ea, comb = 0xd8322a, beak = 0xe5a83a;
      legH = 0.22;
      parts.push(limb(0.05, 0.22, 0.05, beak, -0.08, 0.22, 0), limb(0.05, 0.22, 0.05, beak, 0.08, 0.22, 0));
      cbox(L, 0, 0.42, 0, 0.3, 0.34, 0.42, feather);
      cbox(L, 0, 0.62, 0.13, 0.2, 0.22, 0.2, feather);
      cbox(L, 0, 0.615, 0.27, 0.1, 0.08, 0.1, beak);
      cbox(L, 0, 0.75, 0.11, 0.04, 0.12, 0.15, comb);
      cbox(L, 0, 0.55, 0.25, 0.06, 0.1, 0.05, comb);
      eyes(0.07, 0.655, 0.225);
      for (const s of [-1, 1]) cbox(L, s * 0.16, 0.42, 0, 0.04, 0.24, 0.32, 0xe4e0d2);
      for (let k = 0; k < 3; k++) cbox(L, (k - 1) * 0.07, 0.55 + k * 0.03, -0.27, 0.06, 0.22, 0.16, feather);
      break;
    }
    case 'goat': {
      const c = 0xb8ab95, dk = 0x6a5e4c, horn = 0x3a2e1c;
      legs4(0.2, 0.34, 0.44, 0.1, 0x5c5040, 0x2a241c);
      cbox(L, 0, 0.72, 0, 0.5, 0.46, 0.9, c);
      cbox(L, 0, 0.84, 0.54, 0.28, 0.3, 0.34, 0xc9bea9);
      cbox(L, 0, 0.77, 0.74, 0.18, 0.16, 0.08, dk);
      eyes(0.1, 0.88, 0.715);
      for (const s of [-1, 1]) {
        cbox(L, s * 0.16, 0.9, 0.48, 0.16, 0.06, 0.09, c);
        for (let k = 0; k < 4; k++) cbox(L, s * 0.08, 1.0 + k * 0.09, 0.44 - k * 0.09, 0.06, 0.11, 0.11, horn);
      }
      cbox(L, 0, 0.66, 0.76, 0.08, 0.18, 0.08, dk);
      cbox(L, 0, 0.82, -0.46, 0.1, 0.15, 0.08, c);
      break;
    }
    case 'camel': {
      const c = 0xc8a36a, dk = 0xa9864f, pale = 0xdcc097;
      legs4(0.28, 0.5, 0.66, 0.14, dk, 0x6a5436);
      cbox(L, 0, 1.03, 0, 0.7, 0.74, 1.3, c);
      cbox(L, 0, 1.6, -0.02, 0.46, 0.4, 0.6, c);
      cbox(L, 0, 1.78, -0.02, 0.3, 0.1, 0.44, dk);
      cbox(L, 0, 1.4, 0.64, 0.28, 0.76, 0.3, c);
      cbox(L, 0, 1.78, 0.78, 0.26, 0.26, 0.44, c);
      cbox(L, 0, 1.72, 0.98, 0.2, 0.16, 0.1, pale);
      eyes(0.13, 1.85, 0.985);
      for (const s of [-1, 1]) cbox(L, s * 0.12, 1.93, 0.7, 0.08, 0.09, 0.06, c);
      cbox(L, 0, 1.06, -0.7, 0.08, 0.32, 0.08, c);
      cbox(L, 0, 0.88, -0.72, 0.1, 0.16, 0.1, dk);
      break;
    }
    // A griffon: an eagle in front, a lion behind, and wings folded along its back.
    case 'griffon': {
      const lionFur = 0xc89a52, plume = 0xe8dcc0, wing = 0xbfa877, beak = 0xe0a832, dark = 0x6a5430;
      legs4(0.26, 0.6, 0.62, 0.19, lionFur, 0x3a2c18);
      cbox(L, 0, 0.95, -0.3, 0.66, 0.58, 1.04, lionFur);                       // the lion's barrel and haunches
      cbox(L, 0, 1.0, 0.48, 0.68, 0.62, 0.76, plume);                          // the eagle's feathered chest
      for (let k = 0; k < 5; k++) cbox(L, 0, 0.76 + k * 0.1, 0.84, 0.46 - k * 0.06, 0.08, 0.12, k % 2 ? wing : plume);
      cbox(L, 0, 1.36, 0.66, 0.3, 0.42, 0.3, plume);                           // a long eagle neck, held up
      cbox(L, 0, 1.66, 0.78, 0.38, 0.36, 0.42, plume);                         // the head, well clear of the chest
      cbox(L, 0, 1.62, 1.04, 0.18, 0.18, 0.2, beak);
      cbox(L, 0, 1.52, 1.12, 0.12, 0.14, 0.12, beak);                          // the hooked tip of the beak
      cbox(L, 0, 1.82, 0.94, 0.34, 0.07, 0.12, dark);                          // the stern eagle brow
      eyes(0.15, 1.72, 0.99, 0xf0c838);
      // Great wings, sweeping up and back off the shoulders.
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) {
        const t = k / 4;
        cbox(L, s * (0.34 + t * 0.62), 1.14 + t * 0.66, 0.26 - t * 0.78, 0.15, 0.4 - t * 0.12, 0.78 - t * 0.2, k % 2 ? wing : plume);
      }
      for (const s of [-1, 1]) cbox(L, s * 0.9, 1.72, -0.62, 0.1, 0.16, 0.46, dark);   // the dark tips of the flight feathers
      for (const s of [-1, 1]) cbox(L, s * 0.22, 0.1, 0.74, 0.22, 0.09, 0.28, beak);   // taloned front feet
      cbox(L, 0, 1.0, -0.92, 0.11, 0.11, 0.48, lionFur);                       // a lion's tail…
      cbox(L, 0, 1.0, -1.2, 0.17, 0.17, 0.2, plume);                           // …with a tuft of feathers
      break;
    }
    case 'tiger': case 'jaguar': case 'lion': {
      const fur = kind === 'tiger' ? 0xd9822b : kind === 'lion' ? 0xc9a05e : 0xd8a842, mark = kind === 'lion' ? 0x6b4a28 : 0x1d1712, belly = kind === 'lion' ? 0xe4d2ac : 0xf1e6d2;
      legs4(0.2, 0.5, 0.5, 0.16, fur, 0x2a1f16);
      cbox(L, 0, 0.78, 0, 0.6, 0.48, 1.35, fur); cbox(L, 0, 0.56, 0, 0.5, 0.06, 1.2, belly);
      if (kind === 'tiger') for (let k = 0; k < 7; k++) { const z = -0.55 + k * 0.18; cbox(L, 0, 0.885, z, 0.615, 0.28, 0.05, mark); }
      else if (kind === 'jaguar') for (let k = 0; k < 14; k++) { const z = -0.55 + (k % 7) * 0.18, x = k < 7 ? -0.31 : 0.31; cbox(L, x, 0.82 + (k % 3) * 0.08, z, 0.02, 0.07, 0.07, mark); cbox(L, 0, 1.025, z + 0.05, 0.08, 0.02, 0.08, mark); }
      cbox(L, 0, 0.95, 0.85, 0.46, 0.42, 0.42, fur); cbox(L, 0, 0.84, 1.08, 0.26, 0.2, 0.12, belly); cbox(L, 0, 0.88, 1.15, 0.08, 0.06, 0.02, 0x2a1a14);
      cbox(L, -0.17, 1.2, 0.8, 0.1, 0.1, 0.06, fur); cbox(L, 0.17, 1.2, 0.8, 0.1, 0.1, 0.06, fur);
      if (kind === 'tiger') { cbox(L, 0, 1.12, 0.92, 0.48, 0.04, 0.04, mark); cbox(L, -0.24, 0.98, 0.85, 0.02, 0.2, 0.05, mark); cbox(L, 0.24, 0.98, 0.85, 0.02, 0.2, 0.05, mark); }
      // A lion's mane: a thick ruff of darker fur all round his head and under his chin.
      if (kind === 'lion') {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2, r = 0.34 + (k % 3) * 0.045;
          cbox(L, Math.sin(a) * r, 0.95 + Math.cos(a) * r * 0.95, 0.74, 0.22, 0.22, 0.4 + (k % 2) * 0.12, k % 2 ? mark : 0x7d5a30);
        }
        cbox(L, 0, 0.66, 0.92, 0.3, 0.26, 0.2, mark);
      }
      eyes(0.12, 1.03, 1.065, 0xd8c23a);
      cbox(L, 0, 0.9, -0.85, 0.09, 0.09, 0.5, fur);
      cbox(L, 0, 0.85, -1.1, kind === 'lion' ? 0.16 : 0.1, kind === 'lion' ? 0.16 : 0.1, kind === 'lion' ? 0.2 : 0.12, mark);
      // Haunches and shoulders, so it looks like a cat gathered to spring rather than a box on legs.
      for (const s of [-1, 1]) {
        cbox(L, s * 0.3, 0.74, -0.45, 0.14, 0.44, 0.46, fur);
        cbox(L, s * 0.3, 0.78, 0.42, 0.13, 0.38, 0.4, fur);
        cbox(L, s * 0.17, 1.195, 0.815, 0.05, 0.05, 0.02, 0xe0a898);     // the pink inside of an ear
        cbox(L, s * 0.2, 0.88, 1.03, 0.26, 0.012, 0.012, 0xf4efe2);      // whiskers
        cbox(L, s * 0.2, 0.845, 1.03, 0.24, 0.012, 0.012, 0xf4efe2);
      }
      cbox(L, 0, 0.78, 1.1, 0.2, 0.08, 0.1, belly);                       // chin
      if (kind === 'tiger') for (const s of [-1, 1]) { cbox(L, s * 0.31, 0.74, -0.45, 0.025, 0.3, 0.07, mark); cbox(L, s * 0.31, 0.78, 0.42, 0.025, 0.26, 0.07, mark); }
      if (kind === 'jaguar') for (const s of [-1, 1]) for (let q = 0; q < 3; q++) cbox(L, s * 0.315, 0.66 + q * 0.14, -0.52 + (q % 2) * 0.14, 0.02, 0.07, 0.07, mark);
      break;
    }
    case 'boar': {
      const c = 0x4a3426;
      legs4(0.18, 0.38, 0.36, 0.13, 0x3a281c, 0x1d140e);
      cbox(L, 0, 0.62, 0, 0.6, 0.55, 1.05, c); cbox(L, 0, 0.93, 0, 0.12, 0.1, 0.9, 0x2a1d14);
      cbox(L, 0, 0.62, 0.66, 0.44, 0.42, 0.34, c); cbox(L, 0, 0.55, 0.88, 0.24, 0.2, 0.16, 0x6a4a38); cbox(L, 0, 0.55, 0.965, 0.18, 0.12, 0.02, 0x2a1a14);
      cbox(L, -0.15, 0.55, 0.9, 0.05, 0.16, 0.05, 0xf0ead8); cbox(L, 0.15, 0.55, 0.9, 0.05, 0.16, 0.05, 0xf0ead8);
      cbox(L, -0.15, 0.88, 0.62, 0.1, 0.12, 0.05, c); cbox(L, 0.15, 0.88, 0.62, 0.1, 0.12, 0.05, c);
      eyes(0.13, 0.72, 0.83);
      // The heavy shoulders a boar carries, a pale ring round its snout, and a little curled tail.
      cbox(L, 0, 0.82, 0.24, 0.52, 0.3, 0.5, 0x3f2c1f);
      cbox(L, 0, 0.55, 0.955, 0.26, 0.2, 0.03, 0x8a6a58);
      for (const s of [-1, 1]) { cbox(L, s * 0.15, 0.885, 0.615, 0.05, 0.07, 0.03, 0xa07868); cbox(L, s * 0.26, 0.6, -0.3, 0.12, 0.34, 0.4, c); }
      cbox(L, 0, 0.72, -0.56, 0.06, 0.06, 0.16, 0x3a281c); cbox(L, 0, 0.8, -0.62, 0.06, 0.14, 0.06, 0x3a281c);
      break;
    }
    case 'elephant': {
      const c = 0x8a8784, dk = 0x6f6c69;
      legs4(0.42, 0.65, 0.95, 0.38, c, 0xd9d2c2);
      cbox(L, 0, 1.55, 0, 1.3, 1.15, 2.0, c); cbox(L, 0, 2.15, -0.1, 1.0, 0.12, 1.6, dk);
      cbox(L, 0, 1.75, 1.2, 0.85, 0.85, 0.6, c);
      cbox(L, -0.55, 1.75, 1.05, 0.12, 0.75, 0.6, dk); cbox(L, 0.55, 1.75, 1.05, 0.12, 0.75, 0.6, dk);
      cbox(L, -0.25, 1.28, 1.55, 0.1, 0.1, 0.5, 0xf2ecdc); cbox(L, 0.25, 1.28, 1.55, 0.1, 0.1, 0.5, 0xf2ecdc);
      eyes(0.3, 1.92, 1.505);
      cbox(L, 0, 1.0, -1.05, 0.08, 0.7, 0.08, c);
      parts.push(limb(0.24, 0.95, 0.24, c, 0, 1.55, 1.5, dk));   // the trunk swings too
      // Great ears that stand out from the head, a tufted tail, and tusks that curve up at the tips.
      for (const s of [-1, 1]) {
        cbox(L, s * 0.68, 1.72, 0.92, 0.1, 0.92, 0.72, dk);
        cbox(L, s * 0.62, 1.74, 1.02, 0.08, 0.74, 0.5, 0x7d7a76);
        cbox(L, s * 0.25, 1.42, 1.82, 0.1, 0.18, 0.1, 0xf2ecdc);
        cbox(L, s * 0.2, 1.62, 1.44, 0.26, 0.05, 0.06, dk);                 // a wrinkle over each eye
      }
      cbox(L, 0, 0.72, -1.05, 0.12, 0.2, 0.12, dk);
      cbox(L, 0, 1.46, 1.44, 0.36, 0.06, 0.1, dk);                          // the mouth under the trunk
      break;
    }
    case 'crocodile': {
      const c = 0x4b5a2c, belly = 0xb7b47a;
      legs4(0.32, 0.55, 0.2, 0.16, c);
      cbox(L, 0, 0.32, 0, 0.6, 0.26, 1.4, c); cbox(L, 0, 0.2, 0, 0.52, 0.04, 1.3, belly);
      for (let k = 0; k < 7; k++) cbox(L, 0, 0.48, -0.6 + k * 0.2, 0.3, 0.06, 0.08, 0x3a4622);
      cbox(L, 0, 0.32, 0.92, 0.42, 0.22, 0.44, c); cbox(L, 0, 0.27, 1.4, 0.3, 0.12, 0.6, c); cbox(L, 0, 0.21, 1.4, 0.3, 0.02, 0.58, 0xf2ecdc);
      cbox(L, -0.14, 0.46, 0.95, 0.09, 0.08, 0.1, 0xc2b13a); cbox(L, 0.14, 0.46, 0.95, 0.09, 0.08, 0.1, 0xc2b13a);
      cbox(L, 0, 0.3, -1.05, 0.32, 0.18, 0.7, c); cbox(L, 0, 0.27, -1.6, 0.16, 0.12, 0.5, c);
      // Two more rows of scutes down the tail, a mouthful of teeth, raised eyes and nostrils.
      for (let k = 0; k < 6; k++) for (const s of [-1, 1]) cbox(L, s * 0.1, 0.44 - k * 0.012, -0.95 - k * 0.14, 0.08, 0.06, 0.07, 0x3a4622);
      for (let k = 0; k < 7; k++) for (const s of [-1, 1]) cbox(L, s * 0.135, 0.235, 1.14 + k * 0.095, 0.03, 0.05, 0.03, 0xf6f2e4);
      for (const s of [-1, 1]) { cbox(L, s * 0.14, 0.5, 0.95, 0.13, 0.06, 0.14, c); cbox(L, s * 0.07, 0.34, 1.66, 0.06, 0.05, 0.05, 0x3a4622); }
      cbox(L, 0, 0.33, 1.4, 0.26, 0.03, 0.55, 0x3a4622);
      break;
    }
    case 'deer': case 'horse': case 'llama': case 'ibex': case 'gazelle': {
      const c = kind === 'deer' ? 0xa86f3e : kind === 'horse' ? 0x6b4329 : kind === 'ibex' ? 0x9a8056 : kind === 'gazelle' ? 0xc9a068 : 0xe9e0cc;
      const dk = kind === 'horse' ? 0x2a1a12 : kind === 'deer' ? 0x7a4e2a : kind === 'ibex' ? 0x5a4a2e : kind === 'gazelle' ? 0x7a5a34 : 0xc9bea8;
      const tall = kind === 'llama' ? 0.85 : kind === 'horse' ? 0.85 : kind === 'gazelle' ? 0.74 : 0.68;
      legs4(0.2, kind === 'horse' ? 0.55 : 0.42, tall, 0.13, c, kind === 'llama' ? 0x5a4a3a : 0x2a1f16);
      const bw = kind === 'horse' ? 0.6 : 0.5, bl = kind === 'horse' ? 1.45 : kind === 'llama' ? 0.95 : 1.05;
      cbox(L, 0, tall + 0.25, 0, bw, 0.5, bl, c);
      if (kind === 'deer') { cbox(L, 0, tall + 0.05, 0, bw - 0.08, 0.06, bl - 0.1, 0xead8bc); cbox(L, 0, tall + 0.4, -bl / 2 - 0.04, 0.16, 0.18, 0.08, 0xf5efe2); }
      const nz = bl / 2 - 0.05, ny = tall + 0.45, neckH = kind === 'llama' ? 0.85 : 0.55;
      cbox(L, 0, ny + neckH / 2, nz + 0.08, 0.24, neckH, 0.26, c);
      const hy = ny + neckH, hz = nz + 0.22;
      cbox(L, 0, hy, hz + 0.08, 0.28, 0.28, kind === 'horse' ? 0.6 : 0.42, c);
      cbox(L, 0, hy - 0.06, hz + (kind === 'horse' ? 0.36 : 0.28), 0.22, 0.14, 0.04, dk);
      eyes(0.145, hy + 0.06, hz + 0.02);
      cbox(L, -0.1, hy + 0.2, hz - 0.08, 0.06, 0.16, 0.05, c); cbox(L, 0.1, hy + 0.2, hz - 0.08, 0.06, 0.16, 0.05, c);
      if (kind === 'horse') { cbox(L, 0, ny + neckH / 2 + 0.12, nz - 0.02, 0.08, neckH + 0.2, 0.12, dk); cbox(L, 0, tall + 0.2, -bl / 2 - 0.2, 0.12, 0.6, 0.12, dk); }
      if (kind === 'deer') for (const s of [-1, 1]) { cbox(L, s * 0.12, hy + 0.32, hz - 0.05, 0.04, 0.3, 0.04, 0x8a6a48); cbox(L, s * 0.2, hy + 0.45, hz - 0.05, 0.18, 0.04, 0.04, 0x8a6a48); cbox(L, s * 0.27, hy + 0.55, hz - 0.08, 0.04, 0.2, 0.04, 0x8a6a48); }
      if (kind === 'llama') cbox(L, 0, tall + 0.35, -bl / 2 - 0.05, 0.12, 0.2, 0.1, c);
      // An ibex's horns sweep back over its shoulders in a long curve; a gazelle's are short and almost straight.
      if (kind === 'ibex') for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const t2 = k / 6; cbox(L, s * (0.09 + t2 * 0.06), hy + 0.24 + Math.sin(t2 * 1.5) * 0.52, hz - 0.08 - t2 * 0.85, 0.08, 0.15, 0.17, k % 2 ? 0x4a3a24 : 0x5f4b2e); }
      if (kind === 'gazelle') for (const s of [-1, 1]) for (let k = 0; k < 4; k++) cbox(L, s * (0.08 + k * 0.01), hy + 0.24 + k * 0.1, hz - 0.06 - k * 0.03, 0.05, 0.12, 0.05, 0x3a2e1c);
      if (kind === 'gazelle') { cbox(L, 0, tall + 0.3, -bl / 2 - 0.06, 0.1, 0.16, 0.08, 0xf2ece0); for (const s of [-1, 1]) cbox(L, s * 0.26, tall + 0.2, 0.1, 0.06, 0.1, 0.9, 0x7a5a34); }
      if (kind === 'ibex') cbox(L, 0, hy - 0.16, hz + 0.18, 0.1, 0.16, 0.1, 0x3a2e1c);   // a beard under the chin
      // Shoulders and haunches, so the body isn't one flat slab, and a few touches each.
      for (const s of [-1, 1]) {
        cbox(L, s * (bw / 2 - 0.04), tall + 0.2, -bl / 2 + 0.24, 0.12, 0.42, 0.42, c);
        cbox(L, s * (bw / 2 - 0.04), tall + 0.24, bl / 2 - 0.26, 0.11, 0.36, 0.34, c);
        cbox(L, s * 0.09, hy + 0.285, hz - 0.08, 0.05, 0.05, 0.04, 0xe0a898);            // inside of an ear
      }
      cbox(L, 0, tall + 0.02, 0, bw - 0.1, 0.05, bl - 0.16, kind === 'horse' ? 0x4a2e1c : 0xe8dcc2);  // a paler belly
      if (kind === 'horse') { cbox(L, 0, hy + 0.04, hz + 0.3, 0.07, 0.3, 0.03, 0xf2ece0); cbox(L, 0, hy + 0.24, hz + 0.06, 0.16, 0.12, 0.2, dk); }
      if (kind === 'deer') for (const s of [-1, 1]) for (let q = 0; q < 3; q++) cbox(L, s * (bw / 2 + 0.005), tall + 0.32 - q * 0.02, -0.3 + q * 0.3, 0.02, 0.06, 0.06, 0xf0e2c8);
      if (kind === 'llama') { cbox(L, 0, ny + neckH * 0.6, nz + 0.1, 0.32, neckH * 0.7, 0.34, 0xf4ece0); for (const s of [-1, 1]) cbox(L, s * 0.1, hy + 0.34, hz - 0.08, 0.05, 0.14, 0.05, c); }
      if (kind === 'gazelle') cbox(L, 0, tall + 0.3, -bl / 2 - 0.02, 0.26, 0.26, 0.05, 0xf2ece0);     // the white rump
      if (kind === 'ibex') cbox(L, 0, tall + 0.52, 0, 0.1, 0.06, bl - 0.2, 0x4a3a24);                  // a dark stripe down the back
      break;
    }
    case 'wolf': case 'fox': {
      const fox = kind === 'fox';
      const c = fox ? 0xc46a2a : 0x7a7368, dk = fox ? 0x8a4418 : 0x4e4942, pale = fox ? 0xf2ece0 : 0xd8d2c6;
      legs4(0.18, fox ? 0.26 : 0.38, fox ? 0.32 : 0.46, fox ? 0.09 : 0.12, c, 0x2a241c);
      const bl = fox ? 0.7 : 1.05, bw = fox ? 0.3 : 0.44, by = legH + (fox ? 0.18 : 0.26);
      cbox(L, 0, by, 0, bw, fox ? 0.3 : 0.42, bl, c);
      cbox(L, 0, by - 0.14, 0, bw - 0.06, 0.06, bl - 0.1, pale);
      const chz = bl / 2 + (fox ? 0.12 : 0.2), chy = by + (fox ? 0.16 : 0.24);
      cbox(L, 0, chy, chz, fox ? 0.26 : 0.34, fox ? 0.24 : 0.3, fox ? 0.3 : 0.36, c);
      cbox(L, 0, chy - 0.05, chz + 0.22, 0.14, 0.12, 0.24, fox ? c : dk);
      cbox(L, 0, chy - 0.04, chz + 0.34, 0.07, 0.06, 0.03, 0x1a1512);
      for (const s of [-1, 1]) cbox(L, s * 0.11, chy + 0.2, chz - 0.02, 0.1, 0.18, 0.06, dk);
      eyes(0.1, chy + 0.04, chz + 0.16, 0xd8b23a);
      cbox(L, 0, by + 0.04, -bl / 2 - 0.2, fox ? 0.2 : 0.16, fox ? 0.2 : 0.16, fox ? 0.5 : 0.44, fox ? c : dk);
      if (fox) cbox(L, 0, by + 0.04, -bl / 2 - 0.46, 0.18, 0.18, 0.12, pale);
      // A ruff at the chest, haunches behind, white cheeks on a fox and a grey saddle on a wolf.
      cbox(L, 0, chy - 0.12, chz - 0.14, bw + 0.03, fox ? 0.18 : 0.22, 0.12, fox ? pale : 0xa8a196);
      for (const s of [-1, 1]) {
        cbox(L, s * (bw / 2 - 0.02), by, -bl / 2 + 0.18, 0.1, fox ? 0.26 : 0.36, 0.3, c);
        cbox(L, s * 0.1, chy - 0.02, chz + 0.1, 0.07, 0.12, 0.12, pale);
        cbox(L, s * 0.11, chy + 0.19, chz - 0.015, 0.05, 0.1, 0.04, 0xe0a898);
      }
      if (!fox) cbox(L, 0, by + 0.16, 0, bw + 0.015, 0.11, bl - 0.24, dk);
      break;
    }
    case 'aurochs': case 'yak': {
      const yak = kind === 'yak';
      const c = yak ? 0x2e241c : 0x5a4030, dk = yak ? 0x241c16 : 0x33241a, horn = 0xe8dcc0;
      legs4(0.3, 0.6, yak ? 0.6 : 0.72, 0.18, dk, 0x1a1410);
      cbox(L, 0, legH + 0.42, 0, 0.85, 0.8, 1.6, c);
      cbox(L, 0, legH + 0.78, 0.3, 0.9, 0.3, 0.7, c);
      if (yak) { for (const s of [-1, 1]) cbox(L, s * 0.46, legH + 0.06, 0, 0.12, 0.72, 1.55, 0x6b5436); cbox(L, 0, legH - 0.02, 0, 0.82, 0.16, 1.55, 0x6b5436); cbox(L, 0, legH + 0.86, -0.2, 0.7, 0.14, 1.0, 0x6b5436); }
      const by2 = legH + 0.62, bz2 = 0.95;
      cbox(L, 0, by2, bz2, 0.46, 0.46, 0.5, c); cbox(L, 0, by2 - 0.12, bz2 + 0.3, 0.3, 0.26, 0.16, dk);
      eyes(0.2, by2 + 0.1, bz2 + 0.26);
      for (const s of [-1, 1]) { cbox(L, s * 0.3, by2 + 0.2, bz2 - 0.04, 0.24, 0.1, 0.1, horn); cbox(L, s * 0.46, by2 + 0.32, bz2 - 0.02, 0.1, 0.26, 0.1, horn); cbox(L, s * 0.46, by2 + 0.48, bz2 + 0.12, 0.09, 0.1, 0.22, horn); }
      cbox(L, 0, legH + 0.5, -0.86, 0.12, 0.12, 0.3, c);
      if (yak) cbox(L, 0, legH + 0.3, -1.05, 0.26, 0.5, 0.26, 0x6b5436); else cbox(L, 0, legH + 0.2, -1.0, 0.1, 0.5, 0.1, dk);
      // The loose fold of skin under the throat, a pale muzzle, and heavy haunches.
      cbox(L, 0, by2 - 0.34, bz2 - 0.12, 0.34, 0.4, 0.34, c);
      cbox(L, 0, by2 - 0.16, bz2 + 0.44, 0.26, 0.2, 0.05, yak ? 0x6b5436 : 0x9a7a60);
      for (const s of [-1, 1]) {
        cbox(L, s * 0.42, legH + 0.36, -0.52, 0.14, 0.52, 0.52, c);
        cbox(L, s * 0.3, by2 + 0.26, bz2 - 0.1, 0.12, 0.1, 0.14, dk);       // an ear below each horn
      }
      if (!yak) cbox(L, 0, legH + 0.84, 0, 0.1, 0.06, 1.5, 0xc9a878);       // the pale line down an aurochs' back
      break;
    }
    case 'hippo': {
      const c = 0x7a6460, dk = 0x5e4c4a, pale = 0xb08a84;
      legs4(0.42, 0.62, 0.42, 0.26, dk, 0x3a2a28);
      cbox(L, 0, legH + 0.42, 0, 1.1, 0.84, 1.9, c);
      cbox(L, 0, legH + 0.08, 0, 1.0, 0.2, 1.8, pale);
      cbox(L, 0, legH + 0.44, 1.15, 0.9, 0.7, 0.7, c);
      cbox(L, 0, legH + 0.26, 1.46, 0.86, 0.38, 0.4, pale);
      for (const s of [-1, 1]) { cbox(L, s * 0.3, legH + 0.84, 1.1, 0.16, 0.16, 0.16, c); cbox(L, s * 0.26, legH + 0.76, 1.32, 0.12, 0.1, 0.06, 0x1a1210); }
      for (const s of [-1, 1]) cbox(L, s * 0.26, legH + 0.12, 1.62, 0.1, 0.18, 0.08, 0xf2ece0);
      cbox(L, 0, legH + 0.5, -1.0, 0.12, 0.2, 0.22, dk);
      // The line of that huge mouth, nostrils on top of the muzzle so it can breathe while it floats, pink ears.
      cbox(L, 0, legH + 0.2, 1.49, 0.82, 0.04, 0.03, 0x4a3a38);
      for (const s of [-1, 1]) {
        cbox(L, s * 0.18, legH + 0.48, 1.46, 0.14, 0.1, 0.1, c);
        cbox(L, s * 0.18, legH + 0.53, 1.47, 0.06, 0.04, 0.06, 0x2a1e1c);
        cbox(L, s * 0.3, legH + 0.835, 1.115, 0.08, 0.08, 0.08, 0xc29a94);
        cbox(L, s * 0.44, legH + 0.3, -0.4, 0.14, 0.5, 0.6, c);              // back haunches
      }
      break;
    }
    case 'monkey': {
      const c = 0x8a7250, face = 0xc9a088, dk = 0x5a4832;
      legH = 0.3;
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(limb(0.09, 0.3, 0.09, c, sx * 0.13, 0.3, sz * 0.14));
      cbox(L, 0, 0.46, 0, 0.3, 0.34, 0.42, c);
      cbox(L, 0, 0.72, 0.1, 0.26, 0.26, 0.26, c);
      cbox(L, 0, 0.7, 0.24, 0.18, 0.18, 0.06, face);
      for (const s of [-1, 1]) cbox(L, s * 0.16, 0.74, 0.08, 0.06, 0.12, 0.1, face);
      eyes(0.06, 0.74, 0.272);
      for (let k = 0; k < 5; k++) cbox(L, Math.sin(k) * 0.08, 0.42 + k * 0.06, -0.26 - k * 0.1, 0.07, 0.07, 0.14, dk);
      // A pale chest, a brow over its eyes, a little muzzle, and dark hands and feet.
      cbox(L, 0, 0.44, 0.2, 0.22, 0.26, 0.04, 0xcdbba0);
      cbox(L, 0, 0.8, 0.235, 0.2, 0.05, 0.05, dk);
      cbox(L, 0, 0.665, 0.25, 0.13, 0.09, 0.06, face);
      cbox(L, 0, 0.645, 0.275, 0.06, 0.03, 0.02, 0x3a2a24);
      for (const s of [-1, 1]) { cbox(L, s * 0.13, 0.17, 0.14, 0.1, 0.06, 0.12, dk); cbox(L, s * 0.13, 0.17, -0.14, 0.1, 0.06, 0.12, dk); }
      break;
    }
    case 'ostrich': {
      const body = 0x3a332c, neck = 0xd8b89a, plume = 0xf2ece0;
      legH = 0.8;
      parts.push(limb(0.1, 0.8, 0.1, neck, -0.12, 0.8, 0), limb(0.1, 0.8, 0.1, neck, 0.12, 0.8, 0));
      cbox(L, 0, 1.12, 0, 0.56, 0.6, 0.8, body);
      cbox(L, 0, 1.3, -0.32, 0.4, 0.3, 0.3, plume);
      for (const s of [-1, 1]) cbox(L, s * 0.3, 1.12, 0, 0.08, 0.4, 0.5, plume);
      for (let k = 0; k < 5; k++) cbox(L, 0, 1.42 + k * 0.17, 0.3 + k * 0.03, 0.14, 0.2, 0.14, neck);
      cbox(L, 0, 2.3, 0.4, 0.2, 0.18, 0.24, neck);
      cbox(L, 0, 2.26, 0.54, 0.1, 0.08, 0.12, 0xd8a03a);
      eyes(0.09, 2.34, 0.49);
      // Feathery thighs over those long bare legs, wing tips, and lashes over the eyes.
      for (const s of [-1, 1]) {
        cbox(L, s * 0.16, 0.95, 0, 0.22, 0.34, 0.3, body);
        cbox(L, s * 0.31, 0.95, -0.14, 0.1, 0.26, 0.26, plume);
        cbox(L, s * 0.09, 2.42, 0.47, 0.11, 0.03, 0.05, 0x2a2420);
      }
      cbox(L, 0, 1.26, -0.5, 0.3, 0.26, 0.2, plume);
      cbox(L, 0, 2.24, 0.6, 0.11, 0.05, 0.06, 0xb87c28);
      break;
    }
    case 'peacock': {
      const blue = 0x1a5a8a, green = 0x1a7a5a, gold = 0xd8b23a;
      legH = 0.3;
      parts.push(limb(0.05, 0.3, 0.05, 0xb08a4a, -0.07, 0.3, 0), limb(0.05, 0.3, 0.05, 0xb08a4a, 0.07, 0.3, 0));
      cbox(L, 0, 0.52, 0, 0.3, 0.32, 0.46, blue);
      cbox(L, 0, 0.78, 0.18, 0.18, 0.2, 0.2, blue);
      cbox(L, 0, 0.76, 0.3, 0.1, 0.08, 0.08, 0xe8e2d0);
      eyes(0.07, 0.8, 0.272);
      for (let k = 0; k < 3; k++) cbox(L, (k - 1) * 0.05, 0.96, 0.16, 0.02, 0.12, 0.02, blue);
      // The fan: a half circle of green feathers, each with a golden eye.
      for (let k = 0; k < 13; k++) {
        const a = (k - 6) * 0.2, r = 1.0;
        cbox(L, Math.sin(a) * r * 0.92, 0.5 + Math.cos(a) * r, -0.46, 0.2, 0.3, 0.07, k % 2 ? green : 0x2a8a6a);
        cbox(L, Math.sin(a) * r * 0.95, 0.5 + Math.cos(a) * r * 1.02, -0.41, 0.11, 0.12, 0.04, gold);
        for (const u of [0.4, 0.6, 0.78]) cbox(L, Math.sin(a) * r * u, 0.5 + Math.cos(a) * r * u, -0.44, 0.17, 0.22, 0.05, u > 0.6 ? 0x1a7a5a : 0x166a4e);
      }
      // Folded wings at its sides, a white flash by each eye, and the shimmer down its neck.
      for (const s of [-1, 1]) {
        cbox(L, s * 0.16, 0.52, -0.02, 0.06, 0.22, 0.34, 0x16486e);
        cbox(L, s * 0.08, 0.805, 0.255, 0.05, 0.04, 0.03, 0xf2ece0);
      }
      for (let k = 0; k < 3; k++) cbox(L, 0, 0.66 + k * 0.07, 0.17, 0.17 - k * 0.02, 0.05, 0.17, k % 2 ? 0x2a7aa8 : blue);
      cbox(L, 0, 0.98, 0.16, 0.12, 0.03, 0.03, gold);
      break;
    }
    case 'panda': case 'bear': {
      const w = kind === 'bear' ? 0x6b4a2c : 0xf2f0ea, k = kind === 'bear' ? 0x4a3420 : 0x1e1e1e;
      legs4(0.24, 0.38, 0.38, 0.22, k);
      cbox(L, 0, 0.72, 0, 0.78, 0.66, 1.1, w); cbox(L, 0, 0.75, 0.3, 0.8, 0.5, 0.3, k);
      cbox(L, 0, 0.92, 0.72, 0.56, 0.5, 0.42, w);
      cbox(L, -0.2, 1.2, 0.68, 0.14, 0.14, 0.1, k); cbox(L, 0.2, 1.2, 0.68, 0.14, 0.14, 0.1, k);
      cbox(L, -0.14, 0.97, 0.935, 0.14, 0.12, 0.02, k); cbox(L, 0.14, 0.97, 0.935, 0.14, 0.12, 0.02, k);
      cbox(L, -0.14, 0.98, 0.945, 0.04, 0.04, 0.01, 0xffffff); cbox(L, 0.14, 0.98, 0.945, 0.04, 0.04, 0.01, 0xffffff);
      cbox(L, 0, 0.84, 0.95, 0.16, 0.1, 0.06, w); cbox(L, 0, 0.87, 0.985, 0.08, 0.05, 0.02, k);
      // A bear's humped shoulder and claws; a panda's black arms and legs and a stub of a tail.
      cbox(L, 0, 1.04, 0.22, 0.66, 0.2, 0.46, kind === 'bear' ? 0x7a5634 : w);
      for (const s of [-1, 1]) {
        cbox(L, s * 0.3, 0.68, -0.38, 0.16, 0.5, 0.42, kind === 'bear' ? w : k);
        cbox(L, s * 0.3, 0.72, 0.36, 0.15, 0.44, 0.36, kind === 'bear' ? w : k);
        for (let q = 0; q < 3; q++) cbox(L, s * (0.16 + q * 0.07), 0.055, 0.42, 0.04, 0.05, 0.1, kind === 'bear' ? 0xe8dcc0 : 0x3a3a3a);
      }
      cbox(L, 0, 0.6, -0.57, 0.14, 0.14, 0.12, kind === 'bear' ? 0x4a3420 : w);
      cbox(L, 0, 0.95, 0.955, 0.3, 0.1, 0.03, kind === 'bear' ? 0xa8865c : w);   // the muzzle bridge
      // A bear is all one brown, so give it a tan face and ears to tell it apart from its coat.
      if (kind === 'bear') {
        cbox(L, 0, 0.86, 0.98, 0.34, 0.26, 0.06, 0xa8865c);
        cbox(L, 0, 0.9, 1.015, 0.14, 0.09, 0.03, 0x2a1d12);
        for (const s of [-1, 1]) { cbox(L, s * 0.21, 1.21, 0.68, 0.17, 0.17, 0.11, w); cbox(L, s * 0.21, 1.21, 0.735, 0.09, 0.09, 0.02, 0x3a2718); }
        cbox(L, 0, 0.62, 0.84, 0.3, 0.28, 0.1, 0x8a6442);
      }
      break;
    }
    case 'parrot': {
      const red = 0xd8282a, blue = 0x2a5fc8, yel = 0xf2c230;
      legH = 0.12;
      parts.push(limb(0.04, 0.12, 0.04, 0x3a3a3a, -0.06, 0.12, 0), limb(0.04, 0.12, 0.04, 0x3a3a3a, 0.06, 0.12, 0));
      cbox(L, 0, 0.3, 0, 0.22, 0.28, 0.3, red); cbox(L, 0, 0.47, 0.1, 0.18, 0.18, 0.18, red);
      cbox(L, 0, 0.45, 0.22, 0.08, 0.1, 0.08, 0xeae4d4); cbox(L, 0, 0.41, 0.25, 0.06, 0.08, 0.05, 0x2a2a2a);
      eyes(0.06, 0.5, 0.19);
      cbox(L, 0, 0.22, -0.3, 0.08, 0.05, 0.34, blue); cbox(L, 0, 0.23, -0.12, 0.12, 0.08, 0.12, yel);
      // Wings: pivots on the shoulders that flap.
      for (const s of [-1, 1]) {
        const list = []; box(list, s > 0 ? 0 : -0.3, -0.03, -0.18, s > 0 ? 0.3 : 0, 0.03, 0.12, blue); box(list, s > 0 ? 0 : -0.14, -0.035, -0.06, s > 0 ? 0.14 : 0, 0.035, 0.12, yel);
        const key = 'pwing' + s; if (!geoCache.has(key)) geoCache.set(key, mergeBoxes(list));
        const p = new THREE.Group(); p.position.set(s * 0.11, 0.36, 0); parts.push({ p, geo: geoCache.get(key), wing: s });
      }
      // A crest of feathers on its head, white cheeks, and bands of colour down the tail.
      for (let k = 0; k < 3; k++) cbox(L, (k - 1) * 0.05, 0.58 + (k === 1 ? 0.04 : 0), 0.06, 0.03, 0.12, 0.05, k === 1 ? yel : red);
      for (const s of [-1, 1]) { cbox(L, s * 0.085, 0.46, 0.16, 0.025, 0.1, 0.1, 0xeae4d4); cbox(L, s * 0.085, 0.46, 0.16, 0.03, 0.03, 0.11, 0x2a2a2a); }
      cbox(L, 0, 0.225, -0.42, 0.06, 0.04, 0.2, yel);
      cbox(L, 0, 0.34, 0.06, 0.2, 0.1, 0.2, yel);                              // a yellow shoulder patch
      break;
    }
    case 'turtle': {
      const shell = 0x5e6b33, pat = 0x7c8a44, skin = 0x8aa070;
      legH = 0.14;
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(limb(sz > 0 ? 0.32 : 0.2, 0.08, 0.16, skin, sx * 0.32, 0.18, sz * 0.32));
      cbox(L, 0, 0.22, 0, 0.66, 0.16, 0.84, shell); cbox(L, 0, 0.33, 0, 0.5, 0.1, 0.66, pat); cbox(L, 0, 0.4, 0, 0.3, 0.06, 0.4, shell);
      for (let k = 0; k < 3; k++) cbox(L, 0, 0.385, -0.2 + k * 0.2, 0.32, 0.02, 0.02, 0x3c4620);
      cbox(L, 0, 0.12, 0, 0.6, 0.06, 0.78, 0xd2c89a);
      cbox(L, 0, 0.24, 0.52, 0.24, 0.16, 0.24, skin); eyes(0.1, 0.27, 0.645);
      cbox(L, 0, 0.18, -0.48, 0.08, 0.06, 0.14, skin);
      // The shell's plates, drawn as a grid of scutes, and a beak and pale throat on the head.
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) cbox(L, a * 0.17, 0.355, b * 0.22, 0.13, 0.02, 0.17, (a + b) % 2 ? 0x6f7d3c : 0x55622d);
      for (let a = -1; a <= 1; a++) { cbox(L, a * 0.26, 0.3, 0.42, 0.11, 0.02, 0.08, 0x6f7d3c); cbox(L, a * 0.26, 0.3, -0.42, 0.11, 0.02, 0.08, 0x6f7d3c); }
      cbox(L, 0, 0.2, 0.62, 0.14, 0.06, 0.06, 0xd8cc9c);
      cbox(L, 0, 0.3, 0.615, 0.18, 0.05, 0.06, 0x6f7d3c);
      for (const s of [-1, 1]) cbox(L, s * 0.3, 0.2, 0.3, 0.1, 0.03, 0.12, 0xb8c498);
      break;
    }
  }
  // The head and neck as a part of their own, bending at the neck, so a horse can put its head down to graze and a
  // chicken can peck. Animals without a hand-set neck get one found from their shape: the torso is the run of big
  // boxes in the middle, the head is what sticks out in front of it, and the tail is what sticks out behind.
  let headGeo = null, tailGeo = null, tailPivot = null, autoHead = false;
  const NO_SPLIT = { cobra: 1, scorpion: 1, gibbon: 1, turtle: 1 };
  if (!NO_SPLIT[kind] && L.length > 3) {
    const vol = (q) => q.m.elements[0] * q.m.elements[5] * q.m.elements[10];
    const vmax = Math.max(...L.map(vol)), torso = L.filter((q) => vol(q) > vmax * 0.3);
    let z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const q of torso) { const e = q.m.elements; z0 = Math.min(z0, e[14] - e[10] / 2); z1 = Math.max(z1, e[14] + e[10] / 2); y0 = Math.min(y0, e[13] - e[5] / 2); y1 = Math.max(y1, e[13] + e[5] / 2); }
    if (!headPivot) { headPivot = [y0 + (y1 - y0) * 0.6, z1 - 0.04]; autoHead = true; }
    tailPivot = [y0 + (y1 - y0) * 0.7, z0 + 0.02];
    const keep = [], tl = [];
    for (const q of L) { const e = q.m.elements; if (e[14] + e[10] / 2 < z0 + 0.06 && e[13] > y0 - 0.1 && e[10] < (z1 - z0) * 0.8) tl.push({ m: new THREE.Matrix4().makeTranslation(0, -tailPivot[0], -tailPivot[1]).multiply(q.m), color: q.color }); else keep.push(q); }
    if (tl.length) { L.length = 0; L.push(...keep); tailGeo = geoCache.get(kind + ':tail') || mergeBoxes(tl, true); geoCache.set(kind + ':tail', tailGeo); } else tailPivot = null;
  }
  if (headPivot) {
    const [py, pz] = headPivot, keep = [], hl = [];
    for (const q of L) { const e = q.m.elements; if (e[14] >= pz - 0.02 && e[13] >= py - 0.15) hl.push({ m: new THREE.Matrix4().makeTranslation(0, -py, -pz).multiply(q.m), color: q.color }); else keep.push(q); }
    if (hl.length) { L.length = 0; L.push(...keep); headGeo = geoCache.get(kind + ':head') || mergeBoxes(hl, true); geoCache.set(kind + ':head', headGeo); }
  }
  if (!geoCache.has(kind)) geoCache.set(kind, mergeBoxes(L, true));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const g = new THREE.Group(), body = new THREE.Mesh(geoCache.get(kind), mat);
  body.castShadow = true; g.add(body);
  const legs = [], wings = [];
  for (const q of parts) { const m = new THREE.Mesh(q.geo, mat); m.castShadow = true; q.p.add(m); g.add(q.p); if (q.wing) wings.push(q.p); else legs.push(q.p); }
  let head = null;
  if (headGeo) { head = new THREE.Group(); head.rotation.order = 'YXZ'; head.position.set(0, headPivot[0], headPivot[1]); const hm = new THREE.Mesh(headGeo, mat); hm.castShadow = true; head.add(hm); g.add(head); }
  let tail = null;
  if (tailGeo) { tail = new THREE.Group(); tail.rotation.order = 'YXZ'; tail.position.set(0, tailPivot[0], tailPivot[1]); const tm = new THREE.Mesh(tailGeo, mat); tm.castShadow = true; tail.add(tm); g.add(tail); }
  return { g, legs, wings, head, body, mat, tail, autoHead, legH };
}

// ---------- where each animal lives ----------
// Two things decide what you meet: which part of the world you're in, and what the ground is like there. A lion
// belongs around the Mediterranean and the Middle East but not in China; a panda belongs in the bamboo hills of Shu
// and nowhere else; an ibex is only ever up a mountain.
export const GROUND = ['ocean', 'sea', 'lake', 'river', 'beach', 'oasis', 'desert', 'plain', 'forest', 'hill', 'mountain', 'megajungle'];
/// The part of the ancient world each great city stands in.
export const LAND = {
  rome: 'medit', athens: 'medit', olympia: 'medit', delphi: 'medit', carthage: 'africa', atlantis: 'medit',
  jerusalem: 'levant', giza: 'egypt', alexandria: 'egypt', babylon: 'mesopotamia', persepolis: 'persia',
  mohenjoDaro: 'india', angkor: 'seasia', forbiddenCity: 'china', wei: 'china', shu: 'china', wu: 'china',
  greatWall: 'steppe', teotihuacan: 'america',
};
const ALL_LANDS = ['medit', 'africa', 'levant', 'egypt', 'mesopotamia', 'persia', 'india', 'seasia', 'china', 'steppe', 'america'];
/// lands: where in the world · ground: what sort of country · water: only near a river, lake or sea.
export const HOME = {
  lion: { lands: ['medit', 'africa', 'levant', 'egypt', 'mesopotamia', 'persia'], ground: ['desert', 'plain', 'hill', 'oasis'] },
  tiger: { lands: ['india', 'seasia', 'china'], ground: ['forest', 'plain', 'hill'] },
  jaguar: { lands: ['america'], ground: ['forest', 'plain', 'hill'] },
  wolf: { lands: ['medit', 'steppe', 'china', 'persia', 'levant'], ground: ['forest', 'hill', 'mountain', 'plain'] },
  bear: { lands: ['medit', 'steppe', 'china'], ground: ['forest', 'hill', 'mountain'] },
  fox: { lands: ALL_LANDS, ground: ['plain', 'forest', 'hill', 'desert'] },
  boar: { lands: ['medit', 'levant', 'china', 'seasia', 'steppe', 'persia'], ground: ['forest', 'hill', 'plain'] },
  deer: { lands: ['medit', 'levant', 'china', 'steppe', 'persia', 'america'], ground: ['forest', 'plain', 'hill'] },
  aurochs: { lands: ['medit', 'steppe', 'levant'], ground: ['plain', 'forest'] },
  ibex: { lands: ['levant', 'persia', 'medit', 'china', 'egypt'], ground: ['mountain', 'hill'] },
  gazelle: { lands: ['egypt', 'levant', 'mesopotamia', 'persia', 'africa'], ground: ['desert', 'plain', 'oasis'] },
  ostrich: { lands: ['egypt', 'africa', 'levant', 'mesopotamia'], ground: ['desert', 'plain'] },
  camel: { lands: ['egypt', 'africa', 'mesopotamia', 'persia', 'steppe', 'levant'], ground: ['desert', 'oasis', 'plain'] },
  horse: { lands: ['steppe', 'persia', 'china', 'mesopotamia', 'medit'], ground: ['plain', 'hill'] },
  yak: { lands: ['china', 'steppe'], ground: ['mountain', 'hill'] },
  panda: { lands: ['china'], ground: ['forest', 'hill'] },
  elephant: { lands: ['india', 'seasia', 'africa'], ground: ['forest', 'plain', 'hill'] },
  monkey: { lands: ['india', 'seasia', 'china', 'egypt'], ground: ['forest', 'hill'] },
  peacock: { lands: ['india', 'seasia'], ground: ['forest', 'plain'] },
  parrot: { lands: ['america', 'seasia'], ground: ['forest', 'plain'] },
  llama: { lands: ['america'], ground: ['mountain', 'hill', 'plain'] },
  crocodile: { lands: ['egypt', 'india', 'seasia', 'africa'], ground: ['river', 'lake', 'plain', 'beach'], water: true },
  hippo: { lands: ['egypt', 'africa'], ground: ['river', 'lake', 'plain'], water: true },
  turtle: { lands: ALL_LANDS, ground: ['beach'] },
  snowLeopard: { lands: ['china', 'india', 'persia', 'steppe'], ground: ['mountain', 'hill'] },
  leopard: { lands: ['africa', 'india', 'seasia', 'levant', 'persia'], ground: ['forest', 'hill', 'plain'] },
  cheetah: { lands: ['egypt', 'africa', 'persia', 'india', 'mesopotamia'], ground: ['desert', 'plain'] },
  lynx: { lands: ['medit', 'steppe', 'china'], ground: ['forest', 'hill', 'mountain'] },
  hyena: { lands: ['egypt', 'africa', 'levant', 'mesopotamia', 'india', 'persia'], ground: ['desert', 'plain', 'hill'] },
  jackal: { lands: ['egypt', 'levant', 'mesopotamia', 'india', 'persia', 'medit'], ground: ['desert', 'plain', 'oasis', 'hill'] },
  waterBuffalo: { lands: ['india', 'seasia', 'china'], ground: ['river', 'plain', 'lake'] },
  rhino: { lands: ['india', 'seasia'], ground: ['plain', 'forest'] },
  tapir: { lands: ['america'], ground: ['forest', 'river'] },
  coati: { lands: ['america'], ground: ['forest', 'plain'] },
  armadillo: { lands: ['america'], ground: ['plain', 'forest', 'hill'] },
  pangolin: { lands: ['africa', 'india', 'seasia', 'china'], ground: ['forest', 'plain', 'hill'] },
  junglefowl: { lands: ['india', 'seasia', 'china'], ground: ['forest', 'plain', 'hill'] },
  bezoar: { lands: ['persia', 'mesopotamia', 'levant', 'medit'], ground: ['hill', 'mountain'] },
  wildCamel: { lands: ['steppe', 'china', 'persia'], ground: ['desert', 'plain'] },
  guanaco: { lands: ['america'], ground: ['mountain', 'hill', 'plain'] },
  mouflon: { lands: ['medit', 'persia', 'levant'], ground: ['hill', 'mountain'] },
  iguana: { lands: ['america'], ground: ['beach', 'forest'] },
  cobra: { lands: ['egypt', 'india', 'africa'], ground: ['desert', 'plain', 'forest', 'oasis'] },
  scorpion: { lands: ['egypt', 'mesopotamia', 'persia', 'africa', 'levant'], ground: ['desert'] },
  gibbon: { lands: ['seasia', 'china'], ground: ['forest'] },
  redPanda: { lands: ['china', 'india'], ground: ['forest', 'mountain', 'hill'] },
  flamingo: { lands: ['egypt', 'africa', 'medit', 'levant', 'india'], ground: ['lake', 'beach', 'river'], water: true },
  ibis: { lands: ['egypt', 'africa', 'mesopotamia'], ground: ['river', 'plain', 'lake'], water: true },
  crane: { lands: ['china', 'medit', 'steppe', 'persia'], ground: ['plain', 'river', 'lake'], water: true },
  pelican: { lands: ['medit', 'egypt', 'levant', 'india'], ground: ['beach', 'lake', 'river'], water: true },
  toucan: { lands: ['america'], ground: ['forest'] },
};
/// Everything that could turn up on this ground, in this part of the world.
export function wildHere(land, biome, byWater) {
  if (biome === 'megajungle') biome = 'forest';
  const g = GROUND[biome];
  const out = [];
  for (const [kind, h] of Object.entries(HOME)) {
    if (!h.ground.includes(g)) continue;
    if (h.water && !byWater) continue;
    if (land && !h.lands.includes(land)) continue;
    if (!land && !h.lands.includes('medit')) continue;   // out beyond the known cities, keep to the familiar ones
    out.push(kind);
  }
  return out;
}
/// How many turn up together: cats and bears alone, deer and horses in herds.
export const GROUP = {
  tiger: 1, jaguar: 1, lion: 2, wolf: 3, bear: 1, fox: 1, crocodile: 1, hippo: 2, elephant: 2, panda: 1,
  parrot: 3, peacock: 2, ostrich: 2, monkey: 4, turtle: 2, boar: 2, deer: 3, horse: 3, llama: 2,
  aurochs: 2, yak: 2, ibex: 3, gazelle: 4, camel: 2, griffon: 1, duck: 4,
  snowLeopard: 1, leopard: 1, cheetah: 1, lynx: 1, hyena: 3, jackal: 2, waterBuffalo: 3, rhino: 1, tapir: 1, coati: 4, armadillo: 1, pangolin: 1, mouflon: 3, junglefowl: 4, bezoar: 3, wildCamel: 2, guanaco: 3,
  iguana: 2, cobra: 1, scorpion: 2, gibbon: 3, redPanda: 1, flamingo: 6, ibis: 4, crane: 3, pelican: 3, toucan: 2,
};

// ---------- fifty more (December 22, test 41) ----------
// Each where it really lived: the Maya forests, Africa and the lands round the Mediterranean, and Asia.
// size: [width, height, length] in metres (what it bumps into); the picture is made life-size from REAL in game.js.
Object.assign(WILD, {
  // --- the Maya lands ---
  howlerMonkey: { hp: 7, speed: 1.0, fast: 3.6, temper: 'flee', drops: [], name: 'howler monkey', size: [0.4, 0.55, 0.6],
    fact: 'Howler monkeys are the loudest land animals in the Americas: a troop\'s roar carries 5 kilometres through the forest. The Maya drew howler monkey gods as the patrons of writing and art.' },
  spiderMonkey: { hp: 6, speed: 1.2, fast: 4.6, temper: 'flee', drops: [], name: 'spider monkey', size: [0.4, 0.5, 0.5],
    fact: 'A spider monkey\'s tail can hold its whole weight, and has a bare patch underneath that grips like a fingertip. It swings through the trees using its tail as a fifth hand.' },
  ocelot: { hp: 9, speed: 1.5, fast: 4.4, temper: 'fight', bite: 1, drops: [['leather', 1, 1]], name: 'ocelot', size: [0.4, 0.45, 0.9],
    fact: 'Ocelots hunt at night in the forests of Mexico and Central America. Every ocelot\'s pattern of chains and spots is different, and Moche and Maya artists painted them.' },
  puma: { hp: 14, speed: 1.6, fast: 4.8, temper: 'fight', bite: 2, drops: [['leather', 1, 2]], name: 'puma', size: [0.55, 0.7, 1.3],
    fact: 'The puma (or cougar, or mountain lion) has more names than any other animal. It cannot roar, but it can scream, purr and whistle, and it can leap five metres straight up.' },
  peccary: { hp: 9, speed: 1.4, fast: 4.0, temper: 'fight', bite: 1, drops: [['rawPork', 1, 2], ['leather', 0, 1]], name: 'collared peccary', size: [0.45, 0.5, 0.9],
    fact: 'Peccaries look like pigs, but they are only distant cousins. A herd keeps together by smell: each peccary has a scent gland on its back, and they rub against each other to share it.' },
  tamandua: { hp: 7, speed: 0.9, fast: 2.6, temper: 'flee', drops: [], name: 'tamandua', size: [0.35, 0.4, 0.8],
    fact: 'The tamandua is a small anteater that lives in the trees. It has no teeth at all: it licks up ants and termites with a sticky tongue 40 centimetres long.' },
  opossum: { hp: 4, speed: 1.0, fast: 2.8, temper: 'flee', drops: [], name: 'opossum', size: [0.3, 0.25, 0.6],
    fact: 'The opossum is the only pouched animal (a marsupial, like a kangaroo) north of Mexico. Its babies ride on its back, and it can shrug off the bite of a rattlesnake.' },
  skunk: { hp: 4, speed: 0.9, fast: 2.6, temper: 'flee', drops: [], name: 'spotted skunk', size: [0.25, 0.25, 0.5],
    fact: 'Before a spotted skunk sprays, it does a handstand on its front paws as a warning. The spray can hit you from three metres away, and the smell lasts for days.' },
  agouti: { hp: 4, speed: 1.4, fast: 4.8, temper: 'flee', drops: [], name: 'agouti', size: [0.3, 0.35, 0.55],
    fact: 'Agoutis bury seeds to eat later, and forget some of them. Those seeds grow into trees: agoutis plant whole forests without meaning to.' },
  boa: { hp: 8, speed: 0.6, fast: 1.8, temper: 'fight', bite: 1, drops: [['leather', 1, 1]], name: 'boa constrictor', size: [0.3, 0.3, 2.0],
    fact: 'A boa constrictor has no venom. It wraps itself round its prey and squeezes. Boas can grow longer than a grown-up is tall.' },
  rattlesnake: { hp: 4, speed: 0.6, fast: 1.8, temper: 'fight', bite: 2, drops: [], name: 'rattlesnake', size: [0.25, 0.3, 1.2],
    fact: 'A rattlesnake shakes the rattle on its tail to say "stay away". The rattle is made of hollow rings, and it grows a new one each time the snake sheds its skin.' },
  quetzal: { hp: 3, speed: 1.0, fast: 6.0, temper: 'fly', drops: [['quetzalFeather', 1, 2]], name: 'resplendent quetzal', size: [0.25, 0.35, 0.4],
    fact: 'The quetzal\'s long green tail feathers were worth more than gold to the Maya and the Aztecs. Only rulers could wear them, and killing a quetzal was forbidden: hunters caught the birds, took a few feathers and let them go.' },
  harpyEagle: { hp: 12, speed: 1.2, fast: 6.5, temper: 'fly', drops: [['whiteFeather', 1, 2]], name: 'harpy eagle', size: [0.6, 0.9, 0.8],
    fact: 'The harpy eagle is one of the strongest eagles in the world. Its talons are as long as a bear\'s claws, and it snatches monkeys and sloths right out of the trees.' },
  turkey: { hp: 6, speed: 1.4, fast: 4.6, temper: 'flee', drops: [['rawChicken', 1, 2], ['blueFeather', 0, 1]], name: 'ocellated turkey', size: [0.4, 0.7, 0.8],
    fact: 'The ocellated turkey lives only in the Yucatán. Its tail feathers have eye spots like a peacock\'s. The Maya kept turkeys, the only farm bird of the Americas.' },
  kingVulture: { hp: 6, speed: 1.0, fast: 5.5, temper: 'fly', drops: [['whiteFeather', 1, 2]], name: 'king vulture', size: [0.5, 0.7, 0.7],
    fact: 'The king vulture has a bright orange, purple and yellow head. The Maya drew it in their books as a messenger between people and the gods.' },
  // --- Africa, Egypt and the lands round the Mediterranean ---
  giraffe: { hp: 24, speed: 1.2, fast: 4.6, temper: 'flee', drops: [['leather', 1, 3]], name: 'giraffe', size: [0.9, 1.8, 1.8],
    fact: 'The giraffe is the tallest animal there is, up to 5.5 metres. Julius Caesar brought the first giraffe to Rome in 46 BC, and the Romans thought it was a cross between a camel and a leopard: a "camelopard".' },
  zebra: { hp: 12, speed: 1.5, fast: 5.8, temper: 'flee', drops: [['leather', 1, 2]], name: 'zebra', size: [0.6, 0.85, 1.5],
    fact: 'Every zebra\'s stripes are different. When a herd runs, all the stripes together make it hard for a lion to pick out one zebra. Romans called it the "horse-tiger".' },
  baboon: { hp: 10, speed: 1.5, fast: 4.6, temper: 'fight', bite: 2, drops: [], name: 'hamadryas baboon', size: [0.45, 0.6, 0.8],
    fact: 'Egyptians kept sacred baboons in their temples and showed Thoth, god of writing, as a baboon. Baboons bark at the rising sun, so people believed they greeted the sun god every morning.' },
  porcupine: { hp: 7, speed: 0.8, fast: 2.4, temper: 'flee', drops: [['porcupineQuill', 1, 3]], name: 'crested porcupine', size: [0.4, 0.4, 0.7],
    fact: 'The crested porcupine lives in Italy, North Africa and the Middle East. Its quills come out easily and stick in whatever touches them, but it cannot shoot them.' },
  honeyBadger: { hp: 12, speed: 1.3, fast: 3.8, temper: 'fight', bite: 2, drops: [['leather', 1, 1]], name: 'honey badger', size: [0.35, 0.3, 0.75],
    fact: 'The honey badger is said to be the bravest animal there is. Its skin is so thick and loose that it can twist round inside it and bite back, and it raids bees\' nests for honey.' },
  onager: { hp: 12, speed: 1.6, fast: 6.0, temper: 'flee', drops: [['leather', 1, 2]], name: 'onager', size: [0.55, 0.8, 1.3],
    fact: 'The onager is the wild ass of Persia and Mesopotamia. The Sumerians crossed it with donkeys to make strong animals that pulled their war wagons, 4,500 years ago.' },
  oryx: { hp: 12, speed: 1.6, fast: 5.6, temper: 'fight', bite: 2, drops: [['goatMeat', 1, 2], ['leather', 1, 1]], name: 'Arabian oryx', size: [0.5, 0.75, 1.2],
    fact: 'Seen from the side, the Arabian oryx\'s two long straight horns look like one, and some say that is where the story of the unicorn began. It can go for weeks without drinking.' },
  caracal: { hp: 9, speed: 1.6, fast: 5.0, temper: 'fight', bite: 1, drops: [['leather', 1, 1]], name: 'caracal', size: [0.4, 0.5, 0.9],
    fact: 'A caracal can leap three metres into the air and knock a bird out of the sky with its paw. Persian and Indian kings trained them to hunt birds.' },
  hedgehog: { hp: 3, speed: 0.7, fast: 1.6, temper: 'flee', drops: [], name: 'hedgehog', size: [0.25, 0.2, 0.3],
    fact: 'A hedgehog has about 6,000 spines, and rolls up into a prickly ball when it is scared. It snuffles and grunts like a tiny pig as it hunts for beetles and worms at night.' },
  hare: { hp: 3, speed: 1.6, fast: 6.4, temper: 'flee', drops: [['rawChicken', 1, 1], ['leather', 0, 1]], name: 'hare', size: [0.3, 0.35, 0.55],
    fact: 'Hares do not hide in burrows like rabbits: they trust their speed, up to 70 km an hour, and zigzag to throw off a fox. Aesop told the fable of the hare and the tortoise.' },
  beaver: { hp: 8, speed: 0.8, fast: 2.2, temper: 'flee', drops: [['leather', 1, 1]], name: 'beaver', size: [0.4, 0.35, 0.9], swims: true,
    fact: 'Beavers lived in rivers across Europe and Asia in ancient times. They fell trees with their teeth to build dams and lodges, and slap their flat tails on the water to warn each other.' },
  bison: { hp: 26, speed: 1.1, fast: 4.0, temper: 'fight', bite: 2, push: 8, drops: [['rawBeef', 2, 3], ['leather', 1, 2]], name: 'wisent', size: [0.95, 1.2, 2.0],
    fact: 'The wisent is the European bison, the heaviest land animal of Europe. Cave painters drew it 17,000 years ago, and it still lives in the forests of Poland.' },
  vulture: { hp: 6, speed: 1.0, fast: 5.5, temper: 'fly', drops: [['whiteFeather', 1, 2]], name: 'Egyptian vulture', size: [0.4, 0.6, 0.6],
    fact: 'The Egyptian vulture uses tools: it drops stones on ostrich eggs to crack them. The hieroglyph for the letter "a" was a vulture, and the goddess Nekhbet wore a vulture crown.' },
  eagle: { hp: 9, speed: 1.2, fast: 6.5, temper: 'fly', drops: [['whiteFeather', 1, 2], ['yellowFeather', 0, 1]], name: 'golden eagle', size: [0.5, 0.8, 0.8],
    fact: 'The eagle was the bird of Zeus, and every Roman legion marched behind a golden eagle on a pole, the aquila. Losing it was the greatest shame a legion could suffer.' },
  owl: { hp: 3, speed: 1.0, fast: 5.0, temper: 'fly', drops: [['whiteFeather', 1, 1]], name: 'little owl', size: [0.25, 0.3, 0.25],
    fact: 'The little owl was the bird of Athena, and Athens put it on its silver coins, the "owls". An owl can turn its head three quarters of the way round, and flies without a sound.' },
  stork: { hp: 5, speed: 1.0, fast: 5.5, temper: 'fly', drops: [['whiteFeather', 1, 2]], name: 'white stork', size: [0.4, 1.0, 0.7],
    fact: 'White storks fly thousands of kilometres every year between Europe and Africa. They have no voice: they talk by clattering their beaks.' },
  tortoise: { hp: 10, speed: 0.25, fast: 0.4, temper: 'flee', drops: [], name: 'Greek tortoise', size: [0.35, 0.2, 0.4],
    fact: 'Tortoises can live for more than 100 years. The Greeks made the first lyres from tortoise shells: the god Hermes made one as a baby, the story goes.' },
  monitor: { hp: 9, speed: 1.0, fast: 3.6, temper: 'fight', bite: 1, drops: [['leather', 1, 1]], name: 'Nile monitor', size: [0.35, 0.3, 1.8], swims: true,
    fact: 'The Nile monitor is Africa\'s biggest lizard. It swims well, raids crocodile nests for eggs, and lashes its tail like a whip.' },
  chameleon: { hp: 2, speed: 0.3, fast: 0.6, temper: 'flee', drops: [], name: 'chameleon', size: [0.15, 0.2, 0.3],
    fact: 'A chameleon changes colour, moves each eye on its own, and shoots out a sticky tongue longer than its body in a fraction of a second. Aristotle wrote about the chameleons of Egypt.' },
  monkSeal: { hp: 12, speed: 0.6, fast: 2.0, temper: 'sea', drops: [], name: 'monk seal', size: [0.7, 0.5, 2.2], swims: true,
    fact: 'Mediterranean monk seals once lay on every beach of the Greek world. In Homer, the sea god Proteus herded seals, and the city of Phocaea put a seal on its coins.' },
  // --- Asia ---
  orangutan: { hp: 14, speed: 0.9, fast: 2.8, temper: 'flee', drops: [], name: 'orangutan', size: [0.6, 0.9, 0.6],
    fact: 'Orangutan means "person of the forest". Orangutans build a fresh nest of branches every night, and hold big leaves over their heads as umbrellas when it rains.' },
  slothBear: { hp: 18, speed: 1.1, fast: 3.6, temper: 'fight', bite: 2, drops: [['leather', 1, 2]], name: 'sloth bear', size: [0.7, 0.8, 1.4],
    fact: 'The sloth bear of India blows away the dust from a termite nest and sucks up the termites like a vacuum cleaner, so loudly you can hear it 100 metres away. Mothers carry their cubs on their backs.' },
  mongoose: { hp: 5, speed: 1.6, fast: 4.6, temper: 'fight', bite: 1, drops: [], name: 'mongoose', size: [0.25, 0.25, 0.55],
    fact: 'A mongoose is quick enough to fight a cobra and win. The Egyptians honoured the mongoose for killing snakes and made mummies of them.' },
  blackbuck: { hp: 7, speed: 1.8, fast: 6.8, temper: 'flee', drops: [['venison', 1, 2], ['leather', 0, 1]], name: 'blackbuck', size: [0.4, 0.75, 1.1],
    fact: 'The blackbuck is one of the fastest animals of India. The males are black and white with spiral horns, the females tan with none. In old Indian stories it pulls the chariot of the moon.' },
  takin: { hp: 20, speed: 1.0, fast: 3.6, temper: 'fight', bite: 2, push: 7, drops: [['rawBeef', 1, 2], ['wool', 1, 2]], name: 'golden takin', size: [0.8, 1.1, 1.8],
    fact: 'The golden takin lives in the mountains of China. Its shining golden coat may have started the Greek story of the Golden Fleece that Jason sailed to find.' },
  saiga: { hp: 7, speed: 1.6, fast: 6.0, temper: 'flee', drops: [['venison', 1, 1], ['leather', 0, 1]], name: 'saiga', size: [0.4, 0.75, 1.2],
    fact: 'The saiga of the steppes has a big floppy nose that cleans the dust out of the air it breathes in summer, and warms the freezing air in winter.' },
  marmot: { hp: 4, speed: 1.0, fast: 3.4, temper: 'flee', drops: [['leather', 0, 1]], name: 'marmot', size: [0.3, 0.3, 0.55],
    fact: 'Marmots live in burrows and whistle a warning when an eagle or a fox comes near. Herodotus wrote of "gold-digging ants" in the mountains of Asia: they may really have been marmots, throwing up gold dust as they dug.' },
  slowLoris: { hp: 3, speed: 0.3, fast: 0.8, temper: 'flee', drops: [], name: 'slow loris', size: [0.2, 0.2, 0.3],
    fact: 'The slow loris is the only venomous primate: it licks venom from patches on its elbows. When it is scared it lifts its arms over its head, which may make it look like a cobra.' },
  komodo: { hp: 22, speed: 0.9, fast: 3.6, temper: 'fight', bite: 3, drops: [['leather', 1, 2]], name: 'Komodo dragon', size: [0.6, 0.45, 2.6],
    fact: 'The Komodo dragon of Indonesia is the biggest lizard in the world, up to 3 metres long. Its bite is venomous, and it can smell food from 10 kilometres away with its forked tongue.' },
  muntjac: { hp: 5, speed: 1.4, fast: 5.0, temper: 'flee', drops: [['venison', 1, 1]], name: 'muntjac', size: [0.35, 0.5, 0.8],
    fact: 'The muntjac is called the barking deer, because it barks like a dog when it is alarmed, sometimes for an hour. The males have little tusks as well as short antlers.' },
  fruitBat: { hp: 3, speed: 1.0, fast: 6.0, temper: 'fly', drops: [], name: 'fruit bat', size: [0.3, 0.25, 0.3],
    fact: 'Fruit bats sleep hanging upside down all day and fly out at night to eat fruit. They drop the seeds far away, so new trees grow: whole forests depend on them.' },
  cloudedLeopard: { hp: 12, speed: 1.5, fast: 4.4, temper: 'fight', bite: 2, drops: [['leather', 1, 1]], name: 'clouded leopard', size: [0.45, 0.5, 1.1],
    fact: 'The clouded leopard has the longest fangs, for its size, of any cat alive. It can climb down a tree head first and hang upside down from a branch by its back feet.' },
});
const SEA = ['medit', 'africa', 'levant', 'egypt'];
Object.assign(HOME, {
  howlerMonkey: { lands: ['america'], ground: ['forest'] }, spiderMonkey: { lands: ['america'], ground: ['forest'] },
  ocelot: { lands: ['america'], ground: ['forest', 'plain'] }, puma: { lands: ['america'], ground: ['forest', 'hill', 'mountain', 'plain'] },
  peccary: { lands: ['america'], ground: ['forest', 'plain', 'hill'] }, tamandua: { lands: ['america'], ground: ['forest'] },
  opossum: { lands: ['america'], ground: ['forest', 'plain'] }, skunk: { lands: ['america'], ground: ['plain', 'forest', 'hill'] },
  agouti: { lands: ['america'], ground: ['forest'] }, boa: { lands: ['america'], ground: ['forest', 'river'] },
  rattlesnake: { lands: ['america'], ground: ['plain', 'hill', 'desert'] }, quetzal: { lands: ['america'], ground: ['forest', 'mountain'] },
  harpyEagle: { lands: ['america'], ground: ['forest'] }, turkey: { lands: ['america'], ground: ['forest', 'plain'] },
  kingVulture: { lands: ['america'], ground: ['forest', 'plain'] },
  giraffe: { lands: ['africa'], ground: ['plain', 'desert'] }, zebra: { lands: ['africa'], ground: ['plain'] },
  baboon: { lands: ['egypt', 'africa'], ground: ['hill', 'desert', 'plain', 'oasis'] },
  porcupine: { lands: ['medit', 'africa', 'levant', 'india', 'persia'], ground: ['hill', 'forest', 'plain'] },
  honeyBadger: { lands: ['africa', 'levant', 'india', 'persia', 'mesopotamia'], ground: ['plain', 'desert', 'forest', 'hill'] },
  onager: { lands: ['mesopotamia', 'persia', 'levant', 'india'], ground: ['desert', 'plain'] },
  oryx: { lands: ['egypt', 'levant', 'mesopotamia'], ground: ['desert'] },
  caracal: { lands: ['egypt', 'africa', 'levant', 'persia', 'india'], ground: ['desert', 'plain', 'hill'] },
  hedgehog: { lands: ['medit', 'egypt', 'levant', 'persia', 'steppe', 'mesopotamia'], ground: ['plain', 'forest', 'hill', 'desert'] },
  hare: { lands: ['medit', 'egypt', 'levant', 'steppe', 'persia', 'china', 'mesopotamia'], ground: ['plain', 'hill', 'desert'] },
  beaver: { lands: ['medit', 'steppe', 'china'], ground: ['river', 'lake', 'forest'], water: true },
  bison: { lands: ['steppe', 'medit'], ground: ['forest', 'plain'] },
  vulture: { lands: ['egypt', 'levant', 'medit', 'persia', 'india', 'africa'], ground: ['hill', 'mountain', 'desert', 'plain'] },
  eagle: { lands: ['medit', 'steppe', 'persia', 'levant', 'china'], ground: ['mountain', 'hill'] },
  owl: { lands: ['medit', 'levant', 'egypt', 'persia', 'mesopotamia'], ground: ['plain', 'hill', 'forest'] },
  stork: { lands: ['medit', 'egypt', 'levant', 'mesopotamia', 'persia'], ground: ['plain', 'river', 'lake'], water: true },
  tortoise: { lands: ['medit', 'levant', 'persia', 'africa'], ground: ['plain', 'hill', 'forest'] },
  monitor: { lands: ['egypt', 'africa'], ground: ['river', 'lake', 'plain'], water: true },
  chameleon: { lands: ['egypt', 'levant', 'india', 'africa'], ground: ['forest', 'plain', 'oasis'] },
  monkSeal: { lands: SEA, ground: ['beach'] },
  orangutan: { lands: ['seasia'], ground: ['forest'] }, slothBear: { lands: ['india'], ground: ['forest', 'plain', 'hill'] },
  mongoose: { lands: ['india', 'egypt', 'levant'], ground: ['plain', 'forest', 'oasis', 'hill'] },
  blackbuck: { lands: ['india'], ground: ['plain'] }, takin: { lands: ['china'], ground: ['mountain', 'forest', 'hill'] },
  saiga: { lands: ['steppe'], ground: ['plain', 'desert'] }, marmot: { lands: ['steppe', 'china', 'persia'], ground: ['mountain', 'hill', 'plain'] },
  slowLoris: { lands: ['seasia', 'india'], ground: ['forest'] }, komodo: { lands: ['seasia'], ground: ['forest', 'plain', 'beach'] },
  muntjac: { lands: ['china', 'seasia', 'india'], ground: ['forest', 'hill'] }, fruitBat: { lands: ['india', 'seasia', 'egypt', 'china'], ground: ['forest', 'plain', 'oasis'] },
  cloudedLeopard: { lands: ['seasia', 'china', 'india'], ground: ['forest', 'hill'] },
});
Object.assign(GROUP, {
  howlerMonkey: 4, spiderMonkey: 4, ocelot: 1, puma: 1, peccary: 5, tamandua: 1, opossum: 1, skunk: 1, agouti: 2, boa: 1, rattlesnake: 1,
  quetzal: 2, harpyEagle: 1, turkey: 4, kingVulture: 2, giraffe: 3, zebra: 5, baboon: 5, porcupine: 1, honeyBadger: 1, onager: 4, oryx: 4,
  caracal: 1, hedgehog: 1, hare: 2, beaver: 2, bison: 4, vulture: 2, eagle: 1, owl: 1, stork: 4, tortoise: 1, monitor: 1, chameleon: 1, monkSeal: 3,
  orangutan: 1, slothBear: 1, mongoose: 3, blackbuck: 5, takin: 4, saiga: 6, marmot: 4, slowLoris: 1, komodo: 1, muntjac: 1, fruitBat: 4, cloudedLeopard: 1,
});
Object.assign(HABIT, {
  howlerMonkey: 'rest', spiderMonkey: 'rest', ocelot: 'rest', puma: 'rest', peccary: 'root', tamandua: 'root', opossum: 'root', skunk: 'root', agouti: 'graze',
  turkey: 'peck', quetzal: 'fly', harpyEagle: 'fly', kingVulture: 'fly', vulture: 'fly', eagle: 'fly', owl: 'fly', fruitBat: 'fly', stork: 'wade',
  giraffe: 'graze', zebra: 'graze', onager: 'graze', oryx: 'graze', bison: 'graze', takin: 'graze', saiga: 'graze', blackbuck: 'graze', muntjac: 'graze', marmot: 'graze',
  baboon: 'root', porcupine: 'root', honeyBadger: 'root', hedgehog: 'root', hare: 'graze', mongoose: 'root', slothBear: 'root', tortoise: 'graze',
  caracal: 'rest', cloudedLeopard: 'rest', orangutan: 'rest', slowLoris: 'rest', komodo: 'rest', chameleon: 'rest', boa: 'rest', rattlesnake: 'rest', monitor: 'swim', beaver: 'swim', monkSeal: 'swim',
});

// How high each kind's back is off the ground, in metres: game.js draws each animal at its real size (`lifeSize`).
export const REAL = {
  sheep: 0.8, cow: 1.4, pig: 0.8, chicken: 0.35, duck: 0.28, goat: 0.75, tiger: 1.0, jaguar: 0.72, boar: 0.85, crocodile: 0.45, deer: 1.2, panda: 0.8, llama: 1.15,
  parrot: 0.3, lion: 1.15, wolf: 0.8, bear: 1.2, aurochs: 1.75, ibex: 0.95, gazelle: 0.7, hippo: 1.5, monkey: 0.5, peacock: 0.5, fox: 0.42, pangolin: 0.3,
  junglefowl: 0.32, bezoar: 0.8, guanaco: 1.15, snowLeopard: 0.62, leopard: 0.68, cheetah: 0.85, lynx: 0.65, hyena: 0.8, jackal: 0.45, waterBuffalo: 1.6,
  rhino: 1.8, tapir: 1.0, coati: 0.3, armadillo: 0.25, mouflon: 0.75, iguana: 0.2, scorpion: 0.12, gibbon: 0.62, redPanda: 0.3, flamingo: 1.0, ibis: 0.55,
  crane: 1.1, pelican: 0.75, toucan: 0.28,
  howlerMonkey: 0.55, spiderMonkey: 0.6, ocelot: 0.45, puma: 0.7, peccary: 0.5, tamandua: 0.35, opossum: 0.25, skunk: 0.2, agouti: 0.35, quetzal: 0.25,
  harpyEagle: 0.6, turkey: 0.6, kingVulture: 0.5, giraffe: 3.0, zebra: 1.3, baboon: 0.65, porcupine: 0.5, honeyBadger: 0.3, onager: 1.25, oryx: 1.0,
  caracal: 0.48, hedgehog: 0.2, hare: 0.4, beaver: 0.35, bison: 1.9, vulture: 0.45, eagle: 0.55, owl: 0.22, stork: 1.0, tortoise: 0.22, monitor: 0.3,
  chameleon: 0.18, orangutan: 1.0, slothBear: 0.85, mongoose: 0.22, blackbuck: 0.8, takin: 1.2, saiga: 0.75, marmot: 0.3, slowLoris: 0.2, komodo: 0.45,
  muntjac: 0.55, fruitBat: 0.25, cloudedLeopard: 0.5,
};
