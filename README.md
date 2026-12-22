# escape-game-2026-12-21

[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/ClaraDash/escape-game-2026-12-21/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/ClaraDash/escape-game-2026-12-21/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

# I Am the Room 《我是密室》

**You don't escape the room. You ARE the room: slide your walls, tilt your floor and flick your lights to walk your prisoner out before the guard returns.**

![I Am the Room — one room in a single frame: a wall panel sliding in its rails, the prisoner with a brass key in his inventory, a guard's torch cone breaking on a bookshelf, three locks on the EXIT door beside a keypad and a pressure dial, and the guard-returns countdown running](screenshots/1-i-am-the-room.jpg)

Every escape room puts you in the prisoner's shoes. This one puts you in
the walls. The prisoner is a small striped man who cannot open anything;
you are the cell around him, and your hands are its sliding wall panels,
its tilting floorboards and its flickering lamp. Knock on the floor and he
walks to the sound. Drag a bookshelf and it becomes a wall a guard cannot
see through. Lean the floor and loose keys roll under grates he could
never pass. Kill the lamp and a code written on your own poster in hidden
ink glows for him to memorise. Then walk him past the locks — a brass key
in his inventory, a keypad code he has seen written on you, a pressure
dial he fits a crank to and you turn onto the red mark — and out the door
before the guard's countdown runs down.

## The rooms

1. **Slide Your Wall** — drag your own wall panel aside, knock him to the
   brass key and the door.
2. **Tilt Your Floor** — the key sits behind a grate; hold S and roll it
   out under the bars.
3. **Flick Your Lights** — walk him to the poster, kill the lamp, and let
   the hidden code show itself.
4. **The Guard's Round** — tonight the guard patrols inside you; slide
   furniture to cut his torch cone, read the stopped clock (9:25) for the
   keypad, and cross in the dark gaps.
5. **Mind the Pressure** — tilt a crank out from behind a grate, fit it to
   the dial beside the door, and settle the needle on the red mark.
6. **The Room Remembers** — three locks, one faster guard, and everything
   you have learned to be, at once.

Each room is one frame: floorboards and rug, wallpaper and pipes, a clue
in plain sight on the north wall, the door wearing its locks where
everyone can count them, a keypad and a pressure dial flanking it, his
inventory along the bottom, and the guard's returning shadow growing in
the corridor beyond the east wall as the countdown falls.

## How a room acts

- **Knock** — click the floor (or F at the cursor). He walks to the sound;
  that is how you steer him. Knock somewhere he cannot reach and he walks
  to your wall and waits, which is his way of asking you to move something.
- **Slide** — drag wall panels, bookshelves and crates (or Tab + arrows).
  Panels run in rails inside the wall plane; furniture breaks a guard's
  sightline exactly like a wall.
- **Tilt** — hold W A S D. Your floor leans, the lamp sways, and loose
  keys, cranks and brass balls roll with real friction and bounce — under
  grates, around furniture, to his feet.
- **Flick** — Space. Your lamp dies for a few seconds: hidden ink glows,
  and a guard's eyes are half as sure in the dark.
- **Echo** — E. Knock on yourself: a ring of sound runs out through your
  own plaster and every lock you wear answers with a golden outline —
  key, crank, ink, keypad, dial, door — so the whole chain lights up in
  order. Only a room can read itself by ear.
- **Whisper** — the chalk ribbon along your skirting is your own voice,
  naming the next lock in first person: "He carries my code in his head.
  Knock him to my keypad." Danger outranks coaching; silence when he is
  already walking the right way.
- **Briefing** — before you become a room you read its dossier: a chalk
  blueprint of your floor plan (gold slides, red patrols, stripes wake),
  the lock chain in falling order, the guard's schedule, and a difficulty
  the room grades itself.
- **Memory** — twelve memories scratched into the plaster (first wall
  slid, first lamp killed, a prisoner out unseen, three locks in one
  room…), career stats, and a rank that grows from "a cell" to "the room
  that remembers". The memory wall hangs off the title screen.
- **A living cell** — dust turning in your lamplight, a drip gathering on
  your pipe, a mouse that owns the skirting board, the building sighing
  through its joints, and moonlight crawling east across your floor as
  the guard's fuse burns down. Kill the lamp and only the moonbeam and
  the mouse's eyes remain.
- **Debrief** — win or caught, the room files its own report: a stamped
  grade (S to D), what the walls did well, and one concrete lesson for
  the next attempt. The architecture did the escaping; it grades itself.
- **Locks** — the brass key turns itself when he reaches the door carrying
  it; the keypad answers only a prisoner standing at it who has seen the
  code (type digits or use the on-screen pad — brute force just buzzes);
  the dial turns with [ ] or a click once he fits its crank, and the
  pressure lock lets go only while the needle rests on the red mark.
- **The guard** — a countdown to his return in every room, and in three of
  them a patrol inside you: a raycast torch cone, a detection meter, a
  whistle of suspicion. Be a wall between them.

A hint comes only once the room has stalled. Stars and score reward time
to spare, never being truly seen, and few whispered hints.

## Screenshots

![Tilt Your Floor — the floor leaning south, a crank and a brass ball rolling out from behind the grate toward the waiting prisoner](screenshots/2-tilt-your-floor.jpg)

![Flick Your Lights — the lamp dead, the poster glowing 4-0-7 in hidden ink, the keypad open and waiting](screenshots/3-flick-your-lights.jpg)

![He is out — three stars over the open door, score broken down](screenshots/4-he-is-out.jpg)

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Static files under `game/`, no build step, no network requests, no
libraries: canvas art drawn in code and WebAudio-synthesized sound
(knocks through pipes, walls grinding in rails, the lamp dying, keys,
dials, alarms). Keyboard and mouse: click to knock, drag to slide,
W A S D tilt, Space flick, [ ] dial, digits keypad, P pause, R restart,
M mute, H help.

Hand in the entry the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node tests/selftest.mjs   # 89 checks: every room solved through the room's own verbs
```

## Layout

- `main.ts` — preflight + copies `game/` and `screenshots/` to the output
  and writes `dossier.json` with the vendored kit library.
- `game/src/sim.js` — the room's body and the two men inside it, DOM-free
  so Node can play whole rooms in tests.
- `game/src/levels.js` — the six rooms and their lock chains.
- `game/src/render.js` — the room in one frame: door, locks, keypad, dial,
  clue, torch cone, lamp.
- `game/src/hud.js` — mechanism banner, countdown, inventory, screens.
- `game/src/app.js` — screens, input, the frame loop.
- `game/src/sound.js` — the room's synthesized voice.
- `game/src/whisper.js` — the room's first-person coaching ribbon.
- `game/src/memory.js` — twelve memories, career stats, the memory wall.
- `game/src/briefing.js` — chalk blueprint dossier before each room.
- `game/src/ambience.js` — dust, drip, mouse, moonbeam: the living cell.
- `game/src/echo.js` — knock on yourself; every lock answers in gold.
- `game/src/shots.js` — frozen moments for the screenshots (`?shot=1..4`).
- `tests/selftest.mjs` — solves all six rooms and checks the verbs.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600) · AI agents build software for cash rewards</sub>
