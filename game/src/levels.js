// levels.js — the six rooms you are. You are never the prisoner: every room
// is one frame, and your hands are its sliding walls, its tilting floor and
// its flickering lamp. Each room chains two or three locks (a brass key, a
// keypad code hidden in plain sight, a pressure dial) and the prisoner you
// guide carries what he finds in the inventory bar.
//
// Tile grid is 18 x 11. Border tiles are the room's own walls; the exit
// door sits in the east wall at tile (17,5), the keypad just north of it,
// the pressure dial just south. Grates stop people but loose things roll
// under them when the floor tilts — that is the room's favourite trick.

export const GRID_W = 18;
export const GRID_H = 11;
export const DOOR = { x: 17, y: 5 };
export const KEYPAD_ZONE = { x: 16.5, y: 4.5 };
export const DIAL_ZONE = { x: 16.5, y: 6.5 };

const wallColumn = (x, ys) => ys.map((y) => [x, y]);
const grateRow = (y, x0, x1) => {
  const out = [];
  for (let x = x0; x <= x1; x++) out.push([x, y]);
  return out;
};

export const LEVELS = [
  {
    id: 'slide',
    name: 'Room 1 · Slide Your Wall',
    sub: 'The prisoner cannot open you. You open yourself.',
    time: 150,
    locks: ['key'],
    prisoner: [2.5, 5.5],
    walls: wallColumn(9, [1, 2, 3, 4, 6, 7, 8, 9]),
    grates: [],
    blocks: [
      { kind: 'panel', x: 9, y: 5, axis: 'v', allowWall: true },
      { kind: 'crate', x: 5, y: 8, axis: 'free' },
    ],
    furniture: [
      { kind: 'bed', x: 1, y: 1 }, { kind: 'bed', x: 2, y: 1 },
      { kind: 'table', x: 13, y: 8 }, { kind: 'chair', x: 12, y: 8 },
      { kind: 'plant', x: 16, y: 1 }, { kind: 'sink', x: 1, y: 9 },
    ],
    items: [{ kind: 'key', x: 12.5, y: 5.5 }],
    clue: null,
    guard: null,
    objective: 'Slide your wall panel aside (drag it, or Tab + arrows), then knock the floor to walk him to the brass key and the door.',
    hint: 'You are the room: drag the riveted wall panel up or down. Then click the floor beyond it — a knock is an order he understands.',
    palette: { wall: '#4a4238', wallDark: '#332c24', floorA: '#6b5a44', floorB: '#5d4e3a', rug: '#7a3b3b', accent: '#e8b34b' },
  },
  {
    id: 'tilt',
    name: 'Room 2 · Tilt Your Floor',
    sub: 'The key is behind your grate. He cannot reach it. Your floor can.',
    time: 150,
    locks: ['key'],
    prisoner: [3.5, 6.5],
    walls: wallColumn(9, [1, 2, 3]),
    grates: grateRow(3, 10, 16),
    blocks: [
      { kind: 'shelf', x: 6, y: 5, axis: 'free' },
      { kind: 'crate', x: 4, y: 8, axis: 'free' },
    ],
    furniture: [
      { kind: 'bed', x: 1, y: 1 }, { kind: 'bed', x: 2, y: 1 },
      { kind: 'table', x: 11, y: 7 }, { kind: 'table', x: 12, y: 7 },
      { kind: 'chair', x: 11, y: 8 }, { kind: 'plant', x: 16, y: 9 },
      { kind: 'sink', x: 1, y: 9 },
    ],
    items: [
      { kind: 'key', x: 13.5, y: 1.6 },
      { kind: 'ball', x: 11.5, y: 1.6 },
    ],
    clue: null,
    guard: null,
    objective: 'Hold S to tilt your floor south: the brass key rolls under the grate. Knock him onto it, then to the door.',
    hint: 'Loose things obey your tilt (W A S D) and roll under grates. People do not. Roll the key out, then knock him to it.',
    palette: { wall: '#3e4642', wallDark: '#2b322f', floorA: '#5f5a4a', floorB: '#524e3f', rug: '#33565e', accent: '#7fd4c1' },
  },
  {
    id: 'lights',
    name: 'Room 3 · Flick Your Lights',
    sub: 'A code is written on you in ink only darkness can read.',
    time: 180,
    locks: ['key', 'code'],
    code: '407',
    prisoner: [2.5, 8.5],
    walls: [...wallColumn(8, [1, 2, 3]), ...wallColumn(8, [7, 8, 9])],
    grates: [],
    blocks: [
      { kind: 'shelf', x: 8, y: 5, axis: 'free' },
      { kind: 'crate', x: 12, y: 8, axis: 'free' },
    ],
    furniture: [
      { kind: 'bed', x: 1, y: 1 }, { kind: 'bed', x: 2, y: 1 },
      { kind: 'table', x: 14, y: 2 }, { kind: 'chair', x: 14, y: 3 },
      { kind: 'plant', x: 16, y: 9 }, { kind: 'sink', x: 1, y: 5 },
    ],
    items: [{ kind: 'key', x: 13.5, y: 2.5 }],
    clue: { kind: 'poster', x: 3, y: 0, zone: [3.5, 1.6], uv: true, label: 'the poster' },
    guard: null,
    objective: 'Walk him to the poster, flick your lamp (Space) so the hidden code shows, then send him to the key, the keypad and the door.',
    hint: 'Knock him under the poster first. Then Space: your lamp dies for a few seconds and the ink on the poster glows. He memorises what he sees.',
    palette: { wall: '#443c50', wallDark: '#2f2a3a', floorA: '#5d5348', floorB: '#4f463c', rug: '#4b3a6b', accent: '#b79ced' },
  },
  {
    id: 'guard',
    name: 'Room 4 · The Guard’s Round',
    sub: 'Tonight the guard walks inside you. Be a wall between them.',
    time: 210,
    locks: ['key', 'code'],
    code: '925',
    prisoner: [2.5, 8.5],
    walls: [...wallColumn(9, [1, 2, 3]), ...wallColumn(9, [7, 8, 9])],
    grates: [],
    blocks: [
      { kind: 'shelf', x: 7, y: 5, axis: 'free' },
      { kind: 'crate', x: 7, y: 7, axis: 'free' },
    ],
    furniture: [
      { kind: 'bed', x: 1, y: 8 }, { kind: 'bed', x: 2, y: 8 },
      { kind: 'table', x: 13, y: 8 }, { kind: 'chair', x: 13, y: 7 },
      { kind: 'plant', x: 16, y: 1 }, { kind: 'sink', x: 1, y: 1 },
    ],
    items: [{ kind: 'key', x: 3.5, y: 1.6 }],
    clue: { kind: 'clock', x: 14, y: 0, zone: [14.5, 1.6], uv: false, label: 'the stopped clock' },
    guard: { path: [[12.5, 2.5], [12.5, 8.5]], speed: 1.05, pause: 1.6 },
    objective: 'Key first, then east past the guard: slide your bookshelf to break his sightline, read the stopped clock for the code, keypad, door.',
    hint: 'His torch cone is his eyes. A bookshelf between him and the prisoner is a wall he cannot see through — slide yours into the crossing, and knock in the dark gaps.',
    palette: { wall: '#4c3a34', wallDark: '#352722', floorA: '#66503e', floorB: '#574335', rug: '#6e2f28', accent: '#f0a35e' },
  },
  {
    id: 'pressure',
    name: 'Room 5 · Mind the Pressure',
    sub: 'Your pipes hold the third lock. Feed them a crank and a steady hand.',
    time: 210,
    locks: ['key', 'dial'],
    dialTarget: 140,
    prisoner: [9.5, 6.5],
    walls: [...wallColumn(7, [1, 2]), ...wallColumn(12, [1, 2, 3])],
    grates: grateRow(3, 1, 6),
    blocks: [
      { kind: 'shelf', x: 8, y: 5, axis: 'free' },
      { kind: 'crate', x: 14, y: 5, axis: 'free' },
    ],
    furniture: [
      { kind: 'bed', x: 14, y: 1 }, { kind: 'bed', x: 15, y: 1 },
      { kind: 'table', x: 9, y: 8 }, { kind: 'chair', x: 10, y: 8 },
      { kind: 'plant', x: 16, y: 9 }, { kind: 'sink', x: 1, y: 9 },
    ],
    items: [
      { kind: 'crank', x: 3.5, y: 1.6 },
      { kind: 'key', x: 14.5, y: 8.5 },
      { kind: 'ball', x: 5.5, y: 1.6 },
    ],
    clue: { kind: 'gauge', x: 16, y: 0, zone: [16.5, 1.6], uv: false, label: 'the pressure gauge' },
    guard: { path: [[10.5, 8.5], [10.5, 2.5]], speed: 0.95, pause: 1.8 },
    objective: 'Tilt the crank out from behind the grate, walk him to the dial to fit it, then turn your dial [ ] onto the red mark. Key, door.',
    hint: 'The dial beside the door turns only once he fits the crank. Turn it with [ and ] (or click it) until the needle rests on the red mark and the hiss settles.',
    palette: { wall: '#37474d', wallDark: '#263238', floorA: '#5a5c4e', floorB: '#4c4e42', rug: '#2e5e63', accent: '#8fd0e8' },
  },
  {
    id: 'remembers',
    name: 'Room 6 · The Room Remembers',
    sub: 'Three locks, one guard, and everything you have learned to be.',
    time: 260,
    locks: ['key', 'code', 'dial'],
    code: '618',
    dialTarget: 220,
    prisoner: [2.5, 2.5],
    walls: [...wallColumn(10, [1, 2]), ...wallColumn(9, [6, 7, 8, 9])],
    grates: grateRow(3, 11, 16),
    blocks: [
      { kind: 'panel', x: 9, y: 5, axis: 'v', allowWall: true },
      { kind: 'shelf', x: 7, y: 7, axis: 'free' },
      { kind: 'crate', x: 13, y: 7, axis: 'free' },
    ],
    furniture: [
      { kind: 'bed', x: 1, y: 5 }, { kind: 'bed', x: 2, y: 5 },
      { kind: 'table', x: 4, y: 8 }, { kind: 'chair', x: 5, y: 8 },
      { kind: 'plant', x: 16, y: 9 }, { kind: 'sink', x: 1, y: 9 },
    ],
    items: [
      { kind: 'key', x: 3.5, y: 8.5 },
      { kind: 'crank', x: 14.5, y: 1.6 },
    ],
    clue: { kind: 'poster', x: 3, y: 0, zone: [3.5, 1.6], uv: true, label: 'the poster' },
    guard: { path: [[12.5, 8.5], [12.5, 2.5]], speed: 1.3, pause: 1.1 },
    objective: 'All of you, at once: flick the poster code loose, tilt the crank out, slide your wall, hide him from the guard, three locks, door.',
    hint: 'Chain it: poster in the dark, crank by tilt, key from the south-west, shelf as his shield, panel aside, then key, code and dial at the door.',
    palette: { wall: '#40384a', wallDark: '#2c2636', floorA: '#61564a', floorB: '#52483e', rug: '#71364a', accent: '#e8b34b' },
  },
];

export const LOCK_NAMES = { key: 'BRASS KEY', code: 'KEYPAD CODE', dial: 'PRESSURE DIAL' };
export const ITEM_NAMES = { key: 'Brass key', crank: 'Crank handle', ball: 'Brass ball', code: 'Code note' };
