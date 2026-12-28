import './ui/style.css';
import './ui/entrances.css';
import './ui/travel.css';
import './ui/contract.css';
import './ui/empire.css';
import './ui/story.css';
import './ui/show.css';
import './ui/quest.css';
import './ui/film.css';
import './ui/wire.css';
import './ui/works.css';
import './ui/glow.css';
import './ui/shop.css';
import './ui/clips.css';
import './ui/almanac.css';
import './ui/chest.css';
import './ui/rush.css';
import './ui/danger.css';
import './ui/paper.css';
import { Stage, type StageTap, type Burst } from './render/stage';
import { Sound } from './audio/sound';
import { VOICES } from './audio/voices';
import { beatsFor, speaker } from './ui/arrivals';
import type { BuildId, DishId, IdeaId, StockId, CityId, ClauseId, FlowId, ManagerId, Mogul, Scene, SiteId, State, SupplierId, Trait, WorryId } from './sim/types';
import { achieve, callVisitor, choose, collectFirsts, collectOffline, endMonth, endScene, newGame, nextMonth, startScene } from './sim/game';
import { taxDue, claim } from './sim/scenes/tax';
import * as poker from './sim/scenes/poker';
import * as pitch from './sim/scenes/pitch';
import type { Investor } from './sim/partners';
import { scramble } from './sim/scenes/repo';
import * as contract from './sim/scenes/contract';
import { isFork } from './content/events';
import { heard, newRanks } from './sim/standing';
import { finishRush } from './sim/scenes/rush';
import { shopAt } from './sim/actions';
import { take } from './sim/scenes/idea';
import { changes, measure, type Change } from './sim/changes';
import { askAround, serve } from './sim/menu';
import { BUILDS } from './content/land';
import { build, enlarge } from './sim/estate';
import { buyShares, buyStake, sellShares } from './sim/exchange';
import { Rush, handOver, rushView } from './ui/rush';
import { ON_TOP, type Topping } from './content/tubs';
import * as empire from './ui/empire';
import * as act from './sim/actions';
import { branchIn, deputies, passage, sail } from './sim/cities';
import { eventBy } from './content/visitors';
import { CAST, type CharacterId } from './content/cast';
import { LAST_LEVEL, WINTER, isOpen, isPhoto, prizeAt, type Unlock, goalMet } from './content/levels';
import { OWN_NAME, chapterAt } from './content/chapters';
import { lostShop } from './content/quest';
import { almanac } from './ui/almanac';
import * as view from './ui/views';
import { PAGE, siteSheet, type Tab } from './ui/shop';
import { roll } from './ui/clips';
import { chestView, runClock, TAPS, type Opening } from './ui/chest';
import { chestLeft, chestReady, openChest } from './sim/chest';
import { Spot } from './ui/spot';
import { blowCard, countdown, lastRunLine, placeFor, warningNote, type LastRun } from './ui/danger';
import { heed, type Blow } from './sim/worries';
import { POINTERS } from './content/pointers';
import * as scene from './ui/scenes';
import * as travel from './ui/travel';
import { ticker } from './ui/wire';
import { ribbon, signboard } from './ui/works';
import { show, type Reel, type Studio } from './ui/film';
import { chapterFilm, finale, flashback, opening, ruin, shopSix, type Lost } from './ui/reels';
import { contractView } from './ui/contract';
import { Phone, boxOf, framed, glass, screenH, screenW } from './ui/phone';
import { morph } from './ui/morph';
import { Curtain, shown, type Look } from './ui/curtain';
import { Toasts } from './ui/toast';
import { Street } from './ui/chatter';
import { Guide } from './ui/guide';
import { Bursts, type Pop } from './ui/burst';
import { unpackPeople, type Mood } from './render/figures';
import type { Menu } from './content/guide';
import { paperSheet } from './ui/paper';
import { bet, isBet } from './sim/press';
import { buzz, saveSettings, settings, type Feel } from './settings';
import { hands } from './ui/hands';
import { store } from './store';
import { brief, briefSigned, signed } from './ui/format';
import { openSave } from './sim/save';
import { calendarMonth } from './sim/market';
import { payday, type Payday } from './sim/payday';

const SAVE = 'going-concern-save-3', LAST_RUN = 'going-concern-last-run';
type Sheet = { kind: 'site'; site: SiteId } | { kind: 'paper' | 'money' | 'office' | 'rival' | 'ship' | 'land' | 'exchange' };
type Card = { kind: 'blow'; blow: Blow } | { kind: 'chest'; at: Opening } | { kind: 'outcome'; who: CharacterId; text: string; chips: string[]; done: Change[] } | { kind: 'verdict'; side: number; chips: string[]; text: string; label: string; gains: string[]; loses: string[] } | { kind: 'rank'; trait: Trait; rank: 1 | 2 | 3 } | { kind: 'first'; id: string } | { kind: 'away'; amount: number } | { kind: 'level'; level: number } | { kind: 'won'; site: SiteId } | { kind: 'outfit'; before: number } | { kind: 'chapter'; chapter: number } | { kind: 'postcard' | 'ending' };
type Panel = 'settings' | 'calendar' | 'info' | 'credits' | 'confirm' | 'extra';
/** The last version whose special edition was delivered. */
const EDITION = 'going-concern-edition';

const $ = (id: string): HTMLElement => document.getElementById(id)!;
const ui = $('ui'), overlay = $('overlay'), panels = $('panel');
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
/** The price ticket swings on its string, up or down with the price. */
const LIFT: Keyframe[] = [{ transform: 'none' }, { transform: 'translateY(-7px) rotate(3deg) scale(1.05)', offset: 0.25 }, { transform: 'translateY(2px) rotate(-2deg) scale(.985)', offset: 0.55 }, { transform: 'rotate(.8deg)', offset: 0.8 }, { transform: 'none' }], DIP: Keyframe[] = [{ transform: 'none' }, { transform: 'translateY(7px) rotate(-3deg) scale(.95)', offset: 0.25 }, { transform: 'translateY(-2px) rotate(2deg) scale(1.015)', offset: 0.55 }, { transform: 'rotate(-.8deg)', offset: 0.8 }, { transform: 'none' }];
const FLIP: Keyframe[] = [{ transform: 'none' }, { transform: 'perspective(700px) rotateY(180deg) scale(1.1)' }, { transform: 'perspective(700px) rotateY(360deg)' }];
/** How the city pays you, from a quiet clink to the whole till. `coins` fly per sale, and `rain` falls at the end. */
const PAYOFF: Record<Payday, { say: string; cue: Parameters<Sound['play']>[0]; secs: number; coins: number; rain: number; feel: Feel; crowd?: 'cheer' | 'aww'; fireworks: number }> = {
  loss: { say: 'In the red', cue: 'bad', secs: 1.3, coins: 1, rain: 0, feel: 'bad', crowd: 'aww', fireworks: 0 },
  small: { say: 'A little extra', cue: 'coin', secs: 1.1, coins: 1, rain: 0, feel: 'coin', fireworks: 0 },
  good: { say: 'Good month', cue: 'ching', secs: 1.5, coins: 2, rain: 26, feel: 'ching', crowd: 'cheer', fireworks: 0 },
  huge: { say: 'Cha-ching!', cue: 'jackpot', secs: 2.3, coins: 4, rain: 130, feel: 'jackpot', crowd: 'cheer', fireworks: 7 },
};
/** How people look at you after an answer like that. */
const LOOKS: Record<Trait, Mood> = { champion: 'happy', builder: 'happy', shark: 'cross', gambler: 'worried' };
/** A name tag bobs while its owner talks. */
const CHAT: Keyframe[] = [{ transform: 'none' }, { transform: 'translateY(-4px) rotate(-2.4deg)' }, { transform: 'none' }];
const THUMP: Keyframe[] = [{ transform: 'none' }, { transform: 'scale(1.06)' }, { transform: 'none' }];

function fault(message: string): void {
  const el = document.createElement('div');
  el.className = 'fault';
  el.textContent = message;
  $('app').append(el);
}
/** Everything is saved as it happens, so a fresh page picks up at the same spot. */
function lightsOut(): void {
  settings.saver = true; saveSettings();
  const el = document.createElement('div');
  el.className = 'lost';
  el.innerHTML = view.lostCard();
  el.querySelector('button')!.addEventListener('click', () => location.reload());
  $('app').append(el);
}
addEventListener('error', (e) => fault(`Something broke: ${e.message}`));
addEventListener('unhandledrejection', (e) => fault(`Something broke: ${String(e.reason)}`));

let warned = false;
store.refused = () => { if (!warned) fault("This browser won't let the game save, so progress will be lost when you close it."); warned = true; };

const pops = new Bursts($('fx') as HTMLCanvasElement), sound = new Sound(), curtain = new Curtain($('curtain'), sound), toasts = new Toasts($('toast'));

/** The saved game on this device, if there is one. */
function load(): State | null {
  const raw = store.get(SAVE);
  return raw === null ? null : openSave(raw);
}

/** How the screen opens on each scene. */
const WAY_IN: Record<Scene['kind'], Look> = { tax: 'drop', poker: 'blinds', pitch: 'clapper', repo: 'dog', contract: 'doors', rush: 'dog', idea: 'coin' };
/** Every way a finger leaves a button. */
/** How long the goal stays open before it folds itself away. */
const READ = 6500;
const LET_GO = ['pointerup', 'pointercancel', 'keyup', 'visibilitychange', 'blur'];
class Game {
  private s: State;
  private saved: State | null;
  /** How the last lost game went. */
  private lastRun: LastRun | null = null;
  private atTitle = true;
  /** The month is passing, or a ship is crossing. Any tap finishes it early. */
  private playing = false;
  private sailing = false;
  /** The city that is still in earshot. */
  private behind: CityId | null = null;
  /** A goal was met in the middle of a month, and hasn't been celebrated yet. */
  private reached = false;
  /** The opening film is on. */
  private filming = false;
  /** New streets are rising. */
  private growing = false;
  /** The camera is on its way to someone else, so the buttons on screen are already out of date. */
  private turning = false;
  private sheet: Sheet | null = null;
  private panel: Panel | null = null;
  private cards: Card[] = [];
  private paperRead = 0;
  private opened = false;
  private pressed = '';
  private shown: number | null = null;
  private readonly counted = new WeakSet<Element>();
  private readonly guide = new Guide($('guide'));
  private readonly spot = new Spot($('spot'));
  private draft: view.Draft = { side: null, answering: false, borrow: 500, helping: false, hint: false, fresh: false, day: null, pick: null, flow: null, tab: 'counter' };

  constructor(private readonly city: Stage) {
    this.saved = load();
    const before = store.get(LAST_RUN);
    if (before) this.lastRun = JSON.parse(before) as LastRun;
    this.s = this.saved ?? this.fresh();
    this.toTitle();
    city.onTap = (t) => this.tapCity(t);
    this.street = new Street(city, sound, pops, {
      state: () => this.s, save: () => this.save(), reward: (action) => this.did('ching', action),
      mood: () => (this.idle && !this.city.visionOn && !curtain.busy && !this.guide.touring ? 'idle' : this.atTitle || this.filming || this.playing || this.growing || this.s.phase !== 'plan' ? 'gone' : 'busy'),
    });
    city.onCue = (cue) => sound.play(cue);
    document.addEventListener('click', (e) => { if (this.repeated) { this.repeated = false; return; } this.click(e.target as Element); });
    for (const touch of ['pointerup', 'keydown']) document.addEventListener(touch, () => { if (phone?.open ?? true) sound.start(); }); // an iPhone only reports a click on a button, and the music shouldn't wait for one
    document.addEventListener('pointerdown', (e) => { const p = glass(e); if ((e.target as Element).closest('button:not(:disabled)')) pops.at(p.x, p.y, 'touch'); });
    document.addEventListener('pointerdown', (e) => { this.hold(e.target as Element); this.swear(e.target as Element); });
    for (const end of ['pointerup', 'pointercancel']) document.addEventListener(end, () => clearInterval(this.holding));
    for (const layer of [overlay, panels]) hands(layer, { close: (how) => this.handle(how, []), page: (tab) => this.handle('tab', [tab]), tick: () => buzz('tick') });
    document.addEventListener('input', (e) => this.slide(e.target as HTMLInputElement));
    document.addEventListener('toggle', (e) => { if ((e.target as HTMLDetailsElement).open) { this.opened = true; this.look(); } }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.away(); else if (phone?.open ?? true) this.back(); }); // the game stays asleep behind the phone's home screen
    window.addEventListener('pageshow', (e) => { if (e.persisted && (phone?.open ?? true)) this.back(); }); // the Back button can bring a page back without telling it
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.escape(); if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) this.swear(e.target as Element); });
  }

  /** The player put the game down, or picked it up again. */
  away(): void { this.save(); sound.sleep(); this.city.rest(true); }
  back(): void { this.city.rest(false); sound.wake(); this.welcomeBack(); }

  // ---- saving ----
  private fresh(): State { return newGame(Math.floor(Math.random() * 2 ** 31), Date.now()); }
  private save(): void {
    if (this.atTitle) return;
    this.s.lastSeen = Date.now();
    store.set(SAVE, JSON.stringify(this.s));
  }
  private welcomeBack(): void {
    if (this.atTitle) return;
    const amount = collectOffline(this.s, Date.now());
    if (amount < 20) return;
    this.cards.unshift({ kind: 'away', amount }); // before anything that leads somewhere else
    sound.play('coin');
    this.draw();
  }

  // ---- input ----
  private click(target: Element): void {
    if (phone && !phone.open) return; // that was the home screen
    if (this.playing || this.city.working) return this.city.hurry();
    if (!target.closest('.goal')) this.fold();
    const b = target.closest<HTMLElement>('[data-do]');
    if (!b || (b as HTMLButtonElement).disabled || curtain.busy || this.growing || this.turning || b.closest('[data-leaving]') || !this.guide.allows(b)) return;
    this.pressed = b.dataset.do!;
    buzz('tap');
    const [verb, ...args] = this.pressed.split(':');
    this.handle(verb!, args);
  }
  /** The goal tucks itself away: a small dip, a stretch, and back in place. */
  private fold(): void {
    clearTimeout(this.folding);
    if (!this.draft.hint) return;
    this.draft.hint = false; sound.play('slide'); this.draw();
    ui.querySelector('.goal')!.animate([{ transform: 'none' }, { transform: 'translateY(5px) scale(1.012, 1.02)', offset: 0.22 }, { transform: 'translateY(-5px) scale(.985, .97)', offset: 0.62 }, { transform: 'translateY(1px) scale(1.004)', offset: 0.84 }, { transform: 'none' }], { duration: settings.calm ? 1 : 520, easing: 'ease-in-out' });
  }
  private folding = 0;
  /** Holding down plus or minus keeps it going. Letting go doesn't count as one more. */
  private holding = 0; private repeated = false;
  private hold(target: Element): void {
    const b = target.closest('[data-do^="price:"], [data-do^="cash:"]'); let ticks = 0;
    this.repeated = false;
    if (b) this.holding = window.setInterval(() => { if (!b.isConnected) return clearInterval(this.holding); if (++ticks < 4) return; this.repeated = true; this.click(b); }, 100);
  }
  // ---- decisions for life ----
  private swearing = false;
  private swear(target: Element): void {
    const b = target.closest<HTMLElement>('[data-swear]'); if (!b || curtain.busy || this.swearing || b.closest('[data-leaving]')) return; // one hand, one decision
    this.swearing = true; b.classList.add('held'); sound.play('heart'); sound.hush();
    const beat = window.setInterval(() => { sound.play('heart'); buzz('heart'); }, 420);
    const done = window.setTimeout(() => { release(); this.city.jolt(); this.choose(Number(b.dataset['swear'])); }, 1250);
    const release = (): void => { clearInterval(beat); clearTimeout(done); this.swearing = false; b.classList.remove('held'); sound.swell(); for (const end of LET_GO) window.removeEventListener(end, release); };
    for (const end of LET_GO) window.addEventListener(end, release);
  }
  /** Escape closes whatever is on top. */
  private escape(): void { const x = [...document.querySelectorAll('#panel .x, #overlay .x')].filter((b) => !b.closest('[data-leaving]')).at(0); if (x) this.click(x); }
  private slide(t: HTMLInputElement): void {
    if (t.id === 'borrow') { this.draft.borrow = Number(t.value); $('terms').innerHTML = view.loanTerms(this.s, this.draft.borrow); return; }
    settings[t.dataset['set'] as 'music' | 'effects'] = Number(t.value);
    saveSettings();
    sound.level();
  }
  private tapCity(t: StageTap): void {
    if (this.atTitle || this.filming || this.playing || this.growing || curtain.busy || this.s.phase !== 'plan' || this.city.visionOn || this.cards.length || !this.guide.allows(document.querySelector(t.kind === 'site' ? `[data-do="site:${t.site}"]` : '#city'))) return;
    if (t.kind === 'life') return this.guide.touring ? undefined : this.street.greet(t.life);
    if (t.kind === 'moment') return this.street.help();
    sound.play('tap');
    if (t.kind === 'site') return this.openSite(t.site);
    this.city.focus('corner');
    this.open({ kind: 'rival' });
  }
  /** People in the street. They keep quiet while a menu is open, and during the tour. */
  private readonly street: Street;
  private openSite(site: SiteId): void {
    if (this.city.visionOn) this.city.setVision(false, this.s);
    this.city.focus(site);
    this.open({ kind: 'site', site });
  }
  private open(sheet: Sheet): void {
    this.sheet = sheet;
    this.draft.helping = this.draft.hint = false; this.draft.pick = null; this.draft.tab = 'counter';
    if (sheet.kind === 'land' && this.s.city === 'lowside') this.city.survey(Math.max(0, this.s.land.length - 1));
    if (sheet.kind === 'ship') this.plan();
    if (sheet.kind === 'paper') { this.paperRead = this.s.month; }
    if (sheet.kind === 'money') { this.draft.borrow = Math.max(500, Math.floor(act.bankOffer(this.s).limit / 1000) * 500); void wait(1000).then(() => { const hole = overlay.querySelector('.hole'); if (hole) pops.from(hole, 'coins'); }); }
    this.draw();
  }
  /** Drops the special edition on the doormat, once per version, for people who have played before. */
  deliver(): void {
    const read = localStorage.getItem(EDITION);
    localStorage.setItem(EDITION, view.VERSION);
    if (this.saved && read !== view.VERSION && this.atTitle && this.panel === null) this.show('extra');
  }

  private show(panel: Panel | null): void { this.panel = panel; sound.play('tap'); this.draw(); }

  private handle(verb: string, args: string[]): void {
    const s = this.s, arg = args[0] ?? '';
    const site = this.sheet?.kind === 'site' ? this.sheet.site : null;
    const here = (): SiteId => { if (!site) throw new Error(`"${verb}" needs an open shop`); return site; };
    switch (verb) {
      case 'new': return this.saved ? this.show('confirm') : this.begin(this.fresh(), true);
      case 'reallynew': return this.begin(this.fresh(), true);
      case 'resume': { const back = collectOffline(s, Date.now()); if (back >= 20) this.cards.push({ kind: 'away', amount: back }); return this.begin(s); }
      case 'settings': case 'info': case 'credits': case 'extra': return this.show(verb);
      case 'calendar': this.draft.day = null; return this.show('calendar');
      case 'day': this.draft.day = Number(arg); sound.play('tick'); return this.draw();
      case 'shut': return this.show(null);
      case 'toggle': return this.toggle(arg as 'calm' | 'saver' | 'buzz');
      case 'totitle': this.save(); this.panel = null; void curtain.over(() => { this.saved = this.s; this.toTitle(); }); return;
      case 'replay': this.guide.replay(); this.panel = this.sheet = null; sound.play('voice'); if (!this.city.inside) this.city.home(s); return this.draw();

      case 'open': sound.play('tap'); return this.open({ kind: arg as 'paper' | 'money' | 'office' | 'ship' | 'land' | 'exchange' });
      case 'close': this.sheet = null; this.city.home(s); sound.play('tap'); return this.draw();
      case 'film': return this.watchAgain(arg);
      case 'vision': this.draft.flow = null; this.city.setVision(!this.city.visionOn, s); sound.play('vision'); return this.draw();
      case 'flow': this.draft.flow = this.draft.flow === arg ? null : arg as FlowId; this.city.follow(this.draft.flow); sound.play('tap'); return this.draw();
      case 'pick': { const want = args.join(':'); this.draft.pick = this.draft.pick === want ? null : want; sound.play('tap'); this.draw(); overlay.querySelector('.sheet .on[data-do^=pick]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
      case 'tab': this.draft.tab = arg as Tab; this.draft.pick = null; sound.play('slide'); this.draw(); overlay.querySelector('.sheet')!.scrollTop = 0; return;
      case 'unpick': this.draft.pick = null; sound.play('tap'); return this.draw();
      case 'lock': { const [what, ...rest] = this.draft.pick!.split(':'); this.pressed = `pick:${this.draft.pick}`; this.draft.pick = null; return this.handle(what!, rest); }
      case 'hint':
        if (this.draft.hint) return this.fold();
        this.draft.hint = true; this.draft.fresh = false; sound.play('voice'); clearTimeout(this.folding); this.folding = window.setTimeout(() => this.fold(), READ);
        return this.draw();
      case 'heard': this.guide.heard(arg); sound.play('tap'); return this.draw();
      case 'help': this.draft.helping = !this.draft.helping; sound.play('voice'); this.draw(); overlay.querySelector('.sheet')!.scrollTo({ top: 0, behavior: 'smooth' }); return;
      case 'tournext': this.guide.next(); return sound.play('voice');
      case 'tourskip': this.guide.skip(); return sound.play('voice');
      case 'site': return this.openSite(arg as SiteId);
      case 'road': this.draft.side = Number(arg); sound.play('heart'); return this.draw();
      case 'reply': this.draft.answering = !this.draft.answering; this.draft.side = null; sound.play(this.draft.answering ? 'slide' : 'voice'); return this.draw();
      case 'choose': return this.choose(Number(arg));
      case 'continue': return this.dismiss();
      case 'chest': this.sheet = null; this.cards.push({ kind: 'chest', at: { taps: 0, prize: null } }); sound.play('whoosh'); return this.draw();
      case 'knock': return this.knock();
      case 'shoo': this.rush!.shoo(); sound.play('flap'); buzz('thud'); return this.draw();
      case 'heed': heed(s, arg as WorryId); this.save(); sound.play('tap'); return this.draw();
      case 'fix': { const [site, about] = args.slice(1); heed(s, about as WorryId); this.save(); return void this.fix(arg as WorryId, (site || null) as SiteId | null); }
      case 'showme': this.cards.shift(); return void this.showMe(arg as Unlock);
      case 'first': this.cards.push({ kind: 'first', id: arg }); return this.draw();
      case 'photo': this.cards.push({ kind: 'level', level: Number(arg) }); return this.draw();
      case 'end': void this.endMonth(); return;
      case 'next': return this.next();

      case 'play': this.sheet = null; startScene(s, arg as Scene['kind']); return this.setTheScene();
      case 'claim': return this.play('stamp', () => claim(s, Number(arg) as 0 | 0.5 | 1));
      case 'stake': return this.play('coin', () => poker.sitDown(s, Number(arg)));
      case 'deal': return this.play('paper', () => poker.deal(s));
      case 'fold': return this.play('tap', () => poker.fold(s));
      case 'see': return this.play('coin', () => poker.see(s));
      case 'raise': return this.play('coin', () => poker.raise(s));
      case 'cash': { const p = this.onStage('pitch'); return this.play('tap', () => pitch.setAsk(s, p.cash + Number(arg), p.share)); }
      case 'share': { const p = this.onStage('pitch'); return this.play('tap', () => pitch.setAsk(s, p.cash, p.share + Number(arg))); }
      case 'ask': return this.play('open', () => pitch.makeAsk(s));
      case 'answer': return this.play('voice', () => pitch.answer(s, Number(arg)));
      case 'push': return this.play('stamp', () => pitch.pushBack(s, arg as Investor));
      case 'shake': return this.play('first', () => pitch.shake(s, arg as Investor));
      case 'way': return this.play('coin', () => scramble(s, arg));
      case 'read': return this.play('paper', () => contract.read(s, arg as ClauseId));
      case 'strike': return this.play('stamp', () => contract.strike(s, arg as ClauseId));
      case 'order': return this.play('coin', () => contract.order(s));
      case 'standup': return this.play('tap', () => contract.standUp(s));
      case 'sign': this.play('stamp', () => contract.sign(s)); return this.seal('Signed');
      case 'leave': return this.leaveScene();
      case 'apron': return this.tieApron();
      case 'top': return this.topping(arg as Topping);
      case 'idea': return this.haveIdea(arg as IdeaId);

      case 'serve': return this.did('stamp', () => serve(s, here(), arg as DishId), 'sparks', 'confetti');
      case 'askaround': return this.did('voice', () => askAround(s, here()));
      case 'build': this.did('grow', () => build(s, arg as BuildId)); return void (this.showing = this.raise(s.land.length - 1, 'Grand opening'));
      case 'enlarge': this.did('grow', () => enlarge(s, Number(arg))); return void (this.showing = this.raise(Number(arg), 'Bigger and better'));
      case 'buy': return this.did('coin', () => buyShares(s, arg as StockId));
      case 'sell': return this.did('ching', () => sellShares(s, arg as StockId));
      case 'buystake': this.did('jackpot', () => buyStake(s), undefined, 'confetti'); return this.seal(s.stake >= 51 ? 'All yours' : `${s.stake}% yours`);

      case 'price': { const shop = act.shopAt(s, here()); act.setPrice(s, here(), Math.min(25, Math.max(0.5, shop.price + Number(arg)))); sound.play('tap'); this.save(); this.draw(); if (!settings.calm) overlay.querySelector('.ticket')!.animate(Number(arg) > 0 ? LIFT : DIP, { duration: 420, easing: 'ease-out' }); return; }
      case 'hire': return this.did('stamp', () => act.hire(s, here()), 'sparks');
      case 'letgo': return this.did('bad', () => act.letGo(s, here()));
      case 'supplier': return this.did('stamp', () => act.setSupplier(s, here(), arg as SupplierId));
      case 'upgrade': return this.did('open', () => act.upgrade(s, here(), arg as 'kitchen' | 'looks'), 'sparks', 'confetti');
      case 'advert': return this.did('coin', () => act.advertise(s, here(), arg as 'flyers' | 'billboard'), 'jackpot');
      case 'workhere': return this.did('stamp', () => act.workAt(s, here()));
      case 'manager': return this.did('open', () => act.hireManager(s, here(), arg as ManagerId), 'jackpot', 'confetti');
      case 'dismiss': return this.did('bad', () => act.dismissManager(s, here()));
      case 'openshop': { const at = here(), film = lostShop(at) && s.memories[`back-${at}`] === undefined; this.sheet = null; this.did('open', () => { act.openShop(s, at); if (film) s.memories[`back-${at}`] = s.month; }); if (film) this.showing = this.remember(at as Lost); return; }
      case 'shutter': return this.did('anchor', () => act.closeForSeason(s, here()));
      case 'sail': void this.sail(arg as CityId, args[1] as ManagerId); return;
      case 'soon': this.sheet = null; this.cards.push({ kind: 'ending' }); return this.draw();
      case 'closeshop': this.sheet = null; this.city.home(s); return this.did('bad', () => act.closeShop(s, here()));
      case 'borrow': this.did('coin', () => act.takeLoan(s, this.draft.borrow)); return this.seal('Approved');
      case 'insure': return this.did('stamp', () => act.insure(s));
      case 'repay': return this.did('stamp', () => act.repay(s, arg, Number(args[1])));
      case 'buyback': return this.did('stamp', () => act.buyBack(s, arg as CharacterId), 'sparks', 'confetti');
      case 'bet': return this.did(isBet(s.paper, s.paper.headlines[Number(arg)]!) ? 'paper' : 'stamp', () => bet(s, Number(arg)), undefined, 'dust');
      default: throw new Error(`Unknown command "${verb}"`);
    }
  }
  private toggle(what: 'calm' | 'saver' | 'buzz'): void {
    settings[what] = !settings[what];
    saveSettings();
    if (what === 'saver') this.city.tune();
    this.show('settings');
  }

  /** Runs a player action, then shows it in the city. */
  private did(cue: Parameters<Sound['play']>[0], action: () => void, burst?: Burst, pop: Pop = 'coins'): void {
    this.reached = achieve(this.s, action) || this.reached;
    this.draft.borrow = Math.min(this.draft.borrow, act.bankOffer(this.s).limit); // the bank lends less once you owe more
    collectFirsts(this.s);
    sound.play(cue);
    if (this.sheet?.kind === 'site' && burst) this.city.celebrate(this.sheet.site, burst);
    this.city.sync(this.s, true);
    if (this.sheet) this.city.hidePins();
    this.showMedals();
    this.save();
    if (this.reached) return this.celebrate();
    this.draw();
    const again = overlay.querySelector(`[data-do="${this.pressed}"]`);
    if (!again || settings.calm) return;
    again.animate(again.classList.contains('card') ? FLIP : THUMP, { duration: again.classList.contains('card') ? 650 : 320, easing: 'ease-in-out' });
    pops.from(again, pop);
  }
  /** Whatever is being shown because of the last tap. What comes next waits for it. */
  private showing: Promise<void> = Promise.resolve();
  /** The goal was met just now, so what it opens arrives after that. */
  private celebrate(): void {
    this.reached = false;
    this.sheet = null;
    this.growing = true;
    this.draw();
    void wait(settings.calm ? 200 : 900).then(() => this.showing).then(() => { this.city.home(this.s); return this.levelUp(); });
  }
  /** Hits the chest. The last knock opens it. */
  private knock(): void {
    const card = this.cards[0];
    if (card?.kind !== 'chest') throw new Error('There is no chest to knock on');
    const box = overlay.querySelector('.chest .coffer')!, at = card.at;
    at.taps += 1;
    if (at.taps < TAPS) { sound.play('rattle'); buzz('rattle'); this.draw(); pops.from(box, 'dust'); return; }
    at.prize = openChest(this.s, Date.now());
    this.save();
    const big = at.prize.grade === 'gold' || at.prize.grade === 'jackpot';
    sound.play(big ? 'jackpot' : 'ching'); buzz(big ? 'jackpot' : 'ching');
    this.draw();
    pops.from(box, 'coins'); pops.rain(big ? 150 : 50); if (at.prize.grade === 'jackpot') pops.fireworks(7, () => sound.play('bang'));
  }
  /** Thumps a rubber stamp onto the screen. */
  private seal(text: string): void {
    const el = document.createElement('b'); el.className = 'sealed'; el.textContent = text; el.addEventListener('animationend', () => el.remove());
    $('app').append(el);
  }
  /** The last month that had a medal. One a month is an occasion, and the first month has enough going on. */
  private honored = 1;
  private showMedals(): void {
    if (this.s.newFirsts.length && this.s.month > this.honored) { this.honored = this.s.month; toasts.add(view.medal(this.s.newFirsts.shift()!), () => sound.play('first')); }
    const ranks = newRanks(this.s).filter((x) => !this.cards.some((c) => c.kind === 'rank' && c.trait === x.trait && c.rank === x.rank));
    if (ranks.length) { this.cards.push(...ranks.map((x) => ({ kind: 'rank' as const, ...x }))); this.draw(); }
  }

  // ---- moving between scenes ----
  private toTitle(): void {
    this.atTitle = true; this.sheet = null; this.cards = []; this.reached = false;
    this.city.leave(this.s); this.city.morning();
    void this.city.lay(this.saved);
    this.city.sync(this.s, false); this.city.hidePins();
    this.city.opening();
    this.draw();
  }
  /** A new game opens with the film. */
  private begin(s: State, brandNew = false): void {
    this.panel = null;
    sound.play('open');
    const start = async (): Promise<void> => {
      this.s = s; this.saved = s; this.atTitle = false; this.sheet = null; this.paperRead = this.told = 0; this.honored = 1; this.shown = null;
      this.cards = this.cards.filter((c) => c.kind === 'away');
      this.save();
      await this.city.lay(s); this.city.sync(s, false);
      await this.arrive();
      this.draw();
    };
    void (brandNew ? this.film(opening, start) : curtain.over(start));
  }
  /** Plays a film. `after` puts the game back behind the curtain. */
  private film(reel: (at: Studio) => Reel, after: () => Promise<void>): Promise<void> {
    const at = { city: this.city, sound, curtain };
    return show(at, reel(at), () => { this.filming = true; this.draw(); }, () => { this.filming = false; return after(); });
  }
  /** A film in the middle of the game. Afterwards everything is where it was. */
  private interlude(reel: (at: Studio) => Reel): Promise<void> {
    return this.film(reel, async () => { await this.city.lay(this.s); this.city.sync(this.s, false); this.city.home(this.s); this.draw(); });
  }
  /** The first time one of the five is yours, you see what it was. */
  private async remember(site: Lost): Promise<void> {
    this.playing = true; this.draw();
    await wait(settings.calm ? 300 : 1400); // it has to land first
    this.playing = false;
    await this.interlude((at) => flashback(at, this.s, site));
  }
  /** One of the films again, from inside a game. */
  private watchAgain(which: string): void {
    this.sheet = this.panel = null;
    if (!this.idle) throw new Error('The film can only be watched while nothing else is going on');
    if (this.city.visionOn) this.city.setVision(false, this.s);
    void this.interlude((at) => (which === 'opening' ? opening(at) : which === 'pier' ? shopSix(at, this.s) : which === 'finale' ? finale(at, this.s) : which === 'name' ? chapterFilm(at, this.s, OWN_NAME) : flashback(at, this.s, which as Lost)));
  }
  /** Puts the camera where this phase of the game happens. */
  private async arrive(): Promise<void> {
    this.draft.answering = false; this.draft.side = null; // whoever it is, you hear them out first
    const s = this.s;
    if (s.phase === 'scene') return this.stand();
    if (s.phase !== 'event') { this.city.leave(s); this.city.home(s); return; }
    await this.city.enter(eventBy(s.event!).who);
  }

  // ---- scenes you play ----
  private onStage<K extends Scene['kind']>(kind: K): Extract<Scene, { kind: K }> {
    const x = this.s.scene;
    if (x?.kind !== kind) throw new Error(`This isn't the ${kind} scene`);
    return x as Extract<Scene, { kind: K }>;
  }
  private setTheScene(): void { this.save(); void curtain.over(async () => { await this.arrive(); this.draw(); }, this.wayIn()); }
  /** Every kind of scene has its own way of opening. */
  private wayIn(): Look {
    const x = this.s.scene;
    return x ? WAY_IN[x.kind] : 'light';
  }
  /** Puts whoever this scene needs in front of the camera. */
  private async stand(): Promise<void> {
    const x = this.s.scene!;
    switch (x.kind) {
      case 'tax': return this.city.enter('quill');
      case 'poker': return this.city.enter(x.who, 'table');
      case 'contract': return this.city.enter('sterling');
      case 'pitch': return this.city.enter(this.facing = this.shark(), 'studio');
      case 'repo': this.city.leave(this.s); this.city.hidePins(); return this.city.chase(x.blocks);
      case 'rush': this.city.leave(this.s); this.city.focus(x.site); return;
      case 'idea': this.city.leave(this.s); this.city.home(this.s); this.city.hidePins(); return;
    }
  }
  private facing: Mogul = 'delphine';
  /** The investor the camera should be on. */
  private shark(): Mogul { const x = this.onStage('pitch'); return x.deal ?? x.panel[Math.max(0, x.at)] ?? this.facing; }
  /** Does one thing in a scene. */
  private play(cue: Parameters<Sound['play']>[0], action: () => void): void {
    const cash = this.s.cash;
    action();
    sound.play(this.s.cash < cash - 800 ? 'bad' : cue);
    this.save();
    const x = this.s.scene!;
    this.city.feel(scene.moodOf(x));
    if (x.kind === 'repo') void this.city.chase(x.blocks);
    if (x.kind === 'pitch' && this.shark() !== this.facing) { this.facing = this.shark(); this.turning = true; void this.city.enter(this.facing, 'studio').then(() => { this.turning = false; this.draw(); }); return; }
    this.draw();
    if (this.s.cash > cash) { const prize = overlay.querySelector('.num.big, .short, .stats'); if (prize) pops.from(prize, 'coins'); }
  }
  private leaveScene(): void {
    if (this.s.scene?.kind === 'repo' && this.s.scene.result === 'ruined') return this.closeForGood();
    const x = this.s.scene, repo = x?.kind === 'repo', opened = x?.kind === 'contract' && x.result === 'signed';
    this.reached = achieve(this.s, () => endScene(this.s)) || this.reached;
    this.save();
    sound.play('tap');
    void curtain.over(async () => { if (repo) this.city.endChase(); this.playing = opened; this.city.sync(this.s, opened); await this.arrive(); this.draw(); }, 'light').then(async () => { if (opened) { this.playing = false; await this.interlude((at) => shopSix(at, this.s)); this.playing = true; this.draw(); this.cards.push({ kind: 'won', site: 'pier' }); await this.lightsOn(); } this.showMedals(); if (this.reached) this.celebrate(); });
  }

  /** The game is lost. It's gone before the film starts, so closing the page halfway changes nothing. */
  private closeForGood(): void {
    endScene(this.s);
    const { month, best, sank } = this.s.over!;
    this.lastRun = { months: month, best, sank: sank[0]?.id ?? null };
    store.set(LAST_RUN, JSON.stringify(this.lastRun)); store.remove(SAVE); this.saved = null;
    sound.play('tap'); this.city.endChase();
    void this.film((at) => ruin(at, this.s), async () => { this.s = this.fresh(); this.toTitle(); });
  }

  // ---- lunch rush ----
  private rush: Rush | null = null;
  private ticking = 0;
  private perched: Rush['bird'] = null;
  private tieApron(): void {
    const x = this.onStage('rush'), dish = shopAt(this.s, x.site).dish;
    this.rush = new Rush(ON_TOP[dish], performance.now(), settings.calm ? 1.6 : 1); sound.play('drum');
    this.ticking = window.setInterval(() => this.noon(), 60);
    this.draw();
  }
  /** One beat of the lunch rush. It only draws when something happened. */
  private noon(): void {
    const r = this.rush!, line = r.slots.map((g) => `${g?.id}${g?.out ? 'x' : ''}`).join(), said = r.shout.n;
    for (const beat of r.tick(performance.now())) {
      switch (beat) {
        case 'over': return this.closeCounter();
        case 'go': sound.play('bell'); buzz('slam'); break;
        case 'walk': sound.play('aww'); buzz('thud'); break;
        case 'bird': sound.play(this.s.city === 'costa' ? 'gull' : 'flap'); break;
        case 'theft': sound.play('bad'); buzz('bad'); break;
        case 'cool': sound.play('whoosh'); break;
        case 'second': sound.play('tick'); buzz('tick'); this.draw(); break;
      }
    }
    if (r.slots.map((g) => `${g?.id}${g?.out ? 'x' : ''}`).join() !== line || r.shout.n !== said || r.bird !== this.perched) { this.perched = r.bird; this.draw(); }
  }
  private topping(t: Topping): void {
    const r = this.rush!, was = r.hot, { hit, to } = r.add(t, performance.now());
    if (hit === 'blocked') return;
    sound.play(hit === 'wrong' ? 'bad' : hit === 'on' ? 'tap' : 'ching'); buzz(hit === 'wrong' ? 'bad' : hit === 'on' ? 'tap' : 'coin');
    if (hit === 'served') {
      const host = overlay.querySelector('.counter')!, seat = host.querySelectorAll('.seat')[to]!;
      handOver(host, shopAt(this.s, this.onStage('rush').site).dish, host.querySelector('.plated')!.getBoundingClientRect(), seat.getBoundingClientRect());
      setTimeout(() => { if (seat.isConnected) pops.from(seat, 'coins'); }, 230);
    }
    this.draw();
    if (r.hot && !was) { sound.play('fanfare'); buzz('jackpot'); pops.rain(60); }
  }
  private closeCounter(): void {
    const { served, points } = this.rush!;
    clearInterval(this.ticking); this.rush = null;
    this.play(served >= 26 ? 'jackpot' : served >= 14 ? 'level' : 'month', () => finishRush(this.s, served, points));
  }

  /** Nothing is open and nothing is going on: just you and the city. */
  private get idle(): boolean { return this.s.phase === 'plan' && !(this.atTitle || this.filming || this.playing || this.growing || this.turning || this.sheet || this.panel || this.cards.length || this.city.inside || this.reached); }

  // ---- big ideas ----
  /** An idea turns up as soon as nothing else is going on. */
  private think(): void {
    const s = this.s;
    if (s.ideasDue < 1 || !this.idle) return;
    startScene(s, 'idea'); this.city.hidePins(); this.save(); sound.play('vision');
  }
  private haveIdea(id: IdeaId): void {
    take(this.s, id);
    this.reached = achieve(this.s, () => endScene(this.s)) || this.reached;
    this.save(); sound.play('first'); this.seal('Got it');
    this.city.home(this.s); this.city.sync(this.s, true); this.showMedals(); this.draw();
    if (this.reached) this.celebrate();
  }
  /** Everything gets out of the way while what you just paid for goes up on your land. Then somebody cuts the ribbon. */
  private async raise(plot: number, over: string): Promise<void> {
    if (this.s.city !== 'lowside') return;
    const x = this.s.land[plot]!, it = BUILDS[x.build], sign = signboard($('app'), it.name, 30 * x.size);
    this.playing = true; this.sheet = null; this.draw();
    await this.city.construct(plot, (k) => sign.day(k));
    sign.done();
    await ribbon($('app'), sound, { over, name: it.name, why: `${it.blurb} ${it.effect}` }, () => { pops.rain(90); buzz('ching'); });
    this.playing = false; this.draw();
  }

  /** The whole town comes out to look at the pier. A tap ends it early. */
  private async lightsOn(): Promise<void> {
    sound.play('jackpot');
    await this.city.premiere();
    this.playing = false;
    this.draw();
  }

  private choose(index: number): void {
    const s = this.s, event = eventBy(s.event!);
    const was = measure(s), traits = { ...s.traits }, cash = s.cash, known = new Set(Object.keys(s.memories));
    let text = '';
    this.reached = achieve(s, () => { text = choose(s, index); }) || this.reached;
    const chips = (Object.keys(traits) as Trait[]).filter((k) => s.traits[k] > traits[k]).map((k) => `<span style="color:${view.TRAITS[k].color}">${view.TRAITS[k].name} +${s.traits[k] - traits[k]}</span>`);
    const grew = (Object.keys(traits) as Trait[]).find((k) => s.traits[k] > traits[k]);
    if (grew) this.city.feel(LOOKS[grew]);
    if (s.cash !== cash) chips.unshift(`<span class="num ${s.cash < cash - 800 ? 'down steep' : s.cash < cash ? 'down' : 'up'}">${signed(s.cash - cash)}</span>`);
    if (Object.keys(s.memories).some((k) => !known.has(k)) && event.who !== 'morty') chips.push(`<span>${CAST[event.who].name.split(' ').at(event.who === 'rudy' ? -1 : 0)!} will remember this</span>`);
    if (isFork(event)) { const c = event.choices[index]!; this.cards.push({ kind: 'verdict', side: index, chips, text, label: c.label, gains: c.side!.gains, loses: c.side!.loses }); this.save(); this.showMedals(); return this.draw(); }
    this.cards.push({ kind: 'outcome', who: event.who, text, chips, done: changes(s, was) });
    sound.play(s.cash < cash - 800 ? 'bad' : s.cash > cash ? 'coin' : 'stamp');
    this.save();
    this.showMedals();
    this.draw();
  }

  private dismiss(): void {
    const done = this.cards.shift();
    sound.play('tap');
    if (done?.kind === 'rank') { heard(this.s, done.trait, done.rank); this.save(); }
    if (done?.kind === 'outfit') return this.openMonth(done.before);
    if (this.reached && !this.cards.length && !this.city.inside) return this.celebrate();
    if (this.cards.length || !this.city.inside || this.s.phase !== 'plan') { this.draw(); return; }
    void curtain.over(async () => { this.city.sync(this.s, false); await this.arrive(); this.draw(); }, 'light').then(() => { this.showMedals(); if (this.reached) this.celebrate(); });
  }

  // ---- travelling ----
  /** The ticket window is open: the other city goes up behind it, the way it will be when you get there. */
  private plan(): void {
    const s = this.s, to: CityId = s.city === 'costa' ? 'lowside' : 'costa', deputy = deputies(s)[0];
    if (!deputy || s.moves < 1 || s.cash < passage(s, to)) return;
    const there = structuredClone(s); sail(there, to, deputy);
    this.city.expect(there, branchIn(s, to) !== null);
  }
  /** Leaves this city to a deputy and crosses to the other one. It is saved before the ship leaves, so closing the game on the way is the same as arriving. */
  private async sail(to: CityId, deputy: ManagerId): Promise<void> {
    const s = this.s, first = branchIn(s, to) === null;
    this.playing = true;
    document.body.classList.add('boarding');
    await this.city.packed();
    document.body.classList.remove('boarding');
    this.behind = s.city;
    this.reached = achieve(s, () => sail(s, to, deputy)) || this.reached;
    collectFirsts(s);
    this.save();
    if (this.city.visionOn) this.city.setVision(false, s);
    this.sheet = null;
    this.sailing = true;
    this.draw();
    await this.city.voyage(s, () => { this.behind = null; this.listen(); });
    this.sailing = false;
    this.shown = s.cash; // the fare was paid on the other side
    if (first) { this.draw(); await wait(900); this.cards.push({ kind: 'postcard' }); }
    this.playing = false;
    this.showMedals();
    if (this.reached && !first) return this.celebrate();
    this.draw();
  }

  // ---- the month ----
  private async endMonth(): Promise<void> {
    const s = this.s;
    this.sheet = null;
    this.opened = this.draft.helping = this.draft.hint = false;
    if (this.city.visionOn) this.city.setVision(false, s);
    const before = s.cash, report = endMonth(s), how = payday(s);
    this.save();
    this.playing = true;
    this.shown = before;
    this.draw();
    sound.play('month');
    let ding = 0;
    const till = ui.querySelector('#cash')!, r = boxOf(till), to = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const land = (): void => { till.animate(THUMP, { duration: 160 }); if (performance.now() - ding > 130) { ding = performance.now(); sound.play('coin'); } };
    await this.city.sunset(s, (k) => { this.tell(before + (report.closing - before) * k); }, (site) => pops.fly(this.city.spot(site), to, PAYOFF[how].coins, land));
    this.shown = report.closing;
    await this.payoff(report.made, how);
    this.playing = false;
    this.city.sync(s, false);
    sound.play('paper');
    this.draw();
    this.showMedals();
    if (how === 'good' || how === 'huge') void wait(720).then(() => { const stamp = overlay.querySelector('.stamp'); if (stamp) pops.from(stamp, 'confetti'); });
  }

  /** What the month made, as loud as it deserves. A tap skips it, like the sunset. */
  private async payoff(made: number, how: Payday): Promise<void> {
    const p = PAYOFF[how], el = document.createElement('div');
    el.className = `payoff ${how}`; el.innerHTML = `<b>${p.say}</b><span class="num"></span><small>${made < 0 ? 'lost' : 'made'} this month</small>`;
    $('app').append(el);
    sound.play(p.cue); buzz(p.feel); pops.rain(p.rain); pops.fireworks(p.fireworks, () => sound.play('bang'));
    if (p.crowd) sound.play(p.crowd);
    if (how === 'huge' || how === 'loss') this.city.jolt();
    const num = el.querySelector('span')!, sign = made < 0 ? '' : '+';
    let clicks = 0;
    await this.city.tween(settings.calm ? 0.8 : p.secs, (k) => {
      const up = 1 - (1 - Math.min(1, k * 1.8)) ** 3; num.textContent = `${sign}${brief(Math.round(made * up))}`;
      if (up * 14 > clicks + 1) { clicks++; sound.play('tick'); } // the till counts along, and slows down with it
    });
    void el.animate({ opacity: 0, transform: 'scale(1.08)' }, { duration: 220, fill: 'forwards' }).finished.then(() => el.remove());
  }

  private next(): void {
    const s = this.s, level = s.level, wore = s.outfit;
    const blow = nextMonth(s);
    if (blow) this.cards.push({ kind: 'blow', blow });
    this.save();
    sound.play('tap');
    if (s.outfit === wore) return this.openMonth(level);
    void curtain.over(async () => { this.city.morning(); await this.city.enter(s.outfit); this.cards.push({ kind: 'outfit', before: level }); this.draw(); }, 'light');
  }
  /** Starts the month: a visitor, a scene, or the city, and then whatever the last goal opened. */
  private openMonth(level: number): void {
    const s = this.s;
    if (s.phase !== 'plan' || this.city.inside) {
      this.growing = s.level > level;
      void curtain.over(async () => { this.city.morning(); this.city.sync(s, false); await this.arrive(); this.draw(); }, this.wayIn()).then(() => { if (this.growing) void this.levelUp(); });
      return;
    }
    this.city.sunrise();
    this.city.home(s);
    this.city.sync(s, false);
    this.growing = s.level > level;
    this.draw();
    if (this.growing) void this.levelUp();
  }
  /** Something opened: the streets rise first, then we say what it is. */
  private async levelUp(): Promise<void> {
    const opened = prizeAt(this.s.level);
    await wait(500);
    if (opened && !isPhoto(opened)) { sound.play('grow'); const sign = signboard($('app'), opened.name, 30); await this.city.grow(opened.id, this.s, (k) => sign.day(k)); sign.done(); }
    const chapter = chapterAt(this.s.level), turned = chapter !== chapterAt(this.s.level - 1);
    if (turned) { await this.interlude((at) => chapterFilm(at, this.s, chapter)); this.cards.push({ kind: 'chapter', chapter }); }
    if (this.s.level === LAST_LEVEL) await this.interlude((at) => finale(at, this.s));
    this.cards.push({ kind: 'level', level: this.s.level });
    if (this.s.level === LAST_LEVEL) this.cards.push({ kind: 'ending' });
    this.growing = false;
    buzz('ching');
    this.draw();
    const prize = overlay.querySelector('.gift, .coin');
    if (prize) pops.from(prize, 'confetti');
  }
  /** Takes the player to the thing that just opened, one calm step at a time: the card closes, the city turns, the menu comes up on the right page, and then Marge points. */
  private async showMe(what: Unlock): Promise<void> {
    sound.play('tap'); this.draw();
    await wait(300);
    this.goTo(what);
    const x = POINTERS[what];
    if (!x) return;
    await wait(850);
    if (this.cards.length || this.s.phase !== 'plan' || !document.querySelector(x.at)) return; // they were quicker, and are already somewhere else
    this.spot.on(x.at, x.say); sound.play('spot');
  }
  /** Takes the player to whatever Marge is worried about. */
  private async fix(id: WorryId, site: SiteId | null): Promise<void> {
    const x = placeFor(this.s, id, site);
    if (x.site) { this.openSite(x.site); this.draft.tab = x.tab; this.draw(); } else this.open({ kind: 'money' });
    await wait(850);
    if (!this.sheet || !document.querySelector(x.at)) return; // they were quicker, and are already somewhere else
    this.spot.on(x.at, x.say); sound.play('spot');
  }
  private goTo(what: Unlock): void {
    const at = (site: SiteId, part: keyof typeof PAGE): void => { this.openSite(site); this.draft.tab = PAGE[part]; this.draw(); };
    switch (what) {
      case 'crew': case 'upgrades': case 'suppliers': case 'managers': case 'ads': return at(this.s.shops[0]!.site, what);
      case 'station': case 'plaza': case 'stadium': case 'diner': case 'sands': case 'port': case 'hotel': case 'pier': return this.openSite(what);
      case 'visitors': callVisitor(this.s); return this.s.phase === 'event' ? this.setTheScene() : this.open({ kind: 'office' });
      case 'tax': return taxDue(this.s) ? this.handle('play', ['tax']) : this.open({ kind: 'money' });
      case 'pitch': return this.handle('play', ['pitch']);
      case 'poker': return poker.canPlayPoker(this.s) ? this.handle('play', ['poker']) : this.open({ kind: 'office' });
      case 'paper': return this.open({ kind: 'paper' });
      case 'bank': return this.open({ kind: 'money' });
      case 'rival': this.city.focus('corner'); return this.open({ kind: 'rival' });
      case 'vision': case 'crown': this.city.setVision(true, this.s); sound.play('vision'); return this.draw();
      case 'menu': case 'street': case 'seafood': case 'legend': return at(this.s.shops[0]!.site, 'menu');
      case 'ideas': return this.draw();
      case 'rush': return this.openSite(this.s.ownerAt);
      case 'land': case 'bigger': case 'estates': return this.open({ kind: 'land' });
      case 'exchange': case 'takeover': case 'board': return this.open({ kind: 'exchange' });
      case 'costa': return this.open({ kind: 'ship' });
      case 'seasons': return at(this.s.shops[0]!.site, 'year');
      case 'shutter': return at((this.s.shops.find((x) => act.canShut(this.s, x.site)) ?? this.s.shops[0]!).site, 'year');
    }
  }

  // ---- drawing ----
  private overlayHtml(): string {
    const s = this.s, card = this.cards[0];
    if (this.filming) return '';
    if (this.atTitle) return view.titleScreen(this.saved, this.lastRun ? lastRunLine(this.lastRun) : '');
    if (this.playing || this.growing) return '';
    switch (card?.kind) {
      case 'blow': return blowCard(s, card.blow);
      case 'chest': return chestView(s, card.at, Date.now());
      case 'outcome': return view.outcomeCard(card.who, card.text, card.chips, card.done);
      case 'verdict': return view.verdictCard(card.side, card.text, card.label, card.gains, card.loses, card.chips);
      case 'rank': return view.rankCard(s, card.trait, card.rank);
      case 'first': return view.firstCard(card.id);
      case 'away': return view.awayCard(s, card.amount);
      case 'level': return view.levelCard(s, card.level);
      case 'won': return view.wonCard(s, card.site);
      case 'outfit': return view.outfitCard(s);
      case 'chapter': return view.chapterCard(s, card.chapter);
      case 'postcard': return travel.postcard(s);
      case 'ending': return travel.hoarding();
    }
    if (s.phase === 'report') return view.reportSheet(s, this.draft);
    if (s.phase === 'event') return view.eventCard(s, this.draft);
    switch (s.scene?.kind) {
      case 'tax': return scene.taxView(s, s.scene, this.draft.answering);
      case 'poker': return scene.pokerView(s, s.scene, this.draft.answering);
      case 'pitch': return scene.pitchView(s, s.scene, this.draft.answering);
      case 'repo': return scene.repoView(s, s.scene);
      case 'contract': return contractView(s, s.scene);
      case 'rush': return rushView(s, s.scene, this.rush, performance.now());
      case 'idea': return empire.ideaView(s, s.scene);
    }
    switch (this.sheet?.kind) {
      case undefined: return '';
      case 'site': return siteSheet(s, this.sheet.site, this.draft);
      case 'paper': return paperSheet(s, this.draft);
      case 'money': return view.moneySheet(s, this.draft);
      case 'office': return view.officeSheet(s, this.draft, this.guide.notebook);
      case 'rival': return view.rivalSheet(s, this.draft);
      case 'ship': return travel.shipSheet(s, this.draft);
      case 'land': return empire.landSheet(s, this.draft);
      case 'exchange': return empire.exchangeSheet(s, this.draft);
    }
  }
  private panelHtml(): string {
    switch (this.panel) {
      case null: return '';
      case 'settings': return view.settingsPanel(!this.atTitle, this.city);
      case 'calendar': return almanac(this.s, this.draft.day);
      case 'info': return view.infoPanel();
      case 'credits': return view.creditsPanel();
      case 'extra': return view.extraPanel();
      case 'confirm': return view.confirmPanel();
    }
  }

  /** Name tags stay between the goal and the bottom panel, also while either is still unfolding. */
  private readonly frame = new ResizeObserver(() => {
    const goal = ui.querySelector('.goal'), rail = ui.querySelector('.rail'), deck = ui.querySelector<HTMLElement>('.deck');
    if (goal && rail && deck) { this.city.roof = boxOf(goal).bottom; this.city.rail = boxOf(rail); this.city.floor = deck.offsetTop; }
  });
  /** The last goal that was spelled out, so you always know what is next and why. */
  private told = 0;
  private draw(): void {
    this.think();
    if (this.sheet?.kind !== 'ship' && !this.playing) this.city.forget();
    if (this.idle && !this.guide.touring && this.told !== this.s.level && !goalMet(this.s)) { const level = this.told = this.s.level; this.draft.fresh = true; sound.play('sparkle'); setTimeout(() => { if (this.told === level) { this.draft.fresh = false; this.draw(); } }, 6200); }
    if (this.idle && this.city.away && !this.city.visionOn) this.city.home(this.s); // whatever took the camera away is over
    const s = this.s, over = this.overlayHtml(), tip = this.playing || this.growing || this.city.visionOn ? null : this.guide.tip(s);
    document.body.classList.toggle('playing', this.playing || this.growing);
    this.city.soften(this.panel !== null || (over !== '' && !this.atTitle && !this.city.inside && !['site', 'land'].includes(this.sheet?.kind ?? '')));
    document.body.classList.toggle('sailing', this.sailing);
    document.body.classList.toggle('away', over !== '' || this.panel !== null);
    document.body.classList.toggle('calm', settings.calm);
    if (!this.sailing) morph(ui, this.atTitle || this.filming ? '' : `<div class="top col">${view.hud(s, this.shown ?? s.cash, countdown(s))}${this.playing || this.city.inside ? '' : ticker(s)}${view.goal(s, this.draft.hint, this.draft.fresh)}${view.rail(s, this.city.visionOn, s.level > 1 && chestReady(s, Date.now()))}</div>${view.deck(s, tip, this.paperRead === s.month, this.city.visionOn ? view.mapNote(s, this.draft.flow) : '', this.idle && !this.city.visionOn && !this.guide.touring ? warningNote(s) : '')}`);
    for (const el of ui.querySelectorAll('.goal, .rail, .deck')) el.toggleAttribute('inert', document.body.matches('.away, .playing')); // nothing behind an open window can be reached, by a keyboard either
    const card = overlay.querySelector<HTMLElement>('.bubble:not([data-leaving])'), top = card?.offsetTop ?? 0;
    morph(overlay, over);
    morph(panels, this.panelHtml());
    const bubble = overlay.querySelector<HTMLElement>('.bubble:not([data-leaving])');
    for (const el of ui.querySelectorAll('.top, .deck')) this.frame.observe(el);
    if (bubble) this.city.room = bubble.offsetTop / screenH();
    if (bubble && bubble === card && bubble.offsetTop !== top) this.settle(bubble, top - bubble.offsetTop);
    if (!this.playing && !this.atTitle && !this.filming) this.rollCash();
    this.countUp();
    const clock = overlay.querySelector<HTMLElement>('.chest .clock');
    if (clock) runClock(clock, () => chestLeft(this.s, Date.now()), () => this.draw());
    const film = overlay.querySelector<HTMLElement>('.clip');
    if (film) void curtain.lifted.then(() => roll(film, () => sound.play('blip')));
    for (const host of [overlay, panels]) for (const el of host.children) this.greet(el);
    if (this.talker && (!this.talker.isConnected || this.talker.hasAttribute('data-leaving'))) { sound.shush(); this.talker = null; }
    this.look();
    void curtain.lifted.then(() => toasts.room(this.idle && !this.guide.touring));
    if (!this.filming) this.listen();
  }

  /** A card that got taller or shorter moves there, instead of jumping. */
  private settle(card: HTMLElement, from: number): void {
    if (!settings.calm) card.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${-from * 0.05}px)`, offset: 0.7 }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.25,.8,.3,1)' });
  }
  private talker: Element | null = null;
  private readonly met = new WeakSet<Element>();
  /** Something new is on its way in: you hear it, feel it, and then it speaks. */
  private greet(el: Element): void {
    if (this.met.has(el) || el.hasAttribute('data-leaving')) return;
    this.met.add(el);
    const there = (): boolean => el.isConnected && !el.hasAttribute('data-leaving');
    void curtain.lifted.then(() => {
      for (const b of beatsFor(el)) setTimeout(() => {
        if (!there()) return;
        if (b.cue) sound.play(b.cue);
        if (b.shake) { this.city.jolt(); buzz('thud'); }
        if (b.pop) { const r = boxOf(el); pops.at(r.left + r.width / 2, r.top + (r.height > screenH() * 0.9 ? r.height * 0.43 : Math.min(r.height / 2, 90)), b.pop); }
        if (b.fireworks) pops.fireworks(b.fireworks, () => { if (there()) sound.play('bang'); });
      }, b.at);
      const says = speaker(el), tag = el.querySelector('.plate');
      if (!says || !tag) return;
      this.talker = el;
      const secs = sound.talk(VOICES[says.who], says.letters, 0.55);
      this.city.speak(true); setTimeout(() => this.city.speak(false), secs * 1000);
      if (!settings.calm) tag.animate(CHAT, { duration: 260, delay: 550, iterations: Math.round((secs * 1000) / 260) });
    });
  }

  /** The street is only heard from the street, and a shop's machines only from beside them. */
  private listen(): void {
    const s = this.s, winter = WINTER.includes(calendarMonth(s.month)), beach = (this.behind ?? s.city) === 'costa';
    const chapter = chapterAt(s.level), late = chapter > 7;
    sound.turnPage(beach && winter ? 6 : late ? chapter : !beach ? Math.min(4, chapter) : isOpen(s, 'pier') ? 7 : 5, this.atTitle ? 1 : s.level); // each city has its own band, winter by the sea has a very small one, and every level has its own song
    sound.listen(s.market.mood, this.sailing ? 'sea' : this.atTitle || this.city.inside ? 'inside' : !beach ? 'street' : winter ? 'winter shore' : 'shore');
  }

  /** Tells Marge what is on screen, so she can point at the right thing. */
  private look(): void {
    const s = this.s, sheet = this.sheet, menu: Menu | null = s.phase === 'report' ? 'report' : !sheet ? null : sheet.kind !== 'site' ? sheet.kind : s.shops.some((x) => x.site === sheet.site) ? 'shop' : 'lease';
    this.guide.show({ s, menu, vision: this.city.visionOn, busy: this.atTitle || this.filming || this.playing || this.growing || this.cards.length > 0 || this.panel !== null, opened: this.opened });
  }

  private tell(cash: number): void { $('cash').textContent = brief(cash); }
  /** Cash never jumps: it rolls to its new value. */
  private rollCash(): void {
    const from = this.shown ?? this.s.cash, to = this.s.cash, start = performance.now();
    this.shown = to;
    if (from === to || settings.calm) { this.tell(to); return; }
    const step = (now: number): void => { if (this.shown !== to || this.atTitle || this.filming) return; const k = Math.min(1, Math.max(0, (now - start) / 550)); this.tell(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  /** Big figures count up to their value the first time they appear. */
  private countUp(): void {
    for (const el of overlay.querySelectorAll<HTMLElement>('[data-count]')) {
      if (this.counted.has(el)) continue;
      this.counted.add(el);
      if (settings.calm) continue;
      const to = Number(el.dataset['count']), show = 'plus' in el.dataset ? briefSigned : brief, start = performance.now() + 200;
      const step = (now: number): void => { if (!el.isConnected) return; const k = Math.min(1, Math.max(0, (now - start) / 700)); el.textContent = show(to * (1 - (1 - k) ** 4)); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
  }
}

// ---- opening up ----
declare global {
  /** Counts the loading screen up to a percentage, taking about this many milliseconds (index.html). */
  function fillTo(goal: number, ms: number): Promise<unknown>;
}
const boot = $('boot');
/** Says what comes next, and lets the count climb to `goal` while it happens. The screen has to be moving before the phone gets busy again. */
const squeeze = async (goal: number, ms: number, quip: string): Promise<void> => { await shown(); boot.querySelector('.quip')!.textContent = quip; void fillTo(goal, ms); await shown(); };

const phone = framed ? new Phone() : null;
await phone?.launched();
await squeeze(38, 700, 'Finding the good napkins');
await Promise.all(['20px "Lilita One"', '20px "Alfa Slab One"', '600 16px "Nunito Variable"'].map((f) => document.fonts.load(f)));
await squeeze(52, 1200, 'Waking up the neighbors');
await unpackPeople();
await squeeze(76, 3000, 'Paving the streets');
const city = new Stage($('city'), $('pins'), load()?.city ?? 'lowside');
city.onLost = lightsOut;
await squeeze(95, 3600, 'Turning on the lights');
const game = new Game(city);
if (phone) { phone.onLeave = () => game.away(); phone.onReturn = () => game.back(); }
await city.ready();
if (city.unaided) toasts.add(view.slowNote(), () => {});
await shown();
boot.querySelector('.quip')!.textContent = 'Open for business';
await fillTo(100, 900);
boot.classList.add('ready');
boot.querySelector<HTMLElement>('.enter')!.focus({ preventScroll: true });
await new Promise((go) => boot.addEventListener('click', go, { once: true })); // one tap to raise the shutter, which is also what lets the music in
sound.start();
city.rest(false);
sound.play('shutter');
buzz('slam');
boot.classList.add('open');
document.body.classList.add('started');
if (phone && !phone.open) game.away(); // they went back to the home screen while it was loading
if (!settings.calm) {
  // The two words of the name land on the city (show.css), and the city celebrates.
  for (const at of [760, 1000]) setTimeout(() => { sound.play('slam'); city.jolt(); buzz('slam'); pops.at(screenW() / 2, screenH() * (at < 800 ? 0.17 : 0.27), 'dust'); }, at);
  setTimeout(() => { sound.play('fanfare'); pops.fireworks(5, () => sound.play('bang')); }, 1250);
}
await wait(settings.calm ? 50 : 1700);
boot.remove();
game.deliver();
if (import.meta.env.DEV) Object.assign(window, { game, city, sound, curtain, pops, Sound, reels: await import('./ui/reels'), clips: await import('./ui/clips'), pic: (await import('./ui/pictures')).pic });
