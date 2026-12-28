import type { Cue } from '../audio/sound';
import type { CharacterId } from '../content/cast';
import type { Pop } from './burst';

/** One thing you hear or feel, `at` milliseconds after something started to arrive. */
interface Beat { at: number; cue?: Cue; pop?: Pop; shake?: true; fireworks?: number }

/** How each person's card sounds coming in. It belongs with their entrance in entrances.css. */
const KNOCK: Record<CharacterId, Beat[]> = {
  marge: [{ at: 60, cue: 'step' }, { at: 210, cue: 'step' }, { at: 360, cue: 'step' }],
  penelope: [{ at: 0, cue: 'whoosh' }],
  lorraine: [{ at: 0, cue: 'whoosh' }, { at: 330, cue: 'slap' }],
  zane: [{ at: 0, cue: 'vision' }],
  chip: [{ at: 0, cue: 'whoosh' }, { at: 420, cue: 'sparkle' }],
  sal: [{ at: 0, cue: 'ratchet' }, { at: 240, cue: 'slam', shake: true }],
  toni: [{ at: 80, cue: 'boing' }, { at: 220, cue: 'boing' }],
  bloom: [{ at: 220, cue: 'slam', shake: true, pop: 'dust' }],
  kiki: [{ at: 40, cue: 'notify' }],
  dev: [{ at: 0, cue: 'whoosh' }, { at: 280, cue: 'sizzle' }],
  rudy: [{ at: 0, cue: 'step' }, { at: 200, cue: 'skid' }, { at: 380, cue: 'slam', shake: true }],
  edna: [{ at: 20, cue: 'step' }, { at: 280, cue: 'step' }, { at: 520, cue: 'step' }],
  gil: [{ at: 20, cue: 'creak' }, { at: 420, cue: 'whoosh' }],
  morty: [{ at: 0, cue: 'spooky' }],
  brenda: [{ at: 0, cue: 'whoosh' }, { at: 210, cue: 'slam', shake: true, pop: 'dust' }],
  gus: [{ at: 120, cue: 'boing' }],
  priya: [{ at: 40, cue: 'ratchet' }],
  dale: [{ at: 0, cue: 'step' }, { at: 520, cue: 'step' }],
  quill: [],
  delphine: [{ at: 60, cue: 'slash' }],
  nell: [{ at: 0, cue: 'splash' }],
  skip: [{ at: 0, cue: 'splash' }, { at: 340, cue: 'boing' }],
  coco: [{ at: 0, cue: 'ding' }],
  june: [{ at: 0, cue: 'step' }, { at: 130, cue: 'step' }, { at: 260, cue: 'boing' }],
  bea: [{ at: 0, cue: 'whoosh' }, { at: 260, cue: 'ding' }],
  sterling: [{ at: 0, cue: 'spooky' }, { at: 320, cue: 'sparkle' }],
};

/** What you hear and feel when a part of the screen arrives. The first that fits is the one. */
const ARRIVALS: [selector: string, beats: Beat[]][] = [
  ['.extra', [{ at: 0, cue: 'whoosh' }, { at: 410, cue: 'slap', shake: true, pop: 'dust' }, { at: 520, cue: 'paper' }]],
  ['.news:has(.verdict)', [{ at: 0, cue: 'whoosh' }, { at: 310, cue: 'slap', shake: true, pop: 'dust' }, { at: 790, cue: 'stamp' }, { at: 970, cue: 'stamp' }, { at: 1150, cue: 'stamp' }]],
  ['.news', [{ at: 0, cue: 'whoosh' }, { at: 310, cue: 'slap', shake: true, pop: 'dust' }]],
  ['.safe', [{ at: 0, cue: 'whoosh' }, { at: 210, cue: 'slam', shake: true, pop: 'dust' }, { at: 260, cue: 'ratchet' }, { at: 640, cue: 'creak' }]],
  ['.desk', [{ at: 60, cue: 'step' }, { at: 130, cue: 'step' }, { at: 200, cue: 'slap' }]],
  ['.rival', [{ at: 0, cue: 'slash' }, { at: 190, cue: 'slam', shake: true }]],
  ['.lease', [{ at: 0, cue: 'rattle' }]],
  ['.at-station', [{ at: 0, cue: 'skid' }, { at: 250, cue: 'ding' }]],
  ['.at-diner', [{ at: 0, cue: 'creak' }, { at: 200, cue: 'ding' }]],
  ['.shop', [{ at: 0, cue: 'rattle' }, { at: 180, cue: 'ding' }]],
  ['.receipt', [{ at: 80, cue: 'print' }, { at: 730, cue: 'stamp', shake: true }]],
  ['.exchange', [{ at: 0, cue: 'bell' }]],
  ['.object', [{ at: 0, cue: 'flap' }]],
  ['.fork', [{ at: 0, cue: 'drum' }, { at: 700, cue: 'slam', shake: true, pop: 'dust' }, { at: 1150, cue: 'heart' }]],
  ['.vow', [{ at: 0, cue: 'verdict', shake: true }]],
  ['.known', [{ at: 0, cue: 'drum' }, { at: 620, cue: 'fanfare', shake: true, fireworks: 3 }]],
  ['.chapter', [{ at: 0, cue: 'whoosh' }, { at: 260, cue: 'paper' }]],
  ['.regained', [{ at: 0, cue: 'drum' }, { at: 620, cue: 'ding' }, { at: 900, cue: 'slam', shake: true }, { at: 1000, cue: 'fanfare', pop: 'confetti', fireworks: 5 }, { at: 1300, cue: 'cheer' }]],
  ['.memory', [{ at: 0, cue: 'whoosh' }, { at: 420, cue: 'slap' }, { at: 900, cue: 'sparkle' }]],
  ['.level', [{ at: 0, cue: 'whoosh' }, { at: 150, cue: 'slam', shake: true }, { at: 430, cue: 'level', fireworks: 6 }, { at: 800, cue: 'cheer' }]],
  ['.trophy', [{ at: 0, cue: 'drum' }, { at: 560, cue: 'first', fireworks: 2 }]],
  ['.evolved', [{ at: 0, cue: 'whoosh' }, { at: 640, cue: 'fanfare', pop: 'confetti', fireworks: 3 }]],
  ['.windfall', [{ at: 100, cue: 'boing' }, { at: 320, cue: 'coin' }, { at: 480, cue: 'coin' }]],
  ['.stake', [{ at: 300, cue: 'paper' }]],
  ['.felt', [{ at: 0, cue: 'whoosh' }, { at: 200, cue: 'paper' }]],
  ['.busted, .towed', [{ at: 0, cue: 'aww' }]],
  ['.chase', [{ at: 0, cue: 'skid' }]],
  ['.deal, .raked', [{ at: 180, cue: 'cheer', fireworks: 2 }]],
  ['.ask-me', [{ at: 0, cue: 'drum' }]],
  ['.postcard', [{ at: 0, cue: 'whoosh' }, { at: 260, cue: 'stamp' }]],
  ['.hoarding', [{ at: 0, cue: 'whoosh' }, { at: 330, cue: 'slam', shake: true, pop: 'dust' }]],
  ['.blow', [{ at: 0, cue: 'whoosh' }, { at: 230, cue: 'slam', shake: true, pop: 'dust' }, { at: 520, cue: 'bad' }]],
  ['.warn', [{ at: 60, cue: 'notify' }]],
  ['.outcome', [{ at: 0, cue: 'whoosh' }]],
];

const whoIs = (el: Element): CharacterId | null => (/\bwho-([a-z]+)/.exec(el.className)?.[1] ?? null) as CharacterId | null;
export const beatsFor = (el: Element): Beat[] => { const who = whoIs(el); return ARRIVALS.find(([want]) => el.matches(want))?.[1] ?? (who && el.matches('.bubble') ? KNOCK[who] : []); };
/** Who is talking, and how much they say. What isn't in quotation marks isn't said out loud. */
export function speaker(el: Element): { who: CharacterId; letters: number } | null {
  const who = whoIs(el), said = (el.querySelector('.speech, header p')?.textContent ?? '').match(/"[^"]+"/g);
  return who && said ? { who, letters: said.join('').length } : null;
}
