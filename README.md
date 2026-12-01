# LMAObeans

A wobbly 3D obstacle-course party game with a ranked ladder. It runs in a web browser (including a school Chromebook) with nothing to install and no build step. All the 3D models, textures, music and sounds are made by code when the game starts.

You play as a **Wobbler**, a round jelly-drop with big eyes. Each match drops 20 Wobblers into a series of rounds until one of them wins the crown.

## How to run it

Open `index.html` in a browser. If your browser blocks local files, serve the folder:

```bash
python3 -m http.server 8000
```

Then go to `http://localhost:8000`. It also works on GitHub Pages: turn Pages on for the branch and open the page. To play online with friends, everyone needs to open the same copy of the game, so a GitHub Pages link is the easiest way to share it.

## A match

| Round | What happens | Who goes through |
|---|---|---|
| 1. Race | 20 Wobblers race over a random obstacle course | First 12 over the line |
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

- With bots on, the match is the usual 20 Wobblers and 3 rounds, with bots filling the empty spots. With no bots, the rounds shrink to fit (2–3 players go straight to a final, 4–7 get a race and a final).
- If you're knocked out, you keep watching your friends until the match ends. At the end everyone sees the party standings.
- Party matches count toward crowns and unlocks, but not toward your rank.
- If someone's connection drops, a bot takes over their Wobbler. If the host leaves, the party ends.
- The menu (Esc) doesn't pause an online game.

**How it works:** the browsers connect directly to each other (WebRTC) using [PeerJS](https://peerjs.com). A free public PeerJS server introduces the players to each other, and PeerJS's relay servers help when a direct connection isn't possible. The host's game runs the match, the rules and the bots. Each player's own Wobbler moves on their own computer, so the controls feel instant, and its position is sent to the host, which shares everyone's positions back out 20 times a second.

**If it won't connect:** some school and office networks block this kind of connection. Try a different network (for example a phone hotspot). Keep the host's game tab open and in front; browsers slow down background tabs.

**Running your own matchmaking server (optional):** install the [PeerJS server](https://github.com/peers/peerjs-server) and add `?peerhost=your.server&peerport=443&peerpath=/` to the game's address (add `&peersecure=0` for plain http). Everyone in the party needs to use the same address.

## Ranked

| Tier | Divisions | RP lost per match (entry cost) |
|---|---|---|
| Bronze | III, II, I | none |
| Silver | III, II, I | 4 |
| Gold | III, II, I | 8 |
| Platinum | III, II, I | 12 |
| Diamond | III, II, I | 16 |
| Masters | none: you get a number, #1, #2, #3… | 20 |

- **Placement matches:** your first 5 ranked matches place you (as high as Gold I) based on how you did.
- **Rank Points (RP):** each division needs 100 RP. You earn RP for your placement (1st = 60, down to 1 for 20th), plus a **+15 crown bonus** for winning. From Silver up, each match has an entry cost, so a poor finish can lose RP.
- **Skill rating (MMR):** a hidden Elo-style rating that goes up when you beat bots rated above you. Ranked lobbies are filled with bots near your skill rating, and bot skill controls their speed, reaction time and how often they notice hazards. If your skill rating is above your rank you climb faster (skill bonus); if it's below, gains are smaller.
- **Final streak:** reaching the final in matches in a row adds bonus RP.
- **Demotion shield:** after a promotion you can't drop a division for 3 matches. Without a shield, going below 0 RP drops you one division (to 75 RP). Bronze never loses RP.
- **Masters:** after Diamond I there are no divisions. Your RP keeps counting and puts you on the season's **Masters ladder**, so your rank reads "Masters #22" and so on. The other 250 Masters players on that ladder are bot players who keep playing as you do, so your number can move. Newly promoted players start near the bottom; reaching #1 takes a long winning run.
- **Leaving a ranked match** counts as being knocked out at your current place.
- The **Ranks** screen shows your banner and rank, the tier ladder, season stats (matches, crowns, finals, top-3s, average and best place, peak rank, skill rating), your ranked card collection, the Masters ladder (top 10 plus the players around you) and your recent matches.
- Progress is saved in your browser on that computer. Settings has a button to reset it.

**Rewards:** reaching each tier unlocks a colour and a hat (Propeller at Silver, Horns at Gold, Halo at Platinum, Star Tiara at Diamond, Masters Laurel at Masters). Winning a crown unlocks the Crown hat, 5 crowns the Top Hat.

### Ranked cards, banners and titles

- **Ranked cards:** reaching a rank for the first time earns its card: Bronze, Silver, Gold, Platinum, Diamond and Masters, plus special **Masters Top 10** and **Masters #1** cards. They're kept in your collection on the Ranks screen.
- **Your banner** is your nameplate. It shows your name, an equipped ranked card, a title, and your rank (with your Masters number once you're there). It's on the main menu (click it to change it), on the Ranks screen, and in online parties your friends see it.
- **Customise it** in **Style → Banner**: pick a background, equip a ranked card and choose a title.
  - **Backgrounds:** Candy, Sky, Mint, Grape and Night to start; Party Stripes (5 matches), Best Friends (a match with friends), Confetti (first crown), Royal (5 crowns), one per rank (Bronze Shine … Masters Flame) and Number One for the Masters #1.
  - **Titles:** Rookie, Professional Wobbler and Full of Beans to start; Party Animal, Regular, Marathon Runner, First Crown, Crown Collector, Finalist, one per rank (Bronze Brawler, Silver Sprinter, Golden Bean, Platinum Pro, Diamond Dasher, Master Bean), Top 10 Master and The #1 Master.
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

On a touchscreen there's a joystick on the left, drag on the right to look, and Jump and Dive buttons.

## Settings

Music and sound volume, camera speed, invert camera, graphics quality (Low turns off shadows and lowers resolution for slow computers), FPS counter, and resetting ranked progress.

## Files

| File | What it does |
|---|---|
| `index.html`, `css/style.css` | Page, menus and HUD |
| `js/main.js` | Start-up, main loop, moving between menus, matches and rounds |
| `js/match.js` | A match: the lobby, the 3 rounds, places |
| `js/round.js` | One round: rules, camera, qualifying and knock-outs; online it also mirrors the host's game |
| `js/online.js` | Online parties: hosting, joining, party codes, heartbeats, sending game state between players |
| `js/ranked.js` | Ranks, RP, skill rating, placements, stats and history |
| `js/arenas.js`, `js/segments.js`, `js/kit.js` | The race course builder and its 9 obstacle sections, Tumble Tiles, Spin Cycle |
| `js/physics.js` | A small physics engine for round characters and moving obstacles |
| `js/bots.js` | Bot brains for races, tiles and the spinner |
| `js/character.js`, `js/cosmetics.js` | The Wobblers, their hats, eyes and colours |
| `js/gfx.js`, `js/menu.js` | Materials, generated textures, sky and scenery, the menu scene |
| `js/ui.js` | Menus, rank emblems, lobby, results and RP animations |
| `js/audio.js`, `js/input.js` | Generated sound effects and music; keyboard, mouse and touch |
| `js/lib/three.min.js` | [three.js](https://threejs.org) r149 (MIT licence) |
| `js/lib/peerjs.min.js` | [PeerJS](https://peerjs.com) 1.5.5 (MIT licence) |

For testing, `index.html?autoplay` lets a bot drive your Wobbler, and `WR.sim(10)` in the browser console runs 10 seconds of the current round instantly.
