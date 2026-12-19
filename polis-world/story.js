// Polis World 2: the story (December 13), the people you meet on the roads, and the famous people in the cities.
//
// THE STORY. You choose where your village stood. On the night before the game begins, soldiers of the nearest empire
// burned it and marched most of its people away as captives. You hid, and in the morning you walk out into the ashes.
//   1. Search the ruins: a clue tells you who did it.
//   2. Find the one who escaped: a neighbour hiding nearby, who tells you where the captives were taken.
//   3. Find the soldiers' camp on the road towards the empire's city.
//   4. Free the captives: pay the captain their ransom, bring the ruler's pardon, or creep in at night while the
//      guards sleep.
//   5. Rebuild your village: build again near your camp, with enough people to fill it.
// All of it is plain data here; the game (game.js, "the story") builds the ruins and the camp and runs the steps.

/// Who burned your village: the nearest of these cities to it. [the empire, its soldiers, the sign they left, the
/// captain's name, what the captives were taken for]
export const EMPIRES = {
  rome: ['Rome', 'Roman legionaries', 'a broken shield painted with the eagle of Rome', 'Centurion Marcus', 'to build roads for Rome'],
  carthage: ['Carthage', 'Carthaginian soldiers', 'a bronze helmet with the sign of the goddess Tanit', 'Captain Hanno', 'to row in the galleys of Carthage'],
  athens: ['Athens', 'Athenian hoplites', 'a round shield painted with an owl, the bird of Athena', 'Strategos Nikias', 'to dig silver in the mines of Laurion'],
  persepolis: ['Persia', 'Persian Immortals', 'a wicker shield and a spear with a silver pomegranate on its end', 'Captain Artabazus', "to build the King of Kings' palaces"],
  babylon: ['Babylon', 'Babylonian soldiers', 'a clay tablet stamped with the dragon of Marduk', 'Captain Nabu-zer', 'to bake bricks for the walls of Babylon'],
  alexandria: ['Egypt', "Pharaoh's charioteers", 'the broken wheel of an Egyptian chariot', 'Captain Ahmose', "to work on Pharaoh's monuments"],
  memphis: ['Egypt', "Pharaoh's charioteers", 'the broken wheel of an Egyptian chariot', 'Captain Ahmose', "to work on Pharaoh's monuments"],
  thebes: ['Egypt', "Pharaoh's charioteers", 'the broken wheel of an Egyptian chariot', 'Captain Ahmose', "to work on Pharaoh's monuments"],
  giza: ['Egypt', "Pharaoh's charioteers", 'the broken wheel of an Egyptian chariot', 'Captain Ahmose', 'to haul stone for the pyramids'],
  wei: ['Wei', 'soldiers of Wei', 'a black banner with the sign of Wei', 'General Xiahou', 'to build the walls of Wei'],
  shu: ['Shu', 'soldiers of Shu', 'a green banner with the sign of Shu', 'General Wei Yan', 'to work in the salt wells of Shu'],
  wu: ['Wu', 'soldiers of Wu', 'a red banner with the sign of Wu', 'General Lü Meng', 'to build warships for Wu'],
  forbiddenCity: ['the Ming Empire', 'Ming soldiers', 'a yellow banner with a dragon on it', 'Commander Zhang', 'to build the Forbidden City'],
  angkor: ['the Khmer Empire', 'Khmer warriors', "an elephant's harness with the sign of the Khmer king", 'Captain Jaya', 'to carve the stones of Angkor'],
  teotihuacan: ['Teotihuacan', 'warriors of Teotihuacan', 'an obsidian dart and a feather of the Feathered Serpent', 'Captain Ocelot', 'to build the pyramids of Teotihuacan'],
  tikal: ['Tikal', 'warriors of Tikal', 'a jade bead and a spear with a jaguar painted on it', 'Captain Balam', 'to build the temples of Tikal'],
  chichenItza: ['Chichén Itzá', 'warriors of Chichén Itzá', 'a shield painted with a feathered serpent', 'Captain Kukul', 'to haul stone for the pyramid of Kukulcán'],
};

/// Your village's name, chosen by where in the world it stood (the land, from geo.js PARTS).
export const VILLAGE_NAMES = {
  mediterranean: ['Alba', 'Lavinia', 'Gabii', 'Corioli', 'Aricia', 'Thera', 'Melos', 'Velia', 'Tiryns', 'Pylos'],
  egypt: ['Nekhen', 'Abydos', 'Badari', 'Elkab', 'Naqada', 'Buto', 'Tanis', 'Hierakon'],
  asia: ['Banpo', 'Jiahu', 'Taosi', 'Hemudu', 'Erlitou', 'Sanxing', 'Liyang', 'Mengzi'],
  yucatan: ['Ek Balam', 'Cobá', 'Izamal', 'Mayapán', 'Dzibil', 'Xcaret', 'Kabah', 'Sayil'],
};

/// The one who escaped, and the three who were taken.
export const NEIGHBOURS = ['Ada', 'Tobi', 'Mira', 'Kofi', 'Lena', 'Otto', 'Suri', 'Pell', 'Nia', 'Brann', 'Ilsa', 'Rufus', 'Yara', 'Teo'];

export const STEPS = ['ruins', 'survivor', 'camp', 'free', 'rebuild', 'shelter', 'farm', 'jobs', 'stores', 'market', 'walls', 'capital', 'city', 'done'];
/// What the HUD says you should do now.
export function goalText(st) {
  const n = st.captives ? st.captives.length - (st.freed || 0) : 3;
  return {
    ruins: `Search the ruins of ${st.village}`,
    survivor: `Find who escaped from ${st.village}`,
    camp: `Find the soldiers' camp of ${st.empireName}`,
    free: `Free the captives (${n} still held)`,
    rebuild: `Rebuild ${st.village}: ${Math.min(st.built || 0, REBUILD_BLOCKS)}/${REBUILD_BLOCKS} blocks, ${Math.min(st.people || 0, REBUILD_PEOPLE)}/${REBUILD_PEOPLE} villagers`,
    shelter: `A roof for everyone: ${st.homes || 0}/${st.people || 0} homes`,
    farm: `Plant the first fields of ${st.village}`,
    jobs: `Give your people work: ${Math.min(st.jobs || 0, CITY_JOBS)}/${CITY_JOBS} workplaces`,
    stores: `A well and a granary: ${st.well ? '✓' : '·'} well, ${st.granary ? '✓' : '·'} granary`,
    market: `Build a market for ${st.village}`,
    walls: `Build walls round ${st.village} (or a fort)`,
    capital: `Build the capital of ${st.village}`,
    city: `Grow into a city: ${Math.min(st.people || 0, CITY_PEOPLE)}/${CITY_PEOPLE} people`,
    done: `The city of ${st.village}`,
  }[STEPS[st.step]] || '';
}
export const REBUILD_BLOCKS = 80, REBUILD_PEOPLE = 6;
export const CITY_JOBS = 4, CITY_PEOPLE = 12;

// ---------- building the city (December 19) ----------
// After the village is rebuilt, the story goes on: chapter by chapter it walks you through turning it into a city,
// the way real cities grew. Each chapter's card says what to do and how, and a little of the history.
const HOW = 'Talk to one of your villagers (X), choose "I have orders for you", then "Build something…", and pick it from the list. Or type it to them, like';
export const CHAPTERS = {
  shelter: (st) => ['A roof over every head', `First, everyone in ${st.village} needs somewhere to sleep. Your villagers build their own little shelters as soon as they arrive: you only need to make sure they aren't busy following you around. (If one is, give them the order "Go back to your job".)\n\nThe first villages, about 10,000 years ago, were just a few round huts of mud, reeds and wood, built by the families who lived in them.`],
  farm: (st) => ['The first fields', `People can't live in one place unless they can grow food there. A villager will clear ground and make a farm for ${st.village}, with rows of wheat, barley and maize and a channel of water through the middle. ${HOW} "build a farm".\n\nFarming is what made towns and cities possible at all: once people could grow more food than they needed, some of them could become builders, potters and smiths instead of farmers.`],
  jobs: (st) => ['Work for everyone', `A city needs people who do different jobs. Give ${CITY_JOBS} of your villagers a job (talk to them and ask "Could you do a different job?"), and each will build a workplace: a forge, a quarry, a wood, a bakery, a sheep pen…\n\nIn the first cities, like Uruk in Sumer 5,000 years ago, there were bakers, brewers, potters, weavers, smiths and scribes, all trading what they made.`],
  stores: (st) => ['Water and grain', `A growing town must never run out of water or food. Build a well, and a granary to keep the harvest dry and safe from mice. ${HOW} "build a well" and "build a granary".\n\nIn Egypt, the pharaohs filled huge granaries in good years, so there was bread when the Nile flood failed. The story of Joseph is about exactly that.`],
  market: (st) => ['A market', `Now ${st.village} needs a market, where people come to buy and sell. ${HOW} "build a market".\n\nThe Greeks called their market square the agora and the Romans the forum. It wasn't only for shopping: people met friends there, heard the news, argued about politics and watched trials.`],
  walls: (st) => ['Walls', `A rich town needs protecting. Build a wall of logs right round ${st.village}, with a gate on every side, or a stone fort. ${HOW} "build walls" or "build a fort".\n\nAlmost every ancient city had walls. The walls of Babylon were so wide that a chariot could drive along the top, and the walls of Uruk, the oldest city of all, were said to have been built by King Gilgamesh himself.`],
  capital: (st) => ['The capital', `Every great city has one building that is its heart: a temple, a palace, a forum. Build the capital of ${st.village}: ask a villager to build "The capital of the village" (it's in their list of buildings), and pick its style, or one of your own designs.\n\nThe Parthenon in Athens, the Pantheon in Rome, the temples of Karnak, the pyramids of Tikal and the Forbidden City in Beijing were each built to show how great their city was.`],
  city: (st) => ['From a village to a city', `${st.village} has everything a city needs, except people! Grow it to ${CITY_PEOPLE} people: refugees come to live in a place with work, food and walls. Look out for them on the roads, and feed them so they join you.\n\nThe first cities grew because people moved in from the countryside to find work, safety and a better life. They still do: today more than half the people in the world live in cities.`],
};
/// How much each captive's freedom costs, in obols (shown to the player in the empire's own money).
export const RANSOM = 40;

// ---------- the people of the roads ----------
// Between the cities you meet travellers going about their lives: a wandering traveller full of news, a refugee
// looking for somewhere to live, a pedlar with a pack of goods, a hunter, and now and then a barbarian raider.
export const WANDERER_KINDS = { traveller: 3, trader: 2, hunter: 2, refugee: 2, barbarian: 1 };
export const WANDERER_NAMES = {
  traveller: ['Herodotus the Younger', 'Pytheas', 'Faxian', 'Ibn Saeed', 'Megasthenes', 'Zhang Qian the Second', 'Hanno the Wanderer', 'Old Silas'],
  trader: ['Nadir the Pedlar', 'Yusuf', 'Chen the Pedlar', 'Tullia', 'Ashur-dan', 'Ix Chel the Trader', 'Meri', 'Kaveh'],
  hunter: ['Orion', 'Atalanta', 'Bao the Hunter', 'Nimrod', 'Itzel', 'Arash', 'Skadi', 'Teucer'],
  refugee: ['Hana', 'Davos', 'Ines', 'Rami', 'Kalla', 'Shu Fen', 'Ixchel', 'Petros'],
};
/// Barbarians by where in the world you meet them (animals.js lands): who they were, and what they shout.
export const BARBARIANS = {
  medit: ['a Gaul', 'The Gauls came over the Alps and sacked Rome itself in 390 BC. Their chief Brennus threw his sword on the scales and said "Woe to the beaten!"', ['Brennus', 'Vercix', 'Dumnorix', 'Ambiorix']],
  africa: ['a Numidian raider', 'Numidian horsemen rode without saddles or bridles, steering with a stick. Hannibal hired them, and Rome feared them.', ['Jugurtha', 'Tacfarinas', 'Gala']],
  levant: ['one of the Sea Peoples', 'Nobody knows where the Sea Peoples came from. Around 1177 BC they raided every coast of the eastern Mediterranean.', ['Weshesh', 'Tjeker', 'Peleset']],
  egypt: ['a Libyan raider', 'Libyan tribes from the western desert raided Egypt again and again. Later, Libyan chiefs even became pharaohs.', ['Meryey', 'Mesher', 'Osorkon the Raider']],
  mesopotamia: ['a Gutian', 'The Gutians came down from the Zagros mountains and ruled Mesopotamia for about a hundred years.', ['Erridupizir', 'Tirigan', 'Lasirab']],
  persia: ['a Scythian', 'Scythians were horse archers of the steppes. They wore trousers, tattooed their skin and fought from horseback.', ['Skilurus', 'Idanthyrsus', 'Ariapeithes']],
  steppe: ['a Xiongnu rider', 'The Xiongnu raided China so often that the emperors built the Great Wall to keep them out.', ['Modun', 'Laoshang', 'Zhizhi']],
  china: ['a Xiongnu rider', 'The Xiongnu raided China so often that the emperors built the Great Wall to keep them out.', ['Modun', 'Laoshang', 'Zhizhi']],
  india: ['a Hun', 'The White Huns invaded India around AD 500 and broke the great Gupta Empire.', ['Toramana', 'Mihirakula']],
  seasia: ['a pirate of the straits', 'Pirates hid among the islands and attacked the trading ships that sailed between India and China.', ['Raja Laut', 'Sri Bajak', 'Kelana']],
  america: ['a Chichimec raider', 'The Chichimecs were hunters of the dry north. The cities of Mexico called them barbarians, but the Aztecs were proud to be their descendants.', ['Xolotl', 'Mixcoatl', 'Tlotzin']],
};
/// What a wandering traveller tells you.
export const RUMOURS = [
  'They say the Pharaohs are buried with boats, so they can sail across the sky with the Sun.',
  'In the Far East there is a wall so long it would take months to walk from one end to the other.',
  'I heard that somewhere out in the western sea lies Atlantis, guarded by griffons. Madness, surely?',
  'The roads are dangerous since the empires went to war. Whole villages burned! Keep your eyes open.',
  'In Babylon there is a garden that grows on top of a building, high above the street.',
  'The people of the Yucatán play a ball game with a heavy rubber ball, and must never touch it with their hands.',
  'A merchant told me that the Silk Road runs all the way from China to the Mediterranean.',
  'If you meet a barbarian on the road, a little food or a few coins can save you a lot of trouble.',
  "Tame animals kept by your camp give wool, milk and eggs. And they breed, if you're patient!",
  "Plant seeds in tilled earth near water and they grow almost twice as fast. Every farmer knows that.",
];
/// A hunter's trades and tips.
export const HUNTER_TRADES = [[['rawBeef', 3], ['leather', 2]], [['leather', 4], ['bow', 1]], [['feather', 4], ['quiver', 1]], [['bread', 2], ['rawBeef', 3]], [['apple', 4], ['leather', 1]]];
export const HUNTER_TIPS = [
  'Wolves run in packs, but a tamed wolf will guard you all its life.',
  'Approach a shy animal with its favourite food in your hand, and it will not bolt.',
  'Parrots come in many sorts: scarlet, military and hyacinth macaws in the forests of the west, cockatoos and parakeets in the east.',
  'Never hunt a tiger or a jaguar with your bare hands. A spear, at least!',
  'Hold a torch at night, and the beasts of the dark keep their distance.',
  'The black jaguar is the rarest cat of the western forests. I have seen one only twice.',
];

// ---------- famous people in the cities ----------
// Each great city has one or two famous people of its own, standing not far from the ruler. Meeting each is a star,
// and each has something to say about their work (and some a gift). [name, title, hello, what they tell you, gift]
export const FAMOUS = {
  rome: [['Cicero', 'Orator and Senator', 'Salve! Words, my friend, are stronger than swords.', 'I speak in the Senate and in the law courts. I have written more than 900 letters, and people will read them for two thousand years. A good speech has three parts: teach, please and move!', ['papyrusScroll', 1]],
    ['Vitruvius', 'Architect', 'Mind the scaffolding!', 'I am writing ten books about building. A building must be strong, useful and beautiful. And Roman concrete, made with volcanic ash, even sets under water!', ['stoneBricks', 8]]],
  athens: [['Socrates', 'Philosopher', 'Ah, a young person! Tell me: what is courage?', 'I know only one thing: that I know nothing. So I ask questions, all day long, in the market. Asking good questions is how we learn.', null],
    ['Hippocrates', 'Physician', 'Wash your hands before you see me.', 'Illness is not a punishment from the gods. It has natural causes, and we can study them. Every doctor promises first of all: do no harm.', ['bread', 2]]],
  carthage: [['Hannibal', 'General of Carthage', 'Do you know the way over the mountains?', 'One day I will march an army with thirty-seven elephants over the Alps, through the snow, to attack Rome from the north. Nobody will believe it can be done!', null]],
  alexandria: [['Euclid', 'Mathematician', 'There is no royal road to geometry.', 'I wrote down everything that is known about shapes: points, lines, triangles and circles, in thirteen books. Children will learn from them for two thousand years.', ['papyrusScroll', 1]],
    ['Eratosthenes', 'Librarian', 'Shh! This is the Library.', 'At noon on midsummer day the Sun shines straight down a well in Syene, but here in Alexandria it casts a shadow. From that shadow I measured the whole Earth, and I was nearly right!', null]],
  giza: [['Hemiunu', "Khufu's Architect", 'Two million blocks, and not one out of place.', 'I am building the Great Pyramid for my cousin, Pharaoh Khufu. The workers are not slaves: they are paid in bread and beer, and they are proud of their work.', ['bread', 3]]],
  memphis: [['Imhotep', 'Architect and Healer', 'Welcome to the white walls of Memphis.', 'I built the first pyramid of all, the Step Pyramid of King Djoser: six giant steps of stone. Long after I die, people will worship me as the god of medicine.', null]],
  thebes: [['Senenmut', "Hatshepsut's Architect", 'Have you seen the queen\'s temple?', 'I built the temple of Queen Hatshepsut in the cliffs at Deir el-Bahari: terraces rising one above the other, with gardens of incense trees brought from the land of Punt.', null]],
  babylon: [['Kidinnu', 'Astronomer', 'Look up! The sky is a calendar.', 'We priests of Babylon have watched the sky for hundreds of years and written everything down on clay. We can tell when the Moon will go dark, years before it happens.', null]],
  persepolis: [['Cyrus the Great', 'Founder of Persia', 'Peace to you, traveller.', 'When I took Babylon, I let the captives go home and let every people keep its own gods. My words are written on a clay cylinder: some call it the first charter of human rights.', ['goldIngot', 1]]],
  jerusalem: [['Hiram', 'Master Builder from Tyre', 'Cedar from Lebanon, floated down the coast!', "I came from Tyre to help King Solomon build his temple. We cut cedar wood in the mountains of Lebanon and floated it down the sea in great rafts.", ['planks', 8]]],
  olympia: [['Milo of Croton', 'Wrestler and Champion', 'Want to arm-wrestle?', 'I have won the wrestling at Olympia six times. They say I got strong by carrying a calf on my shoulders every day, until it was a full-grown bull!', ['apple', 4]]],
  delphi: [['Pausanias', 'Traveller and Writer', 'Have you counted the treasuries?', 'I am writing a guidebook to all of Greece, every temple and every statue. Here at Delphi every city built a treasury to show off its gifts to Apollo.', null]],
  florence: [['Michelangelo', 'Sculptor', 'I saw the angel in the marble and carved until I set him free.', 'I carved David from a single block of marble that everyone else had given up on. Now the Pope wants me to paint the ceiling of a chapel in Rome. Lying on my back for four years!', ['marble', 4]]],
  forbiddenCity: [['Zheng He', 'Admiral of the Treasure Fleet', 'My ships are bigger than any in the world.', 'I sail the treasure fleet of the Yongle Emperor: more than two hundred ships and 27,000 sailors. We have sailed to India, Arabia and Africa, and brought back a giraffe for the Emperor!', ['silk', 2]]],
  wei: [['Sima Yi', 'Strategist of Wei', 'Patience wins wars.', 'My rival Zhuge Liang is the cleverest man in China. But a careful general who waits can beat a clever one in a hurry.', null]],
  shu: [['Zhuge Liang', 'Chancellor of Shu', 'Have you seen my wooden oxen?', 'I invented wooden oxen that carry rice over the mountains, and a crossbow that shoots ten bolts. Once I borrowed a hundred thousand arrows from my enemy, by sending boats full of straw men in the fog!', ['planks', 6]]],
  wu: [['Zhou Yu', 'Grand Admiral of Wu', 'The wind is from the east today.', 'At the Red Cliffs we set fire to the great fleet of Cao Cao. With a few fire ships and the east wind, a small army beat a huge one.', null]],
  liangzhu: [['The Jade Carver', 'Master of Jade', 'Jade is too hard to cut. So we grind it.', 'We shape jade with sand, water and patience: a single cong can take a year. The faces on them are gods and spirits, and nobody else in the world carves like this.', null]],
  angkor: [['Zhou Daguan', 'Visitor from China', 'I am writing everything down!', "I came from China with the emperor's envoy and I am writing a book about Angkor: the golden towers, the king's elephants, the markets where women do the trading. It may be the only description of Angkor that survives.", null]],
  mohenjoDaro: [['The Seal Maker', 'Carver of Seals', 'Every merchant needs a seal.', 'I carve little stone seals with animals on them: a unicorn, a bull, a tiger. Merchants press them into clay to mark their goods. Nobody in your time can read our writing yet!', null]],
  chichenItza: [['Ah Kin', 'Astronomer-Priest', 'Count the steps of the pyramid: 365.', 'On the first days of spring and autumn, the afternoon sun makes a shadow snake slither down the steps of the pyramid of Kukulcán. We built it that way on purpose.', null]],
  tikal: [['Ix Ch\'aak', 'Scribe of Tikal', 'Can you read glyphs?', 'Maya writing has more than 800 signs. I paint the history of our kings on books made of bark, and carve it on stone stelae in the plaza.', null]],
  teotihuacan: [['The Feather Worker', 'Featherwork Master', 'Feathers of the quetzal, worth more than gold.', 'I glue thousands of feathers onto cloth to make shields and cloaks that shimmer green and blue. Quetzal feathers are so precious that killing the bird is forbidden: we catch it, pluck it, and let it go.', null]],
  uxmal: [['The Dwarf Magician', 'Builder of the Pyramid', 'They say I built it in a single night.', 'The legend says the Pyramid of the Magician at Uxmal was built in one night by a dwarf with magic powers. Really it was built five times, one temple on top of another!', null]],
  tulum: [['The Lighthouse Keeper', 'Watcher of the Reef', 'Ships, ho!', 'When a lamp shines through both windows of our temple tower, a canoe captain knows he has found the gap in the reef. Tulum is a city of traders by the sea.', null]],
};
