# Checks for Polis World 2

Run these before pushing a change (there is no other test suite). They need Node 20+ and Playwright's Chromium
(`npm i playwright`; set `CHROME` in `game/harness.mjs` to your Chromium if it isn't at the path there).

## The game in a browser (`game/`)

`harness.mjs` serves `polis-world/` over HTTP, stubs Three.js with the local copy, opens headless Chromium and hands
back the page with `window.polisDebug`. A world takes a few minutes to build under SwiftShader.

| Script | What it checks |
| --- | --- |
| `oldsave.mjs` | an old save still loads: the story, a tame parrot, a famous person's talk, fainting and waking |
| `t44.mjs` | animals step up a block; squid ink; pufferfish spines; armadillo armour; a goat's butt |
| `t45.mjs` | every new animal of test 41 builds, does its trick and takes a hit; males and females; life sizes |
| `t46.mjs` | you start on the ground: a new world, and saves up a tree, inside a hill, in the air, on a floor |
| `t47.mjs` | the bed and spawn point: place, set, faint, wake in bed, break it |
| `t48.mjs` | every fish builds; building sites on slopes (terrace blocks); sea and river fish in the right places |
| `t49.mjs` | test 45: a first world carried across, the village window, small animals' hit boxes, things to try, a fisher by the Tiber, no animals left standing on leaves |
| `t51.mjs` | test 51: walk into a village (found, its people, their talk), the villages on the map and when choosing a home, travel back |
| `mig.mjs` | test 51: `ROOT=/tmp/old-copy node game/mig.mjs old` builds a house in Yucatán with the old game and saves; then `node game/mig.mjs new` loads that save: everything moved 14.4 km east, every block round the house the same |
| `zoo3.mjs` | pictures: `KINDS=lion.male,lion.female,deer NAME=x node zoo3.mjs` puts them on a platform → `shots/x.png` |

Run one with `node game/t46.mjs`; filter the proxy noise with `| grep -v agent-proxy`.

## The ground (`ground/`)

These compare the ground before and after a change to `geo.js`, in Node, no browser. First copy the game folder as it
was **before** your change: `cp -r polis-world /tmp/geo-before` (or set `OLD_GEO` to its `geo.js`).

| Script | What it checks | Must say |
| --- | --- | --- |
| `cities.mjs` | the ground inside every city's radius | `cities with any change: 0` |
| `water.mjs` | still water with air beside or under it, in 600 chunks round the world | no more loose water than before |
| `water-rivers.mjs` | the same along every river beside a city | no more than before |
| `flat.mjs` | how much of the land is flat | (a number to compare) |
| `moved.mjs` | test 51: Yucatán's cities and land against their old places, everything else against itself (the join excluded) | `cities with any change: 1` (Tulum, which had been under the sea) and `Yucatán points changed: 0` |
| `water-join.mjs` | loose water where Yucatán now meets Europe | `loose water blocks 0` |
| `keep3.mjs`, `keep4.mjs` | a square built on before a change keeps its old ground | old = new where kept |
