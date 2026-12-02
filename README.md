# LMAObeans

A wobbly 3D obstacle-course party game with a ranked ladder. It runs in a web browser (including a school Chromebook) with nothing to install and no build step. All the 3D models, textures, music and sounds are made by code when the game starts.

You play as a **bean**: a glossy jelly-bean with a lighter belly, little arms and legs, and big googly eyes. Each match drops 20 beans into a series of rounds until one of them wins the crown.

## How to run it

Open `index.html` in a browser. If your browser blocks local files, serve the folder:

```bash
python3 -m http.server 8000
```

Then go to `http://localhost:8000`. It also works on GitHub Pages: turn Pages on for the branch and open the page. To play online with friends, everyone needs to open the same copy of the game, so a GitHub Pages link is the easiest way to share it.

## A match

| Round | What happens | Who goes through |
|---|---|---|
| 1. Race | 20 beans race over a random obstacle course | First 12 over the line |
| 2. Race or survival | Another race, **Tumble Tiles** or **Spin Cycle** | 6 |
| 3. Final | **Crown Climb** (first to grab the crown), Tumble Tiles or Spin Cycle (last one standing) | 1 winner 👑 |

- **Races** are built at random from 9 obstacle sections: Sweeper Spin (jump the spinning bars), Swing Street (giant pendulums), Hop Islands (some move), Rolling Hill (conveyor belts and rolling balls), Turntables (spinning discs), Boxing Lane (punching walls), Boing Gap (bounce pads up to a ledge), Slide Doors (moving gaps in walls) and Breezy Beams (fans blow you sideways). Fall off and you restart at the last checkpoint flag.
- **Tumble Tiles:** five floors of hexagon tiles. A tile drops shortly after you step on it, so keep moving and hop. Fall through the bottom floor and you are out.
- **Spin Cycle:** a round stage with a spinning sweeper. Jump the low red bar, stay on the ground when the high yellow bar comes round. It speeds up over time.

Ranked and Quick Play lobbies are filled with bots. To play against real people, use **Play with Friends** (below).

## Play with Friends (online)

1. One person clicks **Play with Friends → Host a party** and gets a 5-letter code, like `CNAY6`.
2. They send the code (or the **invite link**, which joins automatically) to their friends.
3. Friends click **Play with Friends**, type the code and press **Join**. Up to 8 people per party.
4. The host picks the bots (**None, Easy, Normal or Hard**) and presses **Start match**.

- With bots on, the match is the usual 20 beans and 3 rounds, with bots filling the empty spots. With no bots, the rounds shrink to fit (2–3 players go straight to a final, 4–7 get a race and a final).
- If you're knocked out, you keep watching your friends until the match ends. At the end everyone sees the party standings.
- Party matches count toward crowns and unlocks, but not toward your rank.
- If someone's connection drops, a bot takes over their bean. If the host leaves, the party ends.
- The menu (Esc) doesn't pause an online game.

**How it works:** the browsers connect directly to each other (WebRTC) using [PeerJS](https://peerjs.com). A free public PeerJS server introduces the players to each other, and PeerJS's relay servers help when a direct connection isn't possible. The host's game runs the match, the rules and the bots. Each player's own bean moves on their own computer, so the controls feel instant, and its position is sent to the host, which shares everyone's positions back out 20 times a second.

**If it won't connect:** some school and office networks block this kind of connection. Try a different network (for example a phone hotspot). Keep the host's game tab open and in front; browsers slow down background tabs.

**Running your own matchmaking server (optional):** install the [PeerJS server](https://github.com/peers/peerjs-server) and add `?peerhost=your.server&peerport=443&peerpath=/` to the game's address (add `&peersecure=0` for plain http). Everyone in the party needs to use the same address.

## Ranked (MMR)

Ranked runs on **MMR** (matchmaking rating, Elo-style). Everyone has one, and you start at 1000.

| Rank | MMR | Divisions |
|---|---|---|
| Bronze | below 950 | III, II, I |
| Silver | 950–1099 | III, II, I |
| Gold | 1100–1249 | III, II, I |
| Platinum | 1250–1399 | III, II, I |
| Diamond | 1400–1549 | III, II, I |
| Masters | 1550 and up | none: you get a number, #1, #2, #3… |

- **Your rank is your MMR.** Each division is 50 MMR wide, so when your MMR crosses a line you're promoted or demoted.
- **After every ranked match** your MMR changes based on how you placed against everyone else's MMR. Beating higher-rated players earns more; losing to lower-rated players costs more. In an evenly matched lobby, 1st is worth about +28 and last about −28, and a middle finish about 0.
- **Placement matches:** in your first 5 ranked matches your MMR moves about 2.5 times faster, then your rank appears.
- **Matchmaking:** Ranked lobbies are filled with bots near your MMR, and higher-rated bots are faster and better at dodging.
- **You can see everyone's MMR:**
  - **Lobby:** every player with their rank and MMR (highest first), plus the lobby average, the MMR range and how much is at stake: what you'd gain for 1st and lose for last.
  - **In a match:** a name tag with MMR over every nearby bean (Settings can turn the tags off), and hold **Tab** (or tap 👥 on a touchscreen) for a scoreboard of every player's rank, MMR and status.
  - **Between rounds and on the results screen:** everyone's MMR. The results screen also explains your change: your place, the place your MMR predicted, how many players you beat, the lobby average, and the MMR gained or lost.
- **Masters:** from 1550 MMR your MMR also puts you on the season's **Masters ladder**, so your rank reads "Masters #22" and so on. The other 250 Masters players on that ladder are bot players (about 1550–2400 MMR) who keep playing as you do, so your number can move.
- **Leaving a ranked match** counts as being knocked out at your current place.
- The **Ranks** screen shows your banner and rank, the MMR range of each rank, season stats (matches, crowns, finals, top-3s, average and best place, peak rank, MMR, peak MMR), your ranked card collection, the Masters ladder (top 10 plus the players around you) and your recent matches with their MMR changes.
- Progress is saved in your browser on that computer. Settings has a button to reset it.

**Rewards:** reaching each tier unlocks a colour and a hat (Propeller at Silver, Horns at Gold, Halo at Platinum, Star Tiara at Diamond, Masters Laurel at Masters). Winning a crown unlocks the Crown hat, 5 crowns the Top Hat.

### Ranked cards, banners and titles

- **Ranked cards:** reaching a rank for the first time earns its card: Bronze, Silver, Gold, Platinum, Diamond and Masters, plus special **Masters Top 10** and **Masters #1** cards. They're kept in your collection on the Ranks screen.
- **Your banner** is your nameplate. It shows your name, an equipped ranked card, a title, and your rank (with your Masters number once you're there). It's on the main menu (click it to change it), on the Ranks screen, and in online parties your friends see it.
- **Customise it** in **Style → Banner**: pick a background, equip a ranked card and choose a title.
  - **Backgrounds:** Candy, Sky, Mint, Grape and Night to start; Party Stripes (5 matches), Best Friends (a match with friends), Confetti (first crown), Royal (5 crowns), one per rank (Bronze Shine … Masters Flame) and Number One for the Masters #1.
  - **Titles:** Rookie, Professional Bean and Full of Beans to start; Party Animal, Regular, Marathon Runner, First Crown, Crown Collector, Finalist, one per rank (Bronze Brawler, Silver Sprinter, Golden Bean, Platinum Pro, Diamond Dasher, Master Bean), Top 10 Master and The #1 Master.
- New cards, backgrounds and titles appear on the results screen the moment you unlock them.

## Other modes

- **Play with Friends:** online parties, see above.
- **Quick Play:** the same 3-round match with relaxed bots and nothing on the line.
- **Practice:** pick Race, Tumble Tiles or Spin Cycle and play one round with 7 easy bots.
- **Style:** pick your name, colour, hat and eyes, and design your banner.

## Controls

| Key | Action |
|---|---|
| <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrows | Move |
| <kbd>Space</kbd> | Jump |
| <kbd>Shift</kbd> or <kbd>E</kbd> | Dive (a burst forward, once per jump) |
| Mouse | Look around (click the game to lock the mouse, or drag) |
| <kbd>Esc</kbd> or <kbd>P</kbd> | Pause |
| <kbd>F</kbd> (hold) | Fast-forward while watching after you qualify |
| <kbd>Tab</kbd> (hold) | Scoreboard: every player's rank and MMR |

On a touchscreen there's a joystick on the left, drag on the right to look, and Jump and Dive buttons.

## 3D without WebGL (the default)

By default the game draws with its own 3D renderer, which uses the browser's ordinary 2D canvas instead of WebGL (the browser's built-in 3D graphics). It's the same 3D world: same camera, mouse look, courses and beans, with flat-shaded shapes instead of textures and shadows. The **Graphics** setting controls its resolution (Low draws at 60%, Medium 80%, High full size).

To use WebGL instead (sharper, with shadows), tick **Settings → Use WebGL 3D** (the game reloads), or open the game with `?webgl` at the end of the address. If WebGL turns out not to work (it's switched off, blocked, or doesn't draw), the game goes back to 3D without WebGL by itself. `?nowebgl` always forces 3D without WebGL.

## Which version am I playing?

- The main menu shows the version and graphics mode in the top-right corner, for example **v1.7 · 3D without WebGL**. Settings shows it too, with the release date.
- The loading screen shows the version while the game starts. If a file fails to load or the game hits an error while starting, the loading screen says what went wrong instead of staying blank.
- The game checks for a newer version when it starts and every 5 minutes on the menu. If there is one, a bar appears at the bottom: **Update now** reloads the newest version (it skips the browser's saved copy).

When making a new version, change the number in `js/version.js`, `version.json` and the `?v=` on every script and stylesheet in `index.html`.

## Settings

Music and sound volume, camera speed, invert camera, graphics quality (Low turns off shadows and lowers resolution for slow computers), Use WebGL 3D, FPS counter, the version, and resetting ranked progress.

## Files

| File | What it does |
|---|---|
| `index.html`, `css/style.css` | Page, menus and HUD |
| `js/main.js` | Start-up, main loop, moving between menus, matches and rounds |
| `js/match.js` | A match: the lobby, the 3 rounds, places |
| `js/round.js` | One round: rules, camera, qualifying and knock-outs; online it also mirrors the host's game |
| `js/online.js` | Online parties: hosting, joining, party codes, heartbeats, sending game state between players |
| `js/ranked.js` | MMR, ranks, placements, the Masters ladder, stats and history |
| `js/arenas.js`, `js/segments.js`, `js/kit.js` | The race course builder and its 9 obstacle sections, Tumble Tiles, Spin Cycle |
| `js/physics.js` | A small physics engine for round characters and moving obstacles |
| `js/bots.js` | Bot brains for races, tiles and the spinner |
| `js/character.js`, `js/cosmetics.js` | The beans; their hats, eyes, colours, ranked cards, banners and titles |
| `js/gfx.js`, `js/menu.js` | Materials, generated textures, sky and scenery, the menu scene |
| `js/soft3d.js` | The default 3D renderer (draws with the 2D canvas, no WebGL) |
| `js/version.js`, `version.json` | The game version and the file used to check for a newer one |
| `js/ui.js` | Menus, rank emblems, cards and banners, the lobby, scoreboard, results and MMR animations |
| `js/audio.js`, `js/input.js` | Generated sound effects and music; keyboard, mouse and touch |
| `js/lib/three.min.js` | [three.js](https://threejs.org) r149 (MIT licence) |
| `js/lib/peerjs.min.js` | [PeerJS](https://peerjs.com) 1.5.5 (MIT licence) |

For testing, `index.html?autoplay` lets a bot drive your bean, and `WR.sim(10)` in the browser console runs 10 seconds of the current round instantly.
