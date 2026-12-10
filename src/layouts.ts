/** Seat plans as data. A new vehicle is a new entry here, not new 3D code. */
export type Kind = 'seat' | 'berth';
export type Deck = 'lower' | 'upper';
export type Status = 'free' | 'taken' | 'female';

export interface Place {
  id: string;
  label: string;
  kind: Kind;
  deck: Deck;
  row: number;
  col: number;   // 0..3 column in the printed plan (gap = aisle)
  x: number;     // metres from the bus centre line; + is the driver's side
  z: number;     // metres behind the front bumper
  price: number;
  status: Status;
}

export interface Coach {
  id: string;
  name: string;
  note: string;
  ac: boolean;
  date: string;
  time: string;
  paint: string;
  trim: string;
  fabric: string;
  length: number;
  height: number; // floor to roof
  places: Place[];
}

const letters = 'ABCDEFGHIJ';
const FRONT = 2.75; // driver and door zone

interface Block {
  kind: Kind; deck: Deck; rows: number; pitch: number; price: number;
  xs: number[]; cols: number[]; label: (row: string, i: number) => string; firstLetter?: number;
}

function block(b: Block): Place[] {
  const out: Place[] = [];
  for (let r = 0; r < b.rows; r++) {
    b.xs.forEach((x, i) => {
      const label = b.label(letters[r + (b.firstLetter ?? 0)], i);
      out.push({ id: label, label, kind: b.kind, deck: b.deck, row: r, col: b.cols[i], x, z: FRONT + r * b.pitch + b.pitch / 2, price: b.price, status: 'free' });
    });
  }
  return out;
}

const nonAc = block({ kind: 'seat', deck: 'lower', rows: 9, pitch: 0.86, price: 950, xs: [-0.94, -0.48, 0.48, 0.94], cols: [0, 1, 2, 3], label: (r, i) => `${r}-${i + 1}` });

const berthXs = [-0.86, 0.22, 0.88];
const berthNo = [1, 3, 4];
const sleeper = [
  ...block({ kind: 'berth', deck: 'lower', rows: 5, pitch: 1.9, price: 2200, xs: berthXs, cols: [0, 2, 3], label: (r, i) => `L-${r}${berthNo[i]}` }),
  ...block({ kind: 'berth', deck: 'upper', rows: 5, pitch: 1.9, price: 2000, xs: berthXs, cols: [0, 2, 3], firstLetter: 5, label: (r, i) => `U-${r}${berthNo[i]}` }),
];
sleeper.find((p) => p.id === 'L-B1')!.status = 'female';

const hybrid = [
  ...block({ kind: 'seat', deck: 'lower', rows: 8, pitch: 1.04, price: 1600, xs: [-0.9, 0.34, 0.88], cols: [0, 2, 3], label: (r, i) => `S-${r}${i + 1}` }),
  // The back row has four seats. Its labels are cut off in the reference picture, so I1..I4 is assumed.
  ...['I1', 'I2', 'I3', 'I4'].map((n, i): Place => ({ id: `S-${n}`, label: `S-${n}`, kind: 'seat', deck: 'lower', row: 8, col: i, x: [-0.9, -0.29, 0.34, 0.88][i], z: FRONT + 8 * 1.04 + 0.52, price: 1600, status: 'free' })),
  ...block({ kind: 'berth', deck: 'upper', rows: 5, pitch: 1.87, price: 2100, xs: berthXs, cols: [0, 2, 3], label: (r, i) => `U-${r}${i + 4}` }),
];

export const coaches: Coach[] = [
  { id: 'classic', name: 'Classic', note: 'Non-AC reclining chairs', ac: false, date: '14 Dec 2026', time: '8:30 pm', paint: '#d63a2b', trim: '#ffe9c7', fabric: '#2f6f8f', length: FRONT + 9 * 0.86 + 0.5, height: 2.2, places: nonAc },
  { id: 'sleeper', name: 'Sleeper', note: 'AC, lie-flat beds', ac: true, date: '16 Dec 2026', time: '9:15 pm', paint: '#0f6a73', trim: '#f2c14e', fabric: '#e8e2d4', length: FRONT + 5 * 1.9 + 0.35, height: 2.55, places: sleeper },
  { id: 'hybrid', name: 'Hybrid', note: 'AC chairs, beds above', ac: true, date: '16 Dec 2026', time: '10:00 pm', paint: '#27479b', trim: '#f4f6fb', fabric: '#8c3b3b', length: FRONT + 9 * 1.04 + 0.5, height: 2.65, places: hybrid },
];
