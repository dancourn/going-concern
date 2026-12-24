import { WARNINGS } from '../content/worries';
import { lastReceipt } from './danger';
import { LAST_LEVEL } from '../content/levels';
import { HOME } from '../render/sets';
import type { View } from '../render/stage';
import { SPOT } from '../render/stalls';
import { newGame } from '../sim/game';
import type { CharacterId } from '../content/cast';
import type { SiteId, State } from '../sim/types';
import { Set, type Reel, type Shot, type Studio } from './film';
import { board } from './views';

/** What Morty called his shops, in the order he opened them. */
const NAMES = { corner: 'The Cart', station: 'The Kiosk', plaza: 'The Truck', stadium: 'The Stadium', diner: 'The Diner', pier: 'Shop Six' } as const;
type Morty = Exclude<keyof typeof NAMES, 'pier'>;
export type Lost = Exclude<Morty, 'corner'>;
const FIVE: Morty[] = ['corner', 'station', 'plaza', 'stadium', 'diner'], LOST: Lost[] = ['station', 'plaza', 'stadium', 'diner'];
const OCTOBER = 8, JANUARY = 11, MARCH = 1, JULY = 5;

/** The city in some month long ago, with only these stands in it. Morty works at the cart himself. */
function past(month: number, sites: readonly Morty[], morty = true): State {
  const s = newGame(1, 0), cart = s.shops[0]!;
  return { ...s, month, phase: 'plan', event: null, level: LAST_LEVEL, shops: sites.map((site) => ({ ...cart, site, staff: morty ? 1 : 0, looks: morty ? 1 : 0 })) };
}

/** The whole neighborhood, from the side where the five stands are closest together. */
const wide = (hour: number, across = 50, turn = 1.12): View => ({ at: [-0.6, 2, -3.8], turn, pitch: 0.6, fov: 30, across, hour });
/** The city you are in, all of it. */
const all = (s: State, hour: number, across: number, turn = 1.12): View => (s.city === 'costa' ? { at: [6, 2, 8], turn: turn - 0.3, pitch: 0.55, fov: 30, across: across * 1.15, hour } : wide(hour, across, turn));
/** Over the rooftops, on the way from one stand to the next. */
const above = (site: SiteId, hour: number, across: number): View => ({ at: [SPOT[site].x, 3, SPOT[site].z], turn: 0.95, pitch: 0.92, fov: 32, across, hour });
/** Down on the pavement, right in front of a stand. */
const close = (site: SiteId, hour: number, across: number, turn = 0.95): View => ({ at: [SPOT[site].x, 3.6, SPOT[site].z], turn, pitch: 0.2, fov: across > 12 ? 62 : 46, across, hour }); // a wide lens for the diner, or the camera would be standing inside the houses across the street
/** How much street has to fit around each stand. */
const ACROSS: Record<Lost, number> = { station: 9, plaza: 11, stadium: 9, diner: 15 };

/** The opening film: Morty's five shops, how he lost four, and why you are here. */
export function opening({ city, sound }: Studio): Reel {
  const on = new Set(city, sound);
  /** Straight to a stand that is still open, and out go the lights. */
  const lose = (site: Lost): void => { on.hidePins(); on.label(site, NAMES[site]); on.roll(1.2, close(site, 20.9, ACROSS[site]), close(site, 20.9, ACROSS[site] * 0.93)); };
  return {
    look: 'clapper',
    ready: async () => { await city.rehearse(past(OCTOBER, FIVE)); on.then(past(OCTOBER, FIVE), []); on.roll(0.1, wide(18.7), wide(18.7)); await city.cast('sterling', 'office'); },
    shots: [
      {
        say: 'Your uncle *Morty* had *five* hot dog shops.', secs: 7,
        begin: () => { on.then(past(OCTOBER, FIVE), []); on.people(true); sound.listen('calm', 'inside'); on.roll(7, wide(18.7), above('corner', 18.9, 15), above('station', 19, 16), above('plaza', 19.1, 16), above('stadium', 19.2, 16), above('diner', 19.3, 18), wide(19.4)); },
        cues: FIVE.map((site, i) => [1.4 + i, () => on.open(site, NAMES[site])]),
      },
      { say: 'His business partner was *Worthington*. Great\u00a0smile. Bad\u00a0news.', secs: 4.4, begin: () => { on.meet(); sound.play('spooky'); }, cues: [[2.6, () => sound.play('sparkle')]] },
      {
        say: 'One winter the money ran out. Morty signed a loan *without reading it*.', secs: 5,
        begin: () => { on.then(past(JANUARY, FIVE), FIVE); on.people(false); sound.turnPage(6, 1); sound.listen('calm', 'winter shore'); sound.play('storm'); lose('station'); },
        cues: LOST.flatMap((site, i): [number, () => void][] => [[0.05 + i * 1.2, () => lose(site)], [0.7 + i * 1.2, () => on.dark(site)]]),
      },
      {
        say: 'So the Worthingtons took *four* of his shops.', secs: 3.6,
        begin: () => { on.then(past(JANUARY, ['corner']), ['corner']); on.people(false); on.roll(5, wide(20.9, 47), wide(21, 52)); },
        cues: [...LOST.map((site, i): [number, () => void] => [0.4 + i * 0.35, () => on.taken(site)]), [2, () => { on.label('corner', NAMES.corner); sound.play('ding'); }]],
      },
      { say: 'He kept the *cart*. He ran it until the day he died.', secs: 4.4, begin: () => { on.then(past(JANUARY, ['corner']), ['corner']); on.people(false); on.roll(6, close('corner', 22, 11, 1.1), close('corner', 22.4, 7.5)); } },
      {
        say: 'He left it to *you*, and the *$12,000* he still owed on it.', secs: 4.6,
        begin: () => { on.then(past(MARCH, ['corner'], false), []); on.people(false); sound.turnPage(0, 1); sound.listen('calm', 'inside'); on.roll(5, close('corner', 29.6, 7.5), close('corner', 34, 8.5, 0.8)); },
        cues: [[0.9, () => on.label('corner', 'Closed', 'shut')]],
      },
    ],
    last: {
      say: 'Morty\u00a0had\u00a0five\u00a0shops. The\u00a0Worthingtons\u00a0took\u00a0four. *You\u00a0have\u00a0the\u00a0cart.*', secs: 8, kind: 'noted', button: 'Win them back',
      extra: '<div class="note"><div><p>Win them back,</p></div><div><p>kid.</p><b>Morty</b></div></div>',
      begin: () => { on.then(past(MARCH, ['corner'], false), []); on.people(false); sound.turnPage(0, 1); sound.listen('calm', 'inside'); on.roll(8, close('corner', 34, 9, 0.8), close('corner', 34.4, 8, 0.9)); sound.play('paper'); },
    },
  };
}

/** What Morty remembered about each shop he lost: how it opened, what it was like, how it ended, and what you say to that. */
const MEMORY: Record<Lost, { year: string; came: string; month: number; best: string; ended: string; answer: string; button: string }> = {
  station: { year: '1976', came: 'Morty borrowed *every penny* for this kiosk.', month: OCTOBER, best: 'Sold out by *nine*. Cried by *ten*. Good cry.', ended: 'Then the *Worthingtons* had the keys.', answer: '*Not anymore.*', button: 'Open up' },
  plaza: { year: '1979', came: 'The *Truck* came next. He parked it where the *suits* eat.', month: OCTOBER, best: 'They paid a dollar more. He never worked out *why*.', ended: 'The *Worthingtons* painted a logo over his name.', answer: 'Paint comes *off*.', button: 'Scrub harder' },
  stadium: { year: '1983', came: 'The *Stadium*. Forty thousand people, all *hungry*.', month: JULY, best: 'Then came January. He sold two. One was to *himself*.', ended: 'The rent came anyway. So did the *Worthingtons*.', answer: 'This time, somebody planned for *January*.', button: 'Play ball' },
  diner: { year: '1987', came: 'The *Diner*. A real door. Real chairs. *His name* on it.', month: OCTOBER, best: 'For one summer, every light in the city was *his*.', ended: 'It was the last sign they took down.', answer: 'That\'s all *five*. He\'d be unbearable.', button: 'Put the sign back' },
};
/** Winning back a shop: what it was, how it went, and the lights coming on again. */
export function flashback({ city, sound }: Studio, s: State, site: Lost): Reel {
  const on = new Set(city, sound), m = MEMORY[site], upTo = FIVE.slice(0, FIVE.indexOf(site) + 1), across = ACROSS[site], name = NAMES[site];
  const best: Shot = site === 'diner'
    ? { say: m.best, secs: 4.4, year: m.year, begin: () => { on.then(past(JULY, FIVE), FIVE); on.people(true); on.roll(5, wide(20.2, 54, 1.3), wide(20.6, 44, 1)); }, cues: FIVE.map((x, i) => [0.4 + i * 0.35, () => on.open(x, NAMES[x])]) }
    : { say: m.best, secs: 4.2, year: m.year, begin: () => { const winter = site === 'stadium'; on.then(past(winter ? JANUARY : m.month, upTo), [...upTo]); on.people(!winter); on.roll(5, close(site, winter ? 16.5 : 9, across * 0.85, 0.7), close(site, winter ? 17.5 : 10.4, across, 1)); }, cues: site === 'stadium' ? [[0.1, () => sound.play('storm')]] : [[1.2, () => on.coins(site)]] };
  return {
    look: 'light',
    ready: () => city.rehearse(past(m.month, upTo)),
    shots: [
      { say: m.came, secs: 4.4, year: m.year, begin: () => { on.then(past(m.month, upTo), [...upTo.slice(0, -1)]); on.people(true); sound.turnPage(0, 1); sound.listen('calm', 'inside'); on.roll(5, above(site, 18.4, 20), close(site, 19, across, 0.85)); }, cues: [[1.7, () => on.open(site, name)]] },
      best,
      { say: m.ended, secs: 3.8, year: '1989', begin: () => { on.then(past(JANUARY, upTo), [...upTo]); on.people(false); sound.play('storm'); on.roll(4.5, close(site, 20.8, across), close(site, 21, across * 1.25, 1.1)); }, cues: [[0.9, () => on.dark(site)], [1.8, () => { on.hidePins(); on.taken(site); }]] },
    ],
    last: {
      say: m.answer, secs: 7, kind: 'back', button: m.button, extra: board(s, site),
      begin: () => { on.now(s); city.power(site, false); on.people(true); on.roll(7, close(site, 19.6, across * 1.25, 1.1), close(site, 20, across, 0.85)); },
      cues: [[0.8, () => { on.open(site, name); on.hit('fanfare'); }], [1.3, () => on.coins(site)]],
    },
  };
}
/** The one he paid for with the other five, and never saw open. What comes after it is the real thing: the whole pier lights up. */
export function shopSix({ city, sound }: Studio, s: State): Reel {
  const on = new Set(city, sound), winter = { ...s, month: JANUARY };
  return {
    look: 'light',
    ready: () => city.rehearse(null),
    shots: [
      { say: 'This was going to be *shop six*. He risked the other five to get it.', secs: 4.2, year: '1989', begin: () => { on.now(winter); city.power('pier', false); on.people(false); sound.turnPage(6, 1); sound.listen('calm', 'winter shore'); on.roll(5, all(s, 17.4, 52), close('pier', 18, 16)); } },
      { say: 'Then winter came, and the money ran out. It never *opened*.', secs: 4.4, year: '1989', begin: () => { on.now(winter); city.power('pier', false); on.people(false); on.roll(5, close('pier', 18.4, 12), close('pier', 18.8, 15, 1.15)); }, cues: [[1.6, () => { on.label('pier', 'Closed', 'shut'); on.hit('slam'); }]] },
      { say: '*You* do.', secs: 2.4, begin: () => { on.now(s); city.power('pier', false); on.people(true); on.roll(3, close('pier', 18.6, 15, 1.15), close('pier', 18.8, 13)); }, cues: [[0.8, () => on.open('pier', NAMES.pier)]] },
    ],
  };
}

/** It is over: the lights go out, somebody says why, and the last receipt prints. */
export function ruin({ city, sound }: Studio, s: State): Reel {
  const on = new Set(city, sound), over = s.over!, sites = s.shops.map((x) => x.site), first = sites[0]!, worst = over.sank[0];
  const wet = (): void => { on.now(s); on.people(false); city.downpour(); };
  return {
    look: 'light',
    ready: () => city.rehearse(null),
    shots: [
      { say: 'Nobody could stop it this time. The truck got there *first*.', secs: 4.4, begin: () => { wet(); sound.turnPage(0, 1); sound.listen('calm', 'inside'); sound.play('storm'); on.roll(5, close(first, 18.8, 11), close(first, 19.2, 14, 1.1)); } },
      { say: sites.length > 1 ? 'One by one, the lights went *out*.' : 'Then the light went *out*.', secs: 1.8 + sites.length * 0.7, begin: () => { wet(); on.roll(6, sites.length > 1 ? all(s, 20, 54, 1.25) : close(first, 20, 12), sites.length > 1 ? all(s, 20.4, 46) : close(first, 20.4, 15)); }, cues: sites.map((x, i) => [0.9 + i * 0.7, () => on.dark(x)]) },
      ...(worst ? [{ say: WARNINGS[worst.id].sank, secs: 5.4, begin: () => { wet(); for (const x of sites) city.power(x, false); sound.play('heart'); on.roll(6, close(first, 20.6, 17, 1.2), close(first, 20.8, 13)); } } satisfies Shot] : []),
    ],
    last: {
      say: 'Morty lost everything once, too. Then he started *again*.', secs: 6, kind: 'over', button: 'Back to the menu', extra: lastReceipt(over),
      begin: () => { wet(); for (const x of sites) city.power(x, false); on.roll(8, close(first, 21, 18, 1.3), close(first, 21.2, 22, 1.45)); }, cues: [[1.1, () => sound.play('print')]],
    },
  };
}

/** The short film before a letter: where you are now, and the bit of Morty's story it belongs to. */
export function chapterFilm(studio: Studio, s: State, chapter: number): Reel {
  const { city, sound } = studio, on = new Set(city, sound), mine = s.shops.map((x) => x.site).filter((x): x is keyof typeof NAMES => x in NAMES);
  const here = (say: string, secs: number, ...path: View[]): Shot => ({ say, secs, begin: () => { on.now(s); on.people(true); on.roll(secs + 0.6, ...path); } });
  const portrait = (say: string, secs: number, year?: string): Shot => ({ say, secs, ...(year ? { year } : {}), begin: () => { on.meet(); sound.play(year ? 'spooky' : 'voice'); } });
  const lights = (from: number, step: number): [number, () => void][] => mine.map((site, i) => [from + i * step, () => on.open(site, NAMES[site])]);
  const reel = (who: CharacterId | null, ...shots: Shot[]): Reel => ({ look: 'light', ready: async () => { await city.rehearse(s.city === 'lowside' ? past(OCTOBER, FIVE) : null); if (who) await city.cast(who, HOME[who]); }, shots });
  switch (chapter) {
    case 1: return reel(null,
      { ...here('The cart pays its own way now. *You did that.*', 4, close('corner', 18.6, 11, 1.1), close('corner', 19, 8.5)), cues: [[1.2, () => on.coins('corner')]] },
      { say: 'The cart pays its own way now. Time for a *second shop*.', secs: 4, year: '1976', begin: () => { on.then(past(OCTOBER, ['corner', 'station']), ['corner']); on.people(true); on.roll(5, above('corner', 18.6, 18), above('station', 19, 15)); }, cues: [[2, () => on.open('station', NAMES.station)]] },
      { say: 'The Worthingtons still have *four*. We start with the *kiosk*.', secs: 4.2, year: '1989', begin: () => { on.then(past(JANUARY, ['corner']), ['corner']); on.people(false); on.roll(5, wide(20.7, 50), wide(20.9, 46)); }, cues: LOST.map((site, i) => [0.5 + i * 0.4, () => on.taken(site)]) });
    case 2: return reel('sterling',
      { ...here('*Two* of the five are yours.', 3.8, above('corner', 18.9, 16), above('station', 19.1, 15)), cues: lights(0.6, 1.4) },
      portrait('Morty had a partner, remember? *Sterling Worthington.*', 4.2, '1976'),
      { say: 'Worthington handled the money. Morty cooked, and *never checked*.', secs: 5, year: '1976', begin: () => { on.then(past(OCTOBER, ['corner', 'station']), ['corner', 'station']); on.people(true); on.roll(6, close('corner', 20.4, 7.5, 0.8), close('corner', 20.8, 10, 1.05)); } });
    case 3: return reel('chip',
      { ...here('Morty\'s debt is *gone*. Every last dollar.', 3.8, close('corner', 19.4, 11, 0.8), close('corner', 19.7, 8.5)), cues: [[0.9, () => on.coins('corner')]] },
      { say: 'He borrowed against all *five* shops to open a sixth. Then it *snowed*.', secs: 5, year: '1989', begin: () => { on.then(past(JANUARY, FIVE), FIVE); on.people(false); sound.play('storm'); on.roll(6, wide(20.6, 46), wide(21, 52, 1.25)); }, cues: LOST.map((site, i) => [1.9 + i * 0.55, () => on.dark(site)]) },
      portrait('That\'s *Chip*, Sterling\'s boy. He hasn\'t noticed you. *Yet.*', 4.2));
    case 4: return reel('marge',
      { ...here('*Four* of the five. Look at them.', 4.6, ...mine.map((site) => above(site, 19.3, 16)), wide(19.6)), cues: lights(0.5, 1) },
      { say: 'The *Diner* was the one he loved. People stayed for hours.', secs: 4.4, year: '1987', begin: () => { on.then(past(OCTOBER, FIVE), FIVE); on.people(true); on.roll(5, close('diner', 20, 18, 0.8), close('diner', 20.4, 14)); } },
      portrait('There\'s one letter left. I\'ve been *saving* it.', 4));
    case 5: return reel('marge',
      { ...here('Five shops, all lit. I thought that was the *end* of it.', 4.6, all(s, 19.4, 54, 1.3), all(s, 20, 46)), cues: lights(0.5, 0.5) },
      portrait('Then I found a *sixth* key. It says Costa Plenty.', 4.4));
    case 6: return reel('marge',
      here('In *July*, Costa Plenty looks like a gold mine.', 4, all(s, 13, 54, 1.3), all(s, 16, 46)),
      portrait('Morty thought every month was *July*.', 3.8),
      { say: 'Then came *January*.', secs: 3.6, begin: () => { on.now({ ...s, month: JANUARY }); on.people(false); sound.play('storm'); on.roll(4.4, all(s, 17.6, 44), all(s, 19, 54)); } });
    case 7: return reel('sterling',
      here('There\'s a light on, out on the pier. *Somebody\'s waiting.*', 4.2, all(s, 20, 54, 1.3), all(s, 21, 44)),
      portrait('Same smile. Same *pen*. This time, *read it first*.', 5));
    case 8: return reel('sterling',
      { ...here('All *six* are yours. Every last one.', 4.2, all(s, 19.4, 54, 1.3), all(s, 20.2, 46)), cues: lights(0.4, 0.5) },
      portrait('The *walls* are still his. And the streets. And the view.', 4.6));
    case 9: return reel('marge',
      { ...here('The Worthington sign came down on a *Tuesday*.', 4.4, all(s, 19.8, 44), all(s, 20.6, 56, 1.3)), cues: [...lights(0.4, 0.4), [2.6, () => { on.hit('fanfare'); }]] },
      portrait('Yours was up by *lunch*. He\'d have cried. I\'m not. *You* are.', 5));
    default: throw new Error(`No film for chapter ${chapter + 1}`);
  }
}
