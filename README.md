# Wobble Rush

A wobbly 3D obstacle-course party game with a ranked ladder. It runs in a web browser (including a school Chromebook) with nothing to install and no build step. All the 3D models, textures, music and sounds are made by code when the game starts.

You play as a **Wobbler**, a round jelly-drop with big eyes. Each match drops 20 Wobblers into a series of rounds until one of them wins the crown.

## How to run it

Open `index.html` in a browser. If your browser blocks local files, serve the folder:

```bash
python3 -m http.server 8000
```

Then go to `http://localhost:8000`. It also works on GitHub Pages: turn Pages on for the branch and open the page.

## A match

| Round | What happens | Who goes through |
|---|---|---|
| 1. Race | 20 Wobblers race over a random obstacle course | First 12 over the line |
| 2. Race or survival | Another race, **Tumble Tiles** or **Spin Cycle** | 6 |
| 3. Final | **Crown Climb** (first to grab the crown), Tumble Tiles or Spin Cycle (last one standing) | 1 winner 👑 |

- **Races** are built at random from 9 obstacle sections: Sweeper Spin (jump the spinning bars), Swing Street (giant pendulums), Hop Islands (some move), Rolling Hill (conveyor belts and rolling balls), Turntables (spinning discs), Boxing Lane (punching walls), Boing Gap (bounce pads up to a ledge), Slide Doors (moving gaps in walls) and Breezy Beams (fans blow you sideways). Fall off and you restart at the last checkpoint flag.
- **Tumble Tiles:** five floors of hexagon tiles. A tile drops shortly after you step on it, so keep moving and hop. Fall through the bottom floor and you are out.
- **Spin Cycle:** a round stage with a spinning sweeper. Jump the low red bar, stay on the ground when the high yellow bar comes round. It speeds up over time.

Lobbies are filled with bots. There are no real online players, because a static web page has no server to connect people.

## Ranked

| Tier | Divisions | RP lost per match (entry cost) |
|---|---|---|
| Bronze | III, II, I | none |
| Silver | III, II, I | 4 |
| Gold | III, II, I | 8 |
| Platinum | III, II, I | 12 |
| Diamond | III, II, I | 16 |
| Champion | none, RP keeps counting | 20 |

- **Placement matches:** your first 5 ranked matches place you (as high as Gold I) based on how you did.
- **Rank Points (RP):** each division needs 100 RP. You earn RP for your placement (1st = 60, down to 1 for 20th), plus a **+15 crown bonus** for winning. From Silver up, each match has an entry cost, so a poor finish can lose RP.
- **Skill rating (MMR):** a hidden Elo-style rating that goes up when you beat bots rated above you. Ranked lobbies are filled with bots near your skill rating, and bot skill controls their speed, reaction time and how often they notice hazards. If your skill rating is above your rank you climb faster (skill bonus); if it's below, gains are smaller.
- **Final streak:** reaching the final in matches in a row adds bonus RP.
- **Demotion shield:** after a promotion you can't drop a division for 3 matches. Without a shield, going below 0 RP drops you one division (to 75 RP). Bronze never loses RP.
- **Leaving a ranked match** counts as being knocked out at your current place.
- The **Ranks** screen shows your rank, the ladder, season stats (matches, crowns, finals, top-3s, average and best place, peak rank, skill rating) and your recent matches.
- Progress is saved in your browser on that computer. Settings has a button to reset it.

**Rewards:** reaching each tier unlocks a colour and a hat (Propeller at Silver, Horns at Gold, Halo at Platinum, Star Tiara at Diamond, Champion Laurel at Champion). Winning a crown unlocks the Crown hat, 5 crowns the Top Hat.

## Other modes

- **Quick Play:** the same 3-round match with relaxed bots and nothing on the line.
- **Practice:** pick Race, Tumble Tiles or Spin Cycle and play one round with 7 easy bots.
- **Style:** pick your name, colour, hat and eyes.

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
| `js/round.js` | One round: rules, camera, qualifying and knock-outs |
| `js/ranked.js` | Ranks, RP, skill rating, placements, stats and history |
| `js/arenas.js`, `js/segments.js`, `js/kit.js` | The race course builder and its 9 obstacle sections, Tumble Tiles, Spin Cycle |
| `js/physics.js` | A small physics engine for round characters and moving obstacles |
| `js/bots.js` | Bot brains for races, tiles and the spinner |
| `js/character.js`, `js/cosmetics.js` | The Wobblers, their hats, eyes and colours |
| `js/gfx.js`, `js/menu.js` | Materials, generated textures, sky and scenery, the menu scene |
| `js/ui.js` | Menus, rank emblems, lobby, results and RP animations |
| `js/audio.js`, `js/input.js` | Generated sound effects and music; keyboard, mouse and touch |
| `js/lib/three.min.js` | [three.js](https://threejs.org) r149 (MIT licence) |

For testing, `index.html?autoplay` lets a bot drive your Wobbler, and `WR.sim(10)` in the browser console runs 10 seconds of the current round instantly.
