import type { State } from '../sim/types';

export type CharacterId =
  | 'marge' | 'penelope' | 'lorraine' | 'zane' | 'chip' | 'sal' | 'toni' | 'bloom' | 'kiki' | 'dev'
  | 'rudy' | 'edna' | 'gil' | 'morty' | 'brenda' | 'gus' | 'priya' | 'dale' | 'quill' | 'delphine'
  | 'nell' | 'skip' | 'coco' | 'sterling' | 'bea' | 'june';

export const CAST: Record<CharacterId, { name: string; role: string }> = {
  marge: { name: 'Marge Dunmore', role: 'Your accountant' },
  penelope: { name: 'Penelope Crisp', role: 'First Reluctant Bank' },
  lorraine: { name: 'Lorraine Pike', role: 'Landlord' },
  zane: { name: 'Zane Blockwell', role: 'Founder, Synrgy' },
  chip: { name: 'Chip Worthington', role: 'Heir and owner of FRÄNK' },
  sal: { name: 'Sal Moretti', role: 'Sausage supplier' },
  toni: { name: 'Toni Moretti', role: "Sal's kid" },
  bloom: { name: 'Inspector Bloom', role: 'Health department' },
  kiki: { name: 'Kiki Glow', role: '1.2M followers' },
  dev: { name: 'Dev Anand', role: 'Works the grill' },
  rudy: { name: 'Cousin Rudy', role: 'Family, unfortunately' },
  edna: { name: 'Edna Plum', role: 'Regular since 1974' },
  gil: { name: 'Gil Fenwick', role: 'Insurance' },
  morty: { name: 'Uncle Morty', role: 'Deceased' },
  brenda: { name: 'Brenda Voss', role: 'Manager' },
  gus: { name: 'Gus Okafor', role: 'Manager' },
  priya: { name: 'Priya Raman', role: 'Manager' },
  quill: { name: 'Walter Quill', role: 'City tax office' },
  delphine: { name: 'Delphine Sharpe', role: 'Investor, The Deep End' },
  dale: { name: 'Dale Pike', role: 'Manager' },
  nell: { name: 'Captain Nell Plum', role: 'Manager' },
  skip: { name: 'Skip Anand', role: 'Manager' },
  coco: { name: 'Coco Glow', role: 'Manager' },
  sterling: { name: 'Sterling Worthington', role: 'Landlord of most of the view' },
  bea: { name: 'Bea Solano', role: 'Owns eleven ice cream parlors' },
  june: { name: 'June Farrow', role: 'Has one cart' },
};

const did = (key: string) => (s: State): boolean => s.memories[key] !== undefined;
const by = (month: number) => (s: State): boolean => s.month >= month;
/** Time passes, and people get other jobs. The last one that is true is who they are now. */
const LATER: Partial<Record<CharacterId, [when: (s: State) => boolean, role: string][]>> = {
  toni: [[by(48), 'City council, still loud']],
  kiki: [[by(48), '4.8M followers. Tired']],
  zane: [[by(48), 'Founder, again']],
  penelope: [[by(60), 'First Reluctant Bank, corner office']],
  edna: [[by(60), 'Regular since 1974. Still counting']],
  dale: [[did('dale-school'), 'Night school, top of the class'], [did('dale-keys'), 'Opens at six, every day']],
  priya: [[did('priya-chief'), 'In charge of all your numbers']],
  dev: [[did('kept-crew'), 'Cook, and part owner']],
  marge: [[did('marge-partner'), 'Your partner'], [did('marge-porch'), 'Retired. Allegedly']],
  chip: [[(s) => s.stake >= 51, 'Looking for a job'], [did('hired-chip'), 'Works for you now']],
  sterling: [[(s) => s.stake >= 10, 'Landlord. Not sleeping well'], [(s) => s.stake >= 51, 'Your tenant']],
  bea: [[did('with-bea'), 'Your partner in Costa Plenty'], [did('raced-bea'), 'Your rival in Costa Plenty']],
  june: [[did('june-shop'), 'Has a shop of her own']],
};
export const roleOf = (s: State, who: CharacterId): string => LATER[who]?.findLast(([when]) => when(s))?.[1] ?? CAST[who].role;
