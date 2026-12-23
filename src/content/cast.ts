export type CharacterId =
  | 'marge' | 'penelope' | 'lorraine' | 'zane' | 'chip' | 'sal' | 'toni' | 'bloom' | 'kiki' | 'dev'
  | 'rudy' | 'edna' | 'gil' | 'morty' | 'brenda' | 'gus' | 'priya' | 'dale' | 'quill' | 'delphine'
  | 'nell' | 'skip' | 'coco' | 'sterling';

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
  sterling: { name: 'Sterling Worthington', role: 'Landlord, and very sorry about Morty' },
};
