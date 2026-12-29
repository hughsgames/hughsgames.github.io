# Hugh's Games — notes for whoever picks this up next

This repo **is** the website: https://hughsgames.github.io. Push to `main` and GitHub Pages
rebuilds it in about a minute. There is no build step, no bundler and no server — the files
here are served exactly as they are.

It was made for Hugh, who is seven. He plays it; his dad (William) asks for the changes.

## The three rules

1. **Hugh's saved world must never be lost.** It lives in his own browser under the key
   `polis-world-web-1`, and nothing else on earth has a copy. Any change to the world or the
   save format has to keep his world loadable — see *Saves* below.
2. **Everything runs in the player's browser.** No server, no accounts, no database, nothing
   that costs money to keep running. Three.js comes from a CDN; every other file here is
   plain ES modules loaded as files.
3. **Keep the Claude artifact in sync.** The same game is also published as a Claude artifact
   (`claude.ai/artifact/SD7AM1JSxjSXtuuNTkJtQV`) — that's where Hugh's current world lives.
   After changing the game, publish the same files there too, or the two drift apart.

## Layout

```
index.html          the hub page: the shelf of Hugh's games
polis-world/        the game (everything below is in here)
```

| File | What it is |
| --- | --- |
| `index.html` | the page, all the CSS, the launch screen, the HUD markup |
| `game.js` | the game itself: the player, controls, crafting, talking, saves, panels |
| `engine.js` | blocks, the world in memory, chunk meshes with light and shade, materials, sky |
| `graphics.js` | the picture: the three quality settings, the drawing passes (clouds, world, water, sunbeams, glow, the finished image), automatic resolution, rounded boxes for people and animals |
| `shaders.js` | shader code shared by the sky, the clouds, the haze and the blocks |
| `textures.js` | the blocks' pictures painted afresh at 80 × 80 (stone, grass, bark, bricks…), each from the colours of its 10 × 10 original, and the atlas and bump map built from them |
| `texworker.js` | runs `textures.js` in the background while the world is built |
| `farland.js` | the land beyond the loaded chunks, drawn as coarse columns out to the horizon, and the sea under everything |
| `worldgen.js` | builds the whole world in a background worker, from the same map as the iPhone game |
| `cityplans.js` | the great cities, built as whole cities rather than a monument with huts |
| `data.js` | the map, block pictures, item icons and history text (generated — don't hand-edit) |
| `items.js` | items, tools, food and recipes |
| `icons.js` | every item's picture, and the 3D models extruded from those pictures |
| `people.js` | what townspeople look like and how they work |
| `figures.js` | crowds: armies and ships' crews, as instanced real people |
| `talk.js` | what the people of each city can tell you |
| `village.js` | refugees arriving, and the jobs you can give them |
| `animals.js` | wild animals, and how each reacts when you bother it |
| `events.js` | great battles and turning points, each near the place it happened |
| `ships.js` | the warships of the ancient Mediterranean |
| `relics.js` | the three Atlantis relics |
| `scenery.js` | the living sky and the small things that make the world feel alive |
| `designer.js` | the building designer (design once, then build copies) |
| `machines.js` | Leonardo's working machines in Florence: models, flying, driving, the crossbow, the robots |
| `megajungle.js` | Hugh's megajungle: its creatures and traps (the plateau itself is built in `worldgen.js`) |
| `net.js` | playing together: codes, connections, letting friends in, sending messages (what they say is in `game.js`, "playing together") |
| `commerce.js` | money: each city's own currency, what things are worth, markets and barter, the rulers' paid work, the jury, market stalls, investing, the World Bank's exchange, and the purse window |

## Saves

- Key: `polis-world-web-1`. Backups the player makes from the launch screen are kept under
  `polis-world-web-1-backup-<timestamp>`.
- `WORLD_VERSION` in `game.js` (currently 15) says which generation of the world a save came
  from. When new cities or terrain are added, bump it and add a line to the `changed` list so
  that **only the newly changed places** are rebuilt in an existing world — never the whole
  map, which would bulldoze what the player built.
- A new site added to `SITES` must not change which plants grow anywhere else: give it
  `noLand: true` (see `landMap`), then diff the generated world with and without it.
- If the world's size changes, the resize path keeps inventory, stars, discoveries, villagers
  and animals, moves everyone to the new camp, and tells the player the world got bigger.
- The launch screen has a copy-and-paste backup panel. Saves belong to one web address, so a
  world does not follow the player from one address to another — that panel is the way across.

## Money (November 2026)

- Every city's money is its real one (`MONEY` in `commerce.js`): `v` is what one unit is worth in a hidden unit of
  about an obol, and every price and exchange rate comes from it. An item's worth is `valueOf` (hand-set for raw things,
  recipes add a quarter). Made-here goods are cheap, wanted-from-afar goods dear, so carrying goods between cities pays.
- Under a ruler, prices are fixed and a tax is shown on every sale. Athens, Carthage and Florence (`free: true`) have
  prices that wander every game hour (and move when you buy or sell), market stalls, investing, and giving coins to
  friends (also allowed at the World Bank).
- The purse and everything else lives in the save as `money` (`money.state()` / `money.load()`); a save without it
  just starts with an empty purse. A guest brings their own purse (read only, like their things).
- The World Bank is a site (`worldBank`, `noLand`, built by `Stamper.worldBank`); its counters and the head banker's spot
  come back from the worker as `bank`. Saves from before 15 drop edits within 6 blocks of its square.
- Each city has a market trader (gold coin) and the ruler's clerk (purple crown), spawned in `spawnTraders`.

## Gotchas

- `worldgen.js` is a **classic** worker and pulls in `cityplans.js` with `importScripts`.
  Don't turn `cityplans.js` into an ES module.
- Every path in the HTML is relative, so the site works at the root or under a subpath.
- `icons.js` draws each item at 64×64 inside a 32-unit space, and the pictures are shown at
  32 or 16 pixels — both exact halvings, so nothing blurs. Keep that arithmetic.
- Some browsers refuse to let a page hold the mouse (pointer lock). When that happens the
  game lifts the "Click to play" veil anyway and the player looks around by dragging. The
  fallback only triggers if the lock has **never once** held — the game releases the mouse
  itself whenever a window opens, and that must not be mistaken for a refusal.
- `data.js` is ~175 KB of generated data. Read it, don't rewrite it.
- **Water must be held in.** Still water with open air beside or under it hangs there like a glass block (the
  game only lets water flow once something near it changes). Build fountains with `basin()` (a kerb all round, a floor,
  filled in down to the ground), sink pools into a floor rather than standing them on it, and give a river or moat one
  level all along rather than following the ground in steps. After everything is built, `holdWater` in `worldgen.js`
  banks up whatever is left (a kerb of the ground beside it, a wall of rock where a ravine cuts in beside a river).
  Check a change with an audit that lists still water at or above y 26 with air beside or under it; there should be
  none apart from a few natural steps where two rivers meet.
- A change to a monument that alters ground heights near it can move the houses round it (`plotGround` reads the
  ground), which would put a player's saved edits on top of different buildings. Diff the generated world before and
  after: the city plans (`cities`) must come out the same.

## Graphics

- Three settings, **Fast**, **Balanced** and **Amazing** (`QUALITY` in `graphics.js`). The game
  picks one for the machine (`detectQuality`: no graphics chip → Fast; phones, tablets and
  Intel/Mali/Adreno-class chips → Balanced; otherwise Amazing), and the Graphics button on the
  launch screen and in the controls window changes it. The choice is kept under the key
  `polis-graphics`, **separate from the save**: nothing about graphics ever touches the world.
- Balanced and Amazing draw into a high-range (half-float) picture and finish it themselves:
  tone curve, glow, sunbeams from the shadow map, a cloud picture, reflections, lens flare. Fast
  draws straight to the screen, like the game before November 2026. A struggling machine lowers
  its own resolution (down to 60 %) and redraws shadows every other frame. If a shader won't
  build or the high-range picture isn't supported, the game drops to Fast by itself.
- `classify()` puts everything on one of three layers each frame: solid (mask 1), water
  (`userData.water`, mask 2), see-through (mask 4). Lights and raycasters use
  `layers.enableAll()`; anything new that must be seen in every pass needs the same.
- **Never add dynamic lights** (PointLight, SpotLight): every block material recompiles and
  every frame gets slower. Glows are additive points or meshes brighter than white (the glow
  pass picks them up); lightning brightens the hemisphere light instead.
- People and animals get rounded edges from a patch to `MeshLambertMaterial` that only acts on
  geometry whose uvs are shifted by +2 — call `boxUvs(geo)` on any new box-built model.
- Block vertices are packed small (normals as bytes, uvs as shorts, light as bytes): keep the
  format the same in `buildChunk`, the far land and the block shaders. Shader colours are
  linear light; the sky colours in `updateDaylight` were fitted so they land on the intended
  screen colours after the tone curve.
- Screen-space slopes (`dFdx`, `fwidth`) only inside `#if __VERSION__ >= 300` or with
  `extensions: { derivatives: true }`, so Fast still runs on a WebGL1-only browser.
- **Block pictures.** The 10 × 10 art (`data.js` sheets plus `paintTiles`) is still the source of every block's
  colours, the icons and the far land. `textures.js` repaints each picture at 80 × 80 from it: a painter per kind of
  material (rock, soil, grass, bark, rings, boards, bricks, cobbles, leaves, ores, marble, metal, cloth, roof tiles),
  and for anything else (flowers, doors, lamps, plants) the original enlarged with Scale2x and softened. A painter takes
  its colours from the original's own pixels (`palette`, `splitPalette` for two-material pictures like ore in rock),
  bakes light from the top left, and the average brightness is pulled back to the original's so the world looks the
  same from a distance. Everything wraps, so walls show no seams. To change a picture: edit its painter, then run the
  painter in Node on a dump of the sheet and look at the PNG — no browser needed.
- The atlas is 1024 × 4096 (80-pixel pictures in 128-pixel cells; Fast gets 512 × 2048, 40-pixel). It is a
  `DataTexture` with rows stored bottom-up, so `tileUV` is unchanged; raw pixels rather than a canvas so the colours
  kept under see-through pixels survive (a canvas would make them black, and smooth filtering would draw dark rims
  round leaves). Filtering is smooth (linear), not nearest. The bump map comes from heights the painters give, not
  from brightness. If the painting fails the game falls back to the old enlarged atlas (`buildAtlas`, `normalAtlas`).
- Painting takes 2–3 s, in a module worker, alongside the world worker; `start` waits for both (`pictures`).
- Weather: showers, steady rain and downpours (`W.want` 0.35 / 0.7 / 1). Only a downpour turns
  into a thunderstorm: the sky darkens (`storm.dark`) and lightning strikes every 6–16 s.

## Playing together

- One player's computer is the **host**: its world, its save. The host presses **P** (or Friends on a touch screen) and
  *Invite a friend*: the world opens with a code (FOX-27) and the invite goes straight to the share sheet (Messages,
  Mail, AirDrop) where the browser allows it, or is copied to paste into a message; *Send an invite* sends it again.
  The invite is this page's address with `?join=FOX-27`: opening it fills in the code on the launch page and, if that
  device already knows the player's name, knocks at once. (`join` is taken off the address straight away, so going
  home or reloading brings back the friend's own world.) A friend with the host in the room can still press *Play in a
  friend's world* and type the code. At most 3 friends.
- The host lets each newcomer in. A friend let in before comes **straight in**: each device has a random 32-hex-digit
  number of its own (`polis-device`, sent only to the world it's joining, in `hello.dev`), and the host keeps the numbers
  it said yes to under `polis-known-friends` (newest 20). *Ask me about everyone again* in the Friends window forgets
  them all.
- `net.js` fetches PeerJS 1.5.5 from jsdelivr only when someone presses one of those buttons. PeerJS's free public
  server (0.peerjs.com) introduces the computers; then they talk directly (WebRTC), or through PeerJS's free relay.
  Nothing is stored anywhere. Codes are names on that server, prefixed `hughsgames-polis-`.
- The host is in charge. **Every block change must go through `setBlock`** (it queues the change for everyone while
  `net.role` is set); a change made around it, like the sponge's, pushes to `netQuiet` by hand. A guest's changes go
  to the host, which applies them, keeps them, saves them and sends them on to everyone (the sender too, so all agree).
  The host also sends the clock, the weather and each lightning strike (with a seed, so the bolt is the same).
- A guest **never saves**: `save()` returns while `guestWorld` is set, so the guest's own world at home is untouched.
  A guest starts from the host's world (`worldForGuest`) with their own things and stars read from their own save
  (or a starter kit). On a guest, water flow, the weather's turns and lightning strikes are switched off: they come
  from the host.
- Host and guest must be the same `BUILD` (the host turns away an older or newer copy), so bump `BUILD` on every push.
- Before the first friend comes in each session, the host keeps a spare copy of the world as an ordinary backup
  (`polis-world-web-1-backup-…`, listed in `polis-friend-backups`, newest 3 kept), only if there's plenty of room in
  localStorage. "Bring back my older world" on the launch page restores it.
- It needs the open internet, so it works on hughsgames.github.io but not inside the Claude artifact.

## Testing before pushing

There's no test suite. What works: serve this folder over plain HTTP, open it with Playwright,
stub the Three.js CDN with a local copy if the network is walled off, then start a world and
watch for console errors. Worth checking after any change: the world builds, the launch screen
offers *Continue my world*, an existing save still loads, and the hotbar icons aren't blurry.

- Headless Chromium draws with SwiftShader, so the game picks Fast. To test another setting,
  set `polis-graphics` to `{"q":"amazing","auto":false}` in an init script.
- For steady screenshots, stop the game's own loop (`window.requestAnimationFrame = () => 0`)
  and draw frames with `polisDebug.render()` (it takes an optional function to adjust things
  just before drawing). `polisDebug.strike(x, z)` calls down lightning.
- Run once with `--disable-webgl2` too: Fast must still work on WebGL1.
- Playing together: run a PeerServer of your own (`npm i peer`, then `peerjs --port 9000 --host 127.0.0.1`) and open
  two browser profiles with `?debug&peer=127.0.0.1:9000` (the guest with `&stay`, so it stays on the launch page).
  Chromium needs `--disable-features=WebRtcHideLocalIpsWithMdns --allow-loopback-in-peer-connection`. Under
  SwiftShader a world takes minutes to build, so wait on conditions, not fixed sleeps.
- Only measure speed on a real graphics chip, e.g. William's Mac loading a pushed branch through
  `raw.githack.com`. Warm the chip up first, then time back-to-back `gfx.render` calls each
  followed by a one-pixel `readPixels`; GPU timer queries are unreliable on Apple chips.

## Polis World 2 (branch `v2`, December 2026)

- One 120 km world (`MAPS.world` in `geo.js`): the four 40 km lands laid side by side (`PARTS`: Yucatán, the
  Mediterranean, Asia east of it, Egypt at [57, 31.5] so its coast is the Mediterranean's south coast). Each land owns
  a rectangle (`OWN`, in priority order); where two meet they blend over 3 km (`SEAM`, weights from `sdOwn`), and the
  coast is found from `LANDS` (rectangles that reach across shared edges) with a wandering edge. `sample(MAPS.world, …)`
  samples every land near the point and blends them; a city always keeps its own land's ground. Saves made before
  Egypt moved (`layout` missing or 1) have everything in Egypt's old square shifted at load (a copy is kept under
  `polis-world-3-before-egypt-moved`). The whole-world maps show `WORLD_VIEW` (cropped to the lands, not square);
  `fitMap` sizes a map to its view and `declutter` turns names that would overlap into dots. Saves from when the lands
  were separate (`map` not `'world'`) are moved across at load: every land's edits, homes, animals and villagers are
  shifted to where that land now sits, and the old save is kept under `polis-world-3-before-one-world`. Worked out a
  chunk at a time in workers (`chunkworker.js`, `world2.js`). Blocks are a
  metre again (`BPM = 1`, `U = 1` in `game.js`); the save key is `polis-world-3` (quarter-metre test worlds under
  `polis-world-2` are copied across once, without their buildings).
- Cities (`cities.js`) and hidden places (`sites.js`) are planned in half-metre steps; `shrinkColumn` in `geo.js` makes
  each metre block from the 2 × 2 × 2 pieces in it (ladders, lamps and chests always survive).
- Blocks are 16-bit (up to 1024 kinds). Everything from William's list lives in `catalog.js`: pictures numbered from
  144, blocks from 165, then the items and recipes. **Only ever add to the end of its lists** (saves store numbers).
- Shaped blocks (`shape: 'boxes'`, `SHAPED[b].boxes` in sixteenths): stairs, slabs, poles, panes, tables, pots, signs,
  carpets, chests. What you bump into is the same boxes (`collides`); stairs turn to face away from you when placed.
  Doors are 8 blocks per wood and gates 4, from `BLOCKS[b].base` (`DOOR_SWAP`).
- The atlas is 16 pictures a row, 32 rows (`ATLAS_COLS`/`ATLAS_ROWS` in `engine.js`); the sheet stays 8 a row.
- Townspeople have days (`lifeStep`), falls hurt and breath runs out (`updateFall`, `updateBreath`), and animals
  have habits (`HABIT` in `animals.js`; grazers' heads are separate parts, `HEAD`). Every animal gets a head and a tail
  as moving parts, found from its shape if not hand-set; `animateBody` in `game.js` does gaits (walk, trot, gallop),
  bobbing, breathing, looking about and tails; animals speed up, slow down and turn in curves, herds keep together and
  bolt together (`SHY`). Since test 13 the animals are built the Minecraft way (`mcmobs.js`: boxes in pixels, 16 to
  a metre, each wearing a little painted picture; `buildMC`, with `buildWild` in `animals.js` as the fallback), and each
  kind has a trick of its own (`TRICKS` and `POSE` in `game.js`: a horse rears, a wolf howls at night, an armadillo or a
  pangolin rolls up and sheds a scute, a monkey snatches your food…). Griffons circle over Atlantis and dive at you
  (`guardAtlantis`, `guardFly`); Delphi is a city (the Pythia gives prophecies in `kingTalk`).
- Insects live in `insects.js` (made by `scenery.js`): butterflies of six kinds (drawn 1.9× life size, moths 1.6×: `BIG`) and moths with painted 32 × 32 pixel
  wings, bees and dragonflies with see-through veined wings, ladybirds, scarabs and grasshoppers. Each kind is one or
  two instanced meshes; they only show near you, by day (moths and fireflies by night), out of the rain. Up to 36 wild
  animals are kept round you (`updateHerds`, a group every 1.5 s).
- There are no farm animals in the wild any more, only their wild ancestors (`ANCESTOR` in `game.js`: sheep → mouflon,
  cattle → aurochs, pigs → wild boar, chickens → red junglefowl, goats → wild goat, camels → wild camel, llamas → guanaco;
  the horse is a wild horse). Saved farm animals are turned into their ancestors at load and stay tame. Tame them (meat
  for hunters, plants for the rest, `treatFor`) and kept by your camp they give wool, milk and eggs, and breed tame young. The sky is 8-bit (`skyCell`,
  `posterize` in the sky shader); the old cloud picture pass is off (`pano: 0`).
- Test 17 (13 Dec): flowers are painted petal by petal (`F` and the flower painters in `textures.js`, kept finer than the
  rest of the 8-bit look via `P.fine` and `pixelate`). **Farming** (`SOW`, `farmAction`, `harvestDrops` in `game.js`):
  a hoe, plough or digging stick (two sticks) turns grass or earth into farmland; seeds (wheat, maize, rice, barley,
  cotton, melon seeds, a pineapple) sprout there as a `GROW` entry of kind `'plant'` carrying the crop it becomes
  (47 → 48 → 49 → crop, faster with water within 4 blocks); a harvest from farmland gives extra and seeds back.
  **Trade** (`commerce.js`): your name in each city (`S.rep`, `RANKS`: better prices as you trade more) and caravans
  (`S.caravans`, up to 3, sold at another city's market on arrival, sometimes robbed; city positions from
  `api.cityPos`). The inventory is compact with a search box (`#invSearch`) and recipes as a grid of tiles with one
  picked recipe shown below. A cactus drops melon slices. Trees have height limits (`TREE_MAX` in `geo.js`) and
  branches; orchids and bromeliads grow on jungle and fig branches only; pineapples, bananas and bamboo grow on the
  ground. No ironwood trees grow any more (blocks 157/158 stay for saves). Mining: the wrong tool is slower (rock ×3,
  wood ×1.6) and `MINE_SLOW` makes ores, granite, obsidian slower and gravel, clay and leaves quicker.
- Test 19 (13 Dec): **the story** (`story.js` for the words, "the story" in `game.js` for the rest). A new world starts
  by choosing where your village was (`pickHome({ story: true })`); the nearest city in `EMPIRES` burned it. `G.story`
  (saved as `story`) holds the village, the empire, the survivor, the captives, the steps (`STEPS`: ruins → survivor →
  camp → free → rebuild → done) and where everything is. The ruins (`buildRuins`: charred planks, burnt beams and ashes,
  blocks 560–562) and the soldiers' camp (`buildSoldierCamp`) are built with `setBlock` once their chunks are in memory,
  so they are kept like the player's own edits. A world from before test 19 gets the story too: the village stood
  80–125 m from camp. Captives go free for a ransom (`RANSOM` obols each), the ruler's pardon (`royalPardon`, from
  `kingTalk` once you have their favour) or at night while the guards sleep. The goal shows in `#goalPill`; J (or a
  click) shows the story so far. Story compass marks (`G.aim.story`) stay until their step is done.
  **People of the roads** (`updateWanderers`, kind `'wanderer'`): a traveller (news, points you to a city), a pedlar
  (the market window), a hunter (trades, tips), a refugee (feed them and they join your village) and a barbarian (pay,
  feed, or fight: `hitBarbarian`, he hits back with `hurt`). **Famous people** (`FAMOUS`, kind `'famous'`, blue diamond)
  stand near each ruler; meeting each is a star and some give a gift. **Animal sorts** (`VARIANTS` and `pickVariant` in
  `mcmobs.js`; `m.vr`, saved with tame animals, inherited by young; `mobName(m)` for messages): ten parrots, two toucans,
  four wolves, three foxes, black jaguars, black panthers, white tigers. When you faint you choose where to wake up.
- Test 20 (13 Dec): **bamboo** (block 137) is a single solid cane (`SHAPED[137]`, a pole you bump into) topped by a
  leafy tip (`bambooSprig`), and the **banana plant** grows the same way: a trunk of `bananaStem` poles with the old
  `bananaPlant` as its crown. `COLUMN` in `game.js`: cut one low down and everything above it falls (with its drops);
  a cane or trunk planted in earth grows a block at a time (`GROW` kind `'cane'`). The survivor's **footprints** are
  flat instanced marks (`updateFootprints`), 0.12 above the ground (any lower and the blocks' shading hides them).
  Glasswing butterflies (see-through wings, `glassMat`). The pineapple icon and plant have proper scales and crowns.
  **People change the world** ("people change the world too" in `game.js`): `npcBreak`/`npcPlace` go through
  `setBlock`. Townspeople may be gatherers (flowers and berries, `GATHER`, regrown later by `GROW` kind `'revert'`) or
  quarrymen (surface stone, `STONE_KINDS`, at most 40 blocks a city, `G.quarried`). Your villagers work real ground
  (`villagerWorld`): a farmer tills, sows and harvests six plots, a brick maker digs a clay pit, the smith, baker and
  weaver build a furnace, oven or loom (`STATION_FOR`) you can use; one lights the camp fire at dusk (`campFire`,
  `G.fire`). Hunters on the road hunt real animals (`hunterHunt`); travellers and refugees pick flowers as they pass.
  `mobName` had called itself (test 19): fixed.
- Test 21: `world.nearestLand` (and `groundY`) count a tree's crown as ground, which stood the survivor on top of the
  jungle canopy where nobody could see them. Story people and people of the roads now stand where `groundSpot` says
  (on the soil, room for their head); the survivor calls out when you come within 22 m and runs to you.
- Test 22: Escape always gives the mouse back (`letGoOfMouse`: shuts any window *without* taking the mouse again,
  releases the lock, and sets `input.letGo`, which pauses drag-free looking and shows the "Click to play" veil until
  you click). Opening a window (M for the map, E…) calls `refreshPaused` at once, so the pointer shows even where the
  browser never held the mouse (the app, Safari).
- Test 23: **everyone has lives** ("everyone has lives" in `game.js`). A left click on a person now hits them
  (`hitPerson`; X or right-click still talks; a tap on a touch screen still talks). `maxHp` by role (townspeople 6,
  guards 12, soldiers 10, captains 14…); hearts show over their head for a few seconds (`showHearts`, a sprite per
  person) and grow back one every 8 s (`updateLives`, which also counts down `down`, `chaseT` and fades the hearts).
  Fighters (`FIGHTERS`: guards, soldiers, captains, hunters, barbarians) come at you (`personChase`, then `endChase`
  puts them back at their post); everyone else runs (`fleeFrom`; townspeople use `pe.flee`). Hitting a townsperson or
  a ruler brings that court's guards and costs a little of the ruler's favour (once a minute). At no hearts people are
  knocked out (`down`, 30 s, lying flat: the crowd draw and `updateNpcs` both lay them down) and then get up whole.
  Knock out every guard at the soldiers' camp and the captives can run (a fourth way to free them).
- Test 24 (19 Dec): **blocks of other sizes.** A plant's `BLOCKS[b].size` = [width, height, lift, vary] (set from `SIZE`
  in `catalog.js`, read by `cross` in `engine.js`): dandelions and crocuses half a block, heliconias 1.75, a banana crown
  2.6 wide and 2.4 tall, bamboo tips 1.8; `vary` makes each one a little bigger or smaller (hashed from its position).
  Glass (93) is now a pane (`SHAPED[93]`, `connect: 'pane'`) that joins walls, other glass and glass panes, and
  `collides` blocks the pane's arms as well as its post. A cactus is 14/16 wide. Flat stones (stone, cobble, granite,
  sandstone slabs) lie about in scrub, steppe, desert and alpine country. Banana trunks are 3–5 stems, bamboo 5–10.
- Test 25 (19 Dec): green algae only where there's water above them, red algae only on the floor of the open ocean more
  than 50 m down (the open ocean now goes down to about 58 m; water can't be deeper than ~60 m, bedrock is at y 4).
  **Silt** (block 563, `geo.js`: river beds near a river and deltas): X with silt on a sapling halves its time, on a crop
  doubles the harvest (`useSilt`, `G.fert`). Saplings now grow into trees (`plantSapling`, GROW kind `'sapling'`,
  `growSapling` with `growTree` from `geo.js`). Water near silt is tinted yellow: the mesher splats a grid round each
  silt block touching water (full within 1 block, fading over 4) into the water's 4th light byte, and the water shaders
  mix in mud. The aim outline fits the block (`outlineBoxes`: the painted part of a plant's picture, shaped blocks'
  boxes, a pineapple's crown); glass keeps the cube. Chests hold 8 stacks (`G.chests`, keyed by `world.idx`, saved;
  `openStorage`; broken chests spill, `spillChest`; the old `openChest` is the treasure chest). Shape `'fronds'`
  (`fronds()` in `engine.js`): banana crowns and the new palm crown (564) are arched leaf strips; bamboo has leaf sprigs
  (`SHAPED[137].sprigs`). The pineapple is a 1 m scaly box with a half-size crown (`SHAPED[...].crown`). **Villagers
  build** ("villagers who build" in `game.js`): `BUILDINGS`, `blueprint`, `startBuilding`, `builderStep` (fell trees for
  wood, take bare rock or dig a 2 × 2 quarry pit, `quarryPit`, then lay a block every 1.1 s; they clamber over banks
  when stuck). Each villager with a job builds their own house first. The dialogue has a text box (`#dlgAsk`):
  `villagerHears` understands build/follow/stay/guard/harvest/wood/work.
- Test 26 (19 Dec): **workplaces** ("workplaces" in `game.js`). Each villager with a job first builds a real workplace
  (`WORKPLACE`: role → building, `WORK_PLANS` for their blocks, built by the same gather-and-lay builder), then their
  house, then works it (`workStep`, one action at a time from `WORKS[type]`: walk there, pose, change the world):
  the farmer's fenced farm (wheat, barley, maize rows either side of a water channel; till, sow, harvest), the miner's
  stepped quarry (`quarry`: six levels, each row a step deeper, then cutting the face), the woodcutter's wood (six
  saplings; `fellOne` fells one tree, not its neighbours, and replants), the shepherd's pen (three tame mouflon, lambs,
  shearing over the fence; `isKept` counts pen animals), the brick maker's and potter's yards (`yardWork`: clay pit,
  drying slots, kiln that lights up), the smith's forge, the baker's bakery and the weaver's shed (`cycleWork`, the
  weaver stacks bolts of cloth). New roles: miner and woodcutter (`village.js`). What they make goes in `v.haul` for
  the morning. Villagers walk by `findPath` now (`workWalk`/`stepToward`; its key had overflowed on the 120 km map),
  climb out of trees, and after 25 s of failing to reach a spot they get there anyway. Building sites keep clear of
  everything built (`G.builtSites`, saved).
- Test 27 (19 Dec): **everything 8-bit.** Block pictures are the 10 × 10 originals in hard pixels (`pixelHard` in
  `textures.js`; flowers and leaves painted then set in 20 × 20 pixels), the atlas is sampled nearest up close, the world
  is drawn about 360 pixels tall (`PIXEL_ROWS` in `graphics.js`) and shown in square pixels (`#view` is
  `image-rendering: pixelated`), Balanced and Amazing finish with a 20-level, ordered-dither palette, and FXAA, MSAA and
  the block bevel are off. The UI font is Pixelify Sans, carried in `fonts.js` as base64 (with the cuneiform signs from
  Noto Sans Cuneiform, cut to just the ones used; re-cut with pyftsubset if `library.js` gets new ones). **Cracks**: ten
  16 × 16 stages (`CRACKS`), a cut-out box that fits the block (`crackMesh`, made on first use: a mesh made at module
  start never drew, cause not found). **Shelves** (`library.js`, "shelves of old writings" in `game.js`): book shelf,
  bamboo shelf, scroll shelf (101) and the new clay tablet shelf (565) each hold four real texts in their own language
  and script, a Translate button and a blank book (`G.books`, by `world.idx`, saved). **Soldiers** ("soldiers, and taking
  a city"): the soldier role builds a barracks yard and trains; "March to war" (or typing it) makes every soldier follow
  you (`v.order = 'war'`); a ruler asked to hand over the city with your army near calls out defenders
  (`defendersFor`), `battleStep` has soldiers and defenders fight (knocked out until the battle ends); beat them all and
  the city is yours (`G.conquered`, saved; `conqueredTalk`: daily tribute, or set it free). **Eggs**: wild hens no longer
  lay; a tame one lays at most one egg a day (`layEgg`); before, every wild junglefowl laid each morning and the drops
  flew into your inventory.
- Test 28 (19 Dec): villagers who never got their workplace. `buildSite` only took ground flat to ±1 with no trees, so a
  farm (11 × 9) often found nowhere and was retried for ever; now a second pass takes rough ground (±3, trees) and the plan
  starts with `levelling` (digs are block -1 in the plan: trees felled whole with `fellOne`, bumps dug, hollows filled
  with earth and grass), never inside or beside a city (`inACity`) or on built blocks (`NATURAL`). The old "harvest the
  crops" / "cut wood" orders no longer block the workplace, a house not yet begun gives way to it, and `workWalk` puts a
  villager where they're going after 25 s of failing to get there. Talking to them says what they're doing or why not
  (`v.noSite`).
- Test 29 (19 Dec): newcomers clear ground and settle at once (`nextToBuild`): a little shelter (`shelter`, 4 × 4, their
  home) first, then the village farm if there is none and none is being made (sown as soon as it's built, `sowFarm`;
  kept in `G.farms`, saved; a farmer takes over a farm nobody works), then their job's workplace. Refugees without a job
  do the first two as well. `buildSite` tries ground somebody cleared first (`G.cleared`), then flat ground, then rough
  ground within ±3 and later ±6 blocks, picking the site that needs the least digging and filling. Typing "clear some
  ground" makes a villager level an 11 × 9 clearing near them (`clearing`: only `levelling`).
- Test 30 (19 Dec): **every block drops itself** ("every block drops itself" at the top of `game.js`). `SELF` maps each
  block to the thing that is it; blocks without one get a thing named by number (`block1` grass, `block15` coal ore,
  `block129` ginkgo leaves…: numbers so the ids never change), and anything whose old drop was something else (stone →
  cobblestone, ores → coal or gems, grass → dirt) gets a one-to-one crafting recipe to break it down (a melon into nine
  slices). Plants still give their fruit as well; not water, bedrock, doors, beds, gates, treasure chests, the nest or
  growing crops (`NO_SELF`). `STONES` takes stone too. `blockItem` (the designer) uses `SELF`. Ginkgo leaves give tea
  leaves; palms give dates, or açaí berries in jungle and mangrove (`palmFruit`), from their fronds and when felled. The
  palm crown counts as leaves, so palms topple again (they hadn't since test 25).
- Test 31 (19 Dec): **more to build, and roads** ("walls, a fort, the capital, and roads" in `game.js`). New `BUILDINGS`:
  fort (15 × 15, stone, towers, battlements, gate, flag), palisade (`palisadePlan`: a ring of logs round everything built,
  gates at the four sides and wherever a road goes out; `big` builds have the builder stand by each block), market,
  granary, and the capital (one only, `G.capital`, saved): `capitalPlan` in five styles (`CAPITAL_STYLES`: Greek temple,
  Roman basilica with dome and oculus, Egyptian pylon temple, Maya pyramid, Chinese palace), `homeStyle` picks the
  land's own, or one of your designs (`designPlan`, `startBuilding(v, 'capital' | 'design', null, { design, def })`).
  `bdef(build)` gives a build's name and size (a design's are on `build.def`). The build menu is in groups. **Roads**:
  `planRoad` finds the cheapest way (Dijkstra over soil heights, steps of 1, old road cheap, round buildings) from a
  building's door to the square round the fire or the nearest road, two blocks wide; `layPaths` turns grass and earth to
  dirt path (173) two squares at a time; laid squares are `G.paths` (saved), and `roadsForAll` runs once a session.
- Test 32 (19 Dec): **building the city**, the story's second half. After 'rebuild' come eight chapters (`STEPS` in
  `story.js`: shelter → farm → jobs (`CITY_JOBS` workplaces) → stores (a well and a granary) → market → walls (palisade or
  fort) → capital → city (`CITY_PEOPLE`) → done), each with a card of what to do, how (which villager order), and a little
  history (`CHAPTERS`), shown once (`st.chapterShown`), and 2 stars when done. Checked in `updateStory` (`CITY_ORDER`)
  from the villagers, `G.farms`, `G.capital` and `G.builtTypes` (counts of finished builds by type, saved). Old saves
  that had finished the story (step 5, which was 'done') land on the first chapter, so they carry on.
- Test 33 (19 Dec): villagers clear jungle. `NATURAL` hadn't counted bamboo, banana trunks, pineapples, palm crowns or
  natural tar (`COLUMN`, `WILD_PLANT`, blocks with a `size` or `'fronds'` shape) as wild, so in the jungle `buildSite`
  found nowhere bigger than a shelter. Rough sites may now cross a road (dirt path, an extra cost), a third pass takes
  steep ground (±10, out to 160 m), and `levelling` clears up to 14 blocks up (bamboo is up to 10 tall). Check with a
  script that calls `buildSite(w, d)` a few times at a home in each land (jungle at 20000,20000 and 25000,35000).
- Test 34 (19 Dec): **Q** drops what's in your hand (`throwHeld`; Shift/Ctrl+Q the whole stack): it lies there
  (`thrown` drops don't fly back after 25 s) until you walk over it, and is saved as `ground`. **Enter** does what X
  does (and is kept from pressing whichever button last had the focus). **Trowel** (`trowel`: flint, bronze or iron and
  a stick; drawn by `TOOL_ART.trowel`): plants (`NEEDS_TROWEL`: cross plants but torches, campfires, cocoons, and the
  pineapple) drop themselves only when dug up with one; their fruit, seeds and leaves still drop. Vines and papyrus
  (`CUT_STEMS`) still give their stems. Rope from 3 vines (green, hanging, kudzu, strangler; dead vine gives 1). The
  mouse: a refused pointer lock after it has once held (Chrome refuses one asked for too soon after Escape) no longer
  switches to loose-mouse looking (`lockRefused` tries again in 1.3 s; the veil asks for a click).
- Test 35 (19 Dec): **crafting table** (`craftingTable`, 4 planks): recipes in `TABLE_CATS` (Tools, Decor, Travel) need
  one within 4 blocks (`stationOf`, the `'table'` station); everything else is made anywhere as before. X on it opens
  crafting, and while you're near one the recipe box shows the book that lies open on it (`CRAFT_BOOK`). A shaped
  block's box may carry its own pictures (`q[6]`, `q[7]`: the book's pages and edges). **Rotating beams**
  ("rotating beams" in `game.js`; blocks `rotatingBeam`/`rotatingBeamZ` closed, `rotatingBeamOpenX`/`OpenZ` open, all
  one item): laid across the way you look; X swings every row of the gate (same kind straight above and below) a
  quarter turn about the end by the wall, away from you, drawn for half a second (`beamAnims`), and back again
  (`beamSwing` picks the pivot and side by score). Closed ones bar the way from the ground up (`SHAPED[b].wall`, used by
  `collides`).
- Test 36 (21 Dec): **dramatic ground** (`drama` in `geo.js`, added in `sampleWorld` after the lands are blended, so
  biomes and sites don't change): big hills, ridges and crags per land (`DRAMA`), mountains half as high again (each
  land's sample now returns its mountains as `mtn`; peaks squeezed in under 980 m), stepped mesas in Egypt's desert and
  western Asia, limestone towers (`karst`) in southern China and the south of Yucatán. It fades to nothing round every
  city (inside `C.r + 0.6`: city plans come out the same), along rivers, at coasts, lakes and cenotes. **Old worlds keep
  their old ground** where anything was: `oldGround(save)` lists the 64 m squares with edits, the home, the player, the
  villagers, tame animals and the story's places, once, at the first load (`terrain: 2`, `keep` in the save); `setKeep`
  blends new ground in from 100 to 300 m away (`keepAt`, memoised by corner), and every chunk worker gets the list
  (`{ kind: 'keep' }`, sent by `world2.js` and `farland2.js`; guests get the host's `keep`). Check with a script that
  samples old and new `geo.js` in Node: cities unchanged, no loose water, kept squares unchanged. **Villagers need their
  workplace and the tool of their trade** to bring anything (`JOB_TOOLS`, `canProduce`; you give the tool in their talk:
  "Give … your …", or "What tool do you need?" with its recipe; kept in `v.tools`); without it they wait at their
  workplace. New tools: set square, baker's peel, spindle. New jobs: scholar (scriptorium, scrolls), philosopher (stoa,
  parchment and a real saying each morning, `SAYINGS`), architect (office; builders work 40% faster while one is at
  work, `architectAtWork`).
- Test 37 (21 Dec): **weapons** ("weapons" in `game.js`): a weapon (`WEAPON_KINDS`: sword, spear, javelin, bow) never
  digs; a click uses it (`weaponDown`/`weaponUp`): a sword slashes up to three in an arc in front (or, held and let go,
  stabs one further off), a spear thrusts, a javelin (new item, stacks of 8) is thrown and lies where it lands, a bow
  shoots; `blow` → `hitWith` (`hitMob(m, dmg)`, `hitPerson(w, dmg, reach)`). Arrows hit people too. The hand moves to
  match (`P.attack`). **The village's food, pay and records** ("the village's food, pay and records"): each morning
  `villageDay` works out what everyone made, their pay (a share of it until there's a mint, `SHARE`; then wages in
  obols from the treasury, `WAGE`), the rations they eat (`rationOf`, `EATS`: a loaf or two sheaves of grain, soldiers
  1½), what goes into the granary (up to five days' food, `G.store`) and what's left for you; short of food, people go
  hungry (`v.hungry`) and make half as much. Saved: `store`, `treasury`, `mint`, `econ`, `buildings` (every finished
  building, `G.buildings`; `allBuildings` also finds workplaces, farms, the capital and old granaries). **Enter** at a
  building (`buildingHere`) shows its records (`showBuildingStats`): farm, granary (take spare food), barracks (each
  soldier's kit, discipline, coordination, strength: `soldierPower`, used in `battleStep`), library (scriptorium), mint
  (give metal, take coins in the village's coin, `villageCoin`). New job: mint master (`moneyer`, only once there's a
  capital) and the mint. Soldiers take a weapon and armour in their talk (`v.kit`).
- Test 38 (21 Dec): **one land.** A neck of land joins Yucatán's north-east to the west of Europe (a second land polygon
  in each of those maps, Yucatán's part of the world `OWN` now reaches x 40, a sixth `LANDS` rectangle, and `NECK`: a
  line along the top of the world where the wandering coast keeps back), so all four lands join up. Only sea became
  land: no old land changed, and no city's ground moved (checked on a 20 m grid round every city; a rectangle that
  reached Florence had nudged its ring, hence `NECK`). **The lives of the animals** ("the lives of the animals" in
  `game.js`, `animalLife` from `habits`): grazers and birds sleep at night lying down together (some keep watch,
  `m.watch`), night hunters (`NOCTURNAL`) by day; thirst (`m.thirst`) sends them to drink at the nearest bank
  (`findDrink`, `wetAt`); shy animals stop, lift their heads and turn to watch you before they run, and one calls a
  warning (`ALARM`); the young keep near their mothers (`m.mom`) and dash about playing; they shake in the rain, stretch
  on waking, gazelles and ibex spring as they flee (`STOT`, `lifeTouches`); hunters creep up low (`m.creep`) and only
  charge from 8 m, the prey bolting only then, and give up a chase after 14 s (`m.chaseT`).
- Test 39 (21 Dec): **leaves with no tree** wither and fall: after any tree comes down (`fellTree`, a villager's
  `fellOne`, or the player breaking a log), `decayLeavesNear` steps out from every log in a box round it through leaves
  (diagonals too, six steps at most) and queues the leaves it can't reach (`leafDecay`, `updateLeafDecay`: gone over
  0.4–4.4 s). **Animals stuck in trees**: `addMob` used `world.groundY`, which counts a crown as ground, so animals were
  set down in the treetops; now they're put on the soil (`groundSpot`, `soilY`), and four times a second any animal
  standing on leaves or a branch (except `ARBOREAL` ones: monkeys, gibbons, birds) is set down on the ground nearby
  (`unstickFromTree`).
- Test 40 (22 Dec): **animals climb, and each has an ability of its own** ("special abilities" in `game.js`). Animals step
  up a block (`climbOf`: 1 block, 2 for climbers in `CLIMB2` and a fleeing deer, gazelle or horse; tame and penned ones
  stay at 1 so pens hold) with a little hop (`m.hop`); ground is the highest under any corner of the feet
  (`footGround`, the same corners `roomFor` checks: only the middle used to count, so the front corners stopped them).
  `ABILITY[kind]` (every species has one): `hit` (return true to turn the blow: shells, armour, the iguana's tail),
  `struck` (after a blow), `near`/`every`/`when`/`do` (when you're close), `idle` (now and then, within 60 m, wild only).
  `butt()` makes horned and hoofed animals turn on you when hit (even flee-tempered ones) and knock you back (`knock`),
  twice at most, instead of biting; `pounce()` is the big cats' leap (`m.leap`); spitters `splat` the screen; the
  lion's roar and a struck deer scatter everything (`scareAll`); scavengers take dropped meat or fruit (`scavenge`).
  Sea: a squid squirts ink (`puff`, a dark splat close up) and jets off; a pufferfish puffs up and its spines hurt;
  reef fish hide in coral; sardines whirl into a ball; sailfish leap; turtles surface to breathe; jellyfish glow at
  night (`seaAbility`, `updateSwimmers`). A hunting cheetah runs 1.7× for 6 s (`m.sprintT`).
- Test 41 (22 Dec): **fifty more animals** (the end of `animals.js`: `WILD`, `HOME`, `GROUP`, `HABIT`; models at the end of
  `MODELS` in `mcmobs.js`, with `snake()` and `ape()`; tricks, abilities and poses in "the fifty newcomers" in `game.js`).
  Maya lands: howler and spider monkeys, ocelot, puma, peccary, tamandua, opossum (plays dead: `playDead`), spotted skunk
  (handstand, then spray: `skunkSpray`, `G.stink` until you wash), agouti, boa (squeezes: `P.heldUntil` slows you),
  rattlesnake, quetzal, harpy eagle, ocellated turkey, king vulture. Africa and the Mediterranean: giraffe, zebra,
  baboon, crested porcupine (new item `porcupineQuill`), honey badger, onager, oryx, caracal, hedgehog, hare, beaver,
  wisent, Egyptian vulture, golden eagle, little owl (`headTurn`), white stork, tortoise, Nile monitor, chameleon (takes
  the colour of the ground: `camouflage`), monk seal. Asia: orangutan (leaf umbrella in the rain: `umbrella`), sloth bear,
  mongoose (fights snakes), blackbuck, golden takin, saiga, marmot (whistles, and they all hide: `m.hidden`, skipped by
  `huntingTarget`), slow loris, Komodo dragon (venom), muntjac (barks), fruit bat, clouded leopard. Sea (`FISH`,
  `seaLife`): dolphins swim with you and push you up when you're out of breath, sharks circle you (closer when you're
  hurt) and dolphins chase them off, an octopus inks and changes colour. An ability's `tick(m, dt, dP)` runs every frame.
  **More realistic**: animals are drawn life size (`REAL`, back height in metres, `lifeSize` measures each kind's own
  model once; `m.sz` scales the model, the young and the stride; animals you ride keep their size); males and females
  (`sexes()` in `VARIANTS` for lion, deer, peacock, junglefowl, duck, mouflon, aurochs, ibex, bezoar, blackbuck, saiga,
  quetzal, muntjac: a herd has a male or two and mostly females, mates are a male and a female, the young are either);
  more prey and predators in `ecology.js`.
- Test 42 (26 Dec): **you always start on the ground.** Everywhere the game puts you (a new world, loading a save, waking
  after fainting, travelling, `P.y < -10`, a guest arriving) goes through `setOnGround`, not `world.groundY`, which counts
  a treetop, a bamboo cane or a cactus as ground (`notGround`). A saved spot is kept if `canStand` (room for your body and
  a real or built floor under your feet, or water round you); otherwise `standY` takes you down to the floor below (out of
  a tree, out of the air) or, if you're inside a block, up to the nearest place above. With nothing in the column,
  `groundSpot` finds dry soil within 16 m.
- Test 43 (26 Dec): **rivers beside the cities** (`CITY_RIVERS` in `geo.js`, world km): Alexandria's canal to the Nile,
  the Bagradas by Carthage, the Ilissos by Athens, the Pleistos below Delphi, the Alpheios by Olympia, the Pulvar by
  Persepolis, the Yongding by the Forbidden City, the Bian by Wei, the Wusong by Wu, the Tiaoxi by Liangzhu, the Holmul
  by Tikal, the San Juan by Teotihuacan (Chichén Itzá, Uxmal and Tulum have none: the north of the Yucatán has no
  rivers, only cenotes). Each passes 0.35–0.6 km outside its city (`cityRiver`, carved in `sampleWorld` after the city's
  own ground, never inside a city: city ground and plans come out the same, checked inside every city's radius) and runs
  into the sea or a bigger river; farmland along dry banks. **Old worlds**: a second keep list (`keep3`, `terrain: 3` in
  the save, `KEEP3` in `geo.js`, sent to the workers as `cells3`) lists every square built on before test 43, and the new
  rivers don't come there (test 36's `keep` list is separate, as ground built on since then already has its new shape).
  **Spawn point** (`G.spawn`, saved as `spawn`): a craftable **bed** (3 planks, 3 wool, at a crafting table; foot and
  head placed the way you look; breaking either half picks up the whole bed, `finishBreak`); X on a bed makes it your
  spawn point (`useBed`; at night it also sleeps), and the map window's *Make this my spawn point* sets it where you
  stand (`setSpawnHere`). After you faint the first choice is your spawn point (`chooseWakePlace`, `spawnPoint` forgets
  a broken bed); the map shows it as a purple pin. Beds (37/38) can now be broken with an axe.
- Test 44 (26 Dec): **rolling ground** (`rolling` in `geo.js`, after `drama` in `sampleWorld`): long swells, humps and
  knolls everywhere (`ROLL` per land: Egypt 0.55, Yucatán 0.8), right up to rivers (from 0.32 km), shores, lakes and to
  0.3 km outside the cities (city ground unchanged). Land within 1 m of the ground 50 m away fell from 56 % to 36 %.
  Old worlds: a third keep list (`keep4`, `terrain: 4`, `KEEP4`, `cells4` to the workers) for everything built before.
  **Building on slopes**: `buildSite` has a fourth pass (±16 blocks, 220 m out), and `levelling` cuts the uphill side
  (as high as needed) and terraces the downhill side, with cobblestone (22) for deep fill and the terrace's edges.
  **Sixteen more fish** (`FISH`, with `where` sea/fresh, `lands`, `deep`, `shape`, `n` caught, `fact`): tuna, mackerel,
  gilt-head bream, red mullet, grouper, moray eel (bites), manta ray (leaps), seahorse, flying fish (glides), barracuda,
  swordfish (leaps), anchovy; in rivers and lakes only freshwater fish (carp, Nile tilapia, Nile perch, the upside-down
  catfish), chosen in `spawnSwimmers` from `sample(...).river`.
- Test 45 (26 Dec): **bringing the first world across** ("bringing your first world across" in `game.js`):
  `isFirstWorld` (a save with `inv` and no `map`), *Bring my first world into Polis World 2* on the launch page (when
  `polis-world-web-1` is in this browser), or a first world pasted or loaded as a file: `startCarry` keeps the current
  world as a backup and starts a new one, and `carryAcross` brings things (what won't fit lies beside you), stars, found
  places, relics, coins, worn things, villagers (at the new camp) and tame animals (as their wild ancestors). The first
  world is never changed. **World files**: *Save my world as a file* (share sheet on phones, Downloads elsewhere) and
  *Load a world file*. **Speed check** (controls window): 15 s timed frame by frame, then fps, slowest frames, what's
  about. **Small animals** get an unseen hit box at least 0.6 m (`HIT_GEO`, `HIT_MAT`, in `addMob`). **Field guide**
  (N, `renderGuide`, `G.seen` saved as `seen`: met within 14 m or caught) and **your village** (Y, `renderVillage`,
  `villagerStatus`), both in `#book`. **Things to try** (`TRY`, `updateTries`, `G.tried` saved as `tried`, `#tryPill`,
  `showTries`): ten first steps, a star each. **Rivers**: every river has a `name` (`MAPS[…].rivers`, `CITY_RIVERS`);
  coming within 160 m shows it with `RIVER_FACT`, and fishers (`spawnWanderer('fisher')`, `FISHER_NAMES`) stand on the
  banks: the river's story, and two fish a day. **Split out**: `FISH` is in `fish.js`, `REAL` in `animals.js`. **Fixed**:
  animals stepped up onto low leaves, were set down, and did it again (`footGround` treats tree blocks as a wall for
  anything not `ARBOREAL`), and birds landed on the canopy (`flyMob` flies on until there's open ground). The checks are
  now kept in `tools/tests/` (see its README).
- Test 46 (26 Dec): **music, not static** (`audio.js`). The wind bed had been as loud as the music (and the tune is
  sparse), so most of what you heard was filtered noise. Now: the wind is a low swell (lowpass 380 Hz, 0.06), rain
  softer, the echo made from smoothed noise (no hiss), no breath noise on flutes, drums are tuned thumps, reeds and
  sitar triangle not sawtooth, the music bus louder (`MUSIC_VOL`) through a 3.8 kHz lowpass, a soft chord every half
  bar under the tune. The context asks for `latencyHint: 'playback'` (a bigger buffer, so a busy iPad doesn't crackle),
  a limiter sits before the speakers, at most `MAX_VOICES` sounds at once (`voices`, counted down in `onended`), and
  the context resumes on returning to the page. Check by recording `Sound` through a ScriptProcessor in Chromium and
  comparing the wind's and the music's levels (wind now ~16 dB under).
- Test 47 (26 Dec): still static on William's iPhone (played from Xcode on a real device). On iOS the context is
  remade once if its sample rate isn't 48 kHz (play one silent sample, close, make again: the known cure for iOS's
  wrong-rate crackle), the echo is two feedback delays instead of a ConvolverNode (much less work for a phone's sound
  thread), and the controls window has a **Sound check** (`sound.check()`: four pure notes, and shows the rate and state)
  to tell a speaker or context fault from the music.
- Test 48 (26 Dec): static still heard on the computer. No steady noise at all now: the wind and sea bed is silent
  (`setBed` keeps it at 0; laptop speakers drop the low end of filtered noise and play its top as hiss), and crickets are
  three pure chirps instead of noise bursts. The same `audio.js` went onto `main` and the Claude artifact (it is a
  superset of main's: the extra `call`/`swoosh` cases and `delphi` are harmless there).
- Test 49 (26 Dec): the static was Xcode (running the app on a device upsets the Mac's sound; closing it cleared it),
  not the game. Checked everything after tests 46–48: all of `tools/tests/game` pass, WebGL1 works, every sound name and
  every land's music play with no errors and the voice count returns to 0; `main` builds a world, saves and continues.
  `play('call', …)` now ignores an argument that isn't an array. t48's sea check moved to 70000,10000 (88000,10800 is
  dry land at 165 m since the dramatic ground).
- Test 50 (26 Dec): **no constant hum.** The drone (three oscillators held for as long as you're in a land, `setDrone`)
  is off (`DRONE = false`); the soft chords under the tune are shorter and quieter (5 eighths, 0.035), so the music falls
  fully silent between phrases (quietest quarter-second ~0). Same `audio.js` on `main` and the artifact.
- Test 51 (26 Dec): **one land mass, and villages.** Yucatán moved 14.4 km east (`PARTS`, `YUC_DX` in `geo.js`) so it
  overlaps Europe's west edge; the old neck is no longer a bridge. In the overlap (`MERGE`, x 40–54.4 km) the two lands
  blend right across, and where either's own map is land the other's sea rises to meet it (`lift` in `sampleWorld`), so
  the Mediterranean is now an inland sea with Tulum on its west shore (Tulum had been under the sea since test 38).
  **Everything about Yucatán is worked out at its old place**: the coast (`oldCoast` with the old `LANDS`, `NECK`, at
  x − `YUC_DX`), drama and rolling noise (`sh`), its city rivers (`R.sh`), and in `genChunk` every per-column hash and
  bump (`hx(bx)`, west of the overlap's middle), the ore layers (`cxh`), its cities' gardens (`P.draw`) and its hidden
  places (`MAPS.world.siteShift`: nine 1.6 km cells). So Yucatán chunks come out block for block as before, just moved.
  **Saves** (`layout: 3`): `moveYucatan` shifts everything west of x 40 km (edits, chests, books, fert, paths, keep lists,
  things on the ground, and a walk over homes, villagers and their plans, animals, the story, farms, buildings, spawn…
  for `[x, …]` arrays and `x`/`z` keys); a copy is kept under `polis-world-3-before-yucatan-moved`. **Villages**
  (`villages.js`; `villageAt`, `allVillages`, `villagesNear` in `geo.js`): one chance in each 6 km square (`VCELL`), on
  fairly level dry ground away from cities, hidden places and anything built before (`KEEP5`, `terrain: 5`, `keep5`,
  `cells5` to the workers); 73 in the world, named from `VILLAGE_NAMES` per land. Each is a well, 5–8 houses in the
  land's style facing it, dirt paths, two fenced fields, levelled ground blending out over 12 m (`villageGround`,
  `villageColumn`, built in `genChunk`; no trees within it). Walking in finds it (`G.found` `village:<id>`, a star); its
  people are wanderers of type `'local'` (`VILLAGE_FOLK`, `VILLAGE_TALK`: talk, trade, "Can I stay here?" sets your
  spawn point there). Villages show on the map (`.pin.village`, travel once found) and on the choose-a-home map
  (`.wpvillage`); a story's burnt village is moved off any village.
- Test 52 (26 Dec): **one land mass, repositioned** (William: test 51 still looked like separate lands joined by necks).
  The Maya lands, Europe and Asia in a row and Egypt straight below Europe (`PARTS`: Yucatán back at [0, 0], Egypt at
  [39.4, 39.5]; `OWN` without overlaps; `WORLD_VIEW` 120 × 80). Where two squares meet (`JOINS`: x 40 between Yucatán
  and Europe, z 39.75 between Europe and Egypt) there's no coast, and any sea of either land's own map within 6 km of the
  join (fading out by 12) is lifted to land (`joinAt`, the lift in `sampleWorld`; the lifted land takes its biome from
  its land's `climate`), so the coast only runs round the outside; the Mediterranean is a lake-like inland sea. Test 51's
  overlap (`MERGE`) is gone. Each land's ground is still worked out where it was drawn before test 51 (`MOVED` km, new −
  old, in whole 1.6 km cells: Egypt [−17.6, 8]): coasts from `oldCoast` (`ROW_LANDS` for the row, Egypt's own rectangle
  for Egypt), drama and rolling noise (`sh` = [x, z]), the canal to the Nile, every per-column hash in `genChunk` (`ux`,
  `uz`, `cxh`, `czh`), city gardens (`P.draw.sx/sz`) and hidden places (`siteShift(i, j)`). Checked: every city plan the
  same, Yucatán's and Egypt's land unchanged away from the joins (`tools/tests/ground/moved.mjs`). **Saves** (`layout:
  4`): `moveRegion` moves what was in Egypt's old square (and test 51's Yucatán back), z as well as x (an array's z is
  told from a y by being over 1200); a copy under `polis-world-3-before-lands-moved`. Villages come out at 96.
- Test 53 (26 Dec): **the mouse slipping away.** Where a browser won't hold the mouse (the game looks round by moving
  it, `input.freeLook`), the pointer used to run off the edge of the window and the game let go. Now leaving by an edge
  keeps the view turning that way (`mouseleave` keeps `edgeAt` on the edge it left by; `blur` stops it), and the first
  click while looking round that way fills the screen (`goFullScreen`, once a session) and asks for the mouse again on
  `fullscreenchange`. Chromium still takes the lock on the first click (`tools/tests/game/lock.mjs`; `lock2.mjs` refuses
  the lock and checks the view keeps turning with the pointer outside the window).
- Test 54 (26 Dec): **the mouse can't run off in the app.** A web view can't hold the mouse, so the app reads it itself:
  `PolisWorld2Mouse` in the app's `PolisWorld2View.swift` listens to GameController's `GCMouse` (movement keeps coming
  with the pointer against the screen's edge) and calls `window.polisNative.look(dx, dy)` in `game.js` (turns you,
  y flipped; once it has been called, `nativeLook` turns off the move-to-look and edge turning so nothing turns twice),
  and hides the pointer over the web view while you play (`UIPointerInteraction`, style `.hidden()`), told by
  `updateCursor` through the `polis` message handler (`{ hidePointer }`). In a browser only the browser's own mouse lock
  can stop the pointer; Chrome takes it on the first click.
- Test 55 (29 Dec): **animals rising into the sky.** Test 45 made `footGround` return `Infinity` when a foot is over a
  tree (so leaves are a wall to walk into), but the same call also gave the floor an animal stands on, so a rhino with one
  corner under a low branch was lifted 6 m a second, set down by `unstickFromTree` in the canopy, and lifted again. The
  floor call now passes `floor = true`: a tree there counts as the ground under it (`floorUnder`). Check:
  `node tools/tests/game/t55unit.mjs [game.js]` (the old code lifts it 60 m in 10 s; now 0).

## The other two versions

The same game exists twice more, and they do **not** share code:

- **The iPhone app** — Swift/SceneKit, in the `RomanCityBuilder` repo on William's Mac,
  branch `block-world`. Features often get built here first and ported there afterwards.
- **An earlier web version** written by another assistant, in `RomanCityBuilder/web`.

When William asks for something "in both", he means this one and the iPhone app.
