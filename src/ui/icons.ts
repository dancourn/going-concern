import type { Glyph } from '../content/firsts';

const svg = (inner: string, box = 24): string => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
export const ICON = {
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  gear: svg('<path d="M18.9 10.1L21.7 10.3L21.7 13.7L18.9 13.9L18.3 15.5L20.0 17.7L17.7 20.0L15.5 18.3L13.9 18.9L13.7 21.7L10.3 21.7L10.1 18.9L8.5 18.3L6.3 20.0L4.0 17.7L5.7 15.5L5.1 13.9L2.3 13.7L2.3 10.3L5.1 10.1L5.7 8.5L4.0 6.3L6.3 4.0L8.5 5.7L10.1 5.1L10.3 2.3L13.7 2.3L13.9 5.1L15.5 5.7L17.7 4.0L20.0 6.3L18.3 8.5z" fill="currentColor"/><circle cx="12" cy="12" r="3.200" fill="#fffaf0"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.1"/>'),
  help: svg('<path d="M8.200 8.800a3.800 3.800 0 1 1 5.900 3.200c-1.400.9-2.100 1.500-2.100 2.900M12 18.800v.1"/>'),
  eye: svg('<path d="M2 12q10-13 20 0q-10 13-20 0z"/><circle cx="12" cy="12" r="3"/>'),
  home: svg('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>'),
  minus: svg('<path d="M5 12h14"/>'), plus: svg('<path d="M5 12h14M12 5v14"/>'),
} as const;

const GLYPHS: Record<Glyph, string> = {
  coin: '<circle cx="24" cy="24" r="15" fill="#ffc62e"/><path d="M28 18q-9-4-9 2t9 5-9 6M24 14v20"/>',
  chart: '<path d="M10 36l9-11 7 6 13-18" stroke="#2fc4a0" stroke-width="5"/><path d="M31 12h9v9"/>',
  down: '<path d="M10 13l9 11 7-6 13 18" stroke="#f0483e" stroke-width="5"/><path d="M31 37h9v-9"/>',
  hand: '<path d="M16 9l6 20M32 9l-6 20" stroke="#8f78dc" stroke-width="5"/><circle cx="24" cy="33" r="6" fill="#f0483e"/>',
  bank: '<path d="M8 19l16-9 16 9z" fill="#e9dcf2"/><path d="M12 20v14M20 20v14M28 20v14M36 20v14M8 37h32"/>',
  door: '<rect x="14" y="8" width="20" height="32" rx="2" fill="#f0483e"/><circle cx="30" cy="25" r="1.500" fill="currentColor"/>',
  tie: '<path d="M20 8h8l-2 7 5 18-7 7-7-7 5-18z" fill="#2fc4a0"/>',
  gavel: '<rect x="12" y="12" width="20" height="11" rx="2" transform="rotate(-35 22 17)" fill="#b9784a"/><path d="M27 23l12 13M9 39h18"/>',
  clock: '<circle cx="24" cy="24" r="15" fill="#fff"/><path d="M24 15v9l6 4"/>',
  chain: '<rect x="8" y="18" width="14" height="10" rx="5"/><rect x="28" y="22" width="14" height="10" rx="5"/><path d="M22 12l2 5M29 11l-2 5" stroke="#ffc62e"/>',
  sun: '<circle cx="24" cy="25" r="8" fill="#ffc62e"/><path d="M24 9v4M11 17l3 2M37 17l-3 2M8 34q8-6 16 0t16 0M8 40q8-6 16 0t16 0" stroke="#4f9fe0"/>',
  trophy: '<circle cx="16" cy="22" r="6.500" fill="#e8b04a"/><circle cx="32" cy="22" r="6.500" fill="#e8b04a"/><path d="M13 36h22"/>',
  paper: '<rect x="10" y="9" width="28" height="31" rx="2" fill="#fff"/><path d="M15 17h18M15 24h18M15 31h9"/>',
  mask: '<path d="M8 14q16-6 16 0v12q-7 12-16 0z" fill="#2fc4a0"/><path d="M40 20q-16-6-16 0v12q7 12 16 0z" fill="#f0483e"/>',
  rocket: '<path d="M24 6q10 10 7 24H17Q14 16 24 6z" fill="#fff"/><circle cx="24" cy="19" r="3" fill="#4f9fe0"/><path d="M20 35v5M24 35v7M28 35v5" stroke="#ff8a4a"/>',
  pie: '<path d="M22 12a14 14 0 1 0 14 14H22z" fill="#ffc62e"/><path d="M28 8a13 13 0 0 1 12 12H28z" fill="#f0483e"/>',
  star: '<path d="M24 8l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#ffc62e"/>',
  phoenix: '<path d="M24 40Q8 30 12 12q6 10 12 6 6 4 12-6 4 18-12 28z" fill="#ff8a4a"/><path d="M24 40V26"/>',
  link: '<circle cx="17" cy="17" r="7"/><path d="M22 22l16 16M33 33l4-4M29 29l4-4" stroke="#e8b04a" stroke-width="4"/>',
  crown: '<path d="M9 35l-2-19 10 8 7-13 7 13 10-8-2 19z" fill="#ffc62e"/>',
};

export const glyph = (g: Glyph): string => svg(GLYPHS[g], 48);
