import type { CharacterId } from '../content/cast';
import type { ReporterId } from '../content/reporters';

export type CityId = 'lowside' | 'costa';
export type Trait = 'shark' | 'builder' | 'gambler' | 'champion';
export type SupplierId = 'mystery' | 'standard' | 'butcher';
export type SiteId = 'corner' | 'station' | 'plaza' | 'stadium' | 'diner' | 'boardwalk' | 'sands' | 'port' | 'hotel' | 'pier';
export type ManagerId = 'brenda' | 'gus' | 'priya' | 'dale' | 'nell' | 'skip' | 'coco';
export type RivalLesson = 'price' | 'quality' | 'buzz';

export type DishId = 'dogs' | 'chili' | 'lemonade' | 'pretzel' | 'soup' | 'icecream' | 'tacos' | 'noodles' | 'fries' | 'notdogs' | 'fish' | 'crab' | 'ice' | 'gold' | 'tasting' | 'breakfast';
export type IdeaId = 'sauce' | 'drill' | 'bulk' | 'charm' | 'gossip' | 'coffee' | 'coats' | 'shade' | 'cards' | 'autopilot' | 'napkins' | 'bargain' | 'payroll' | 'golf' | 'boat' | 'famous' | 'acres' | 'purist' | 'variety' | 'tips' | 'doorstep' | 'frugal';
export type BuildId = 'farm' | 'park' | 'flats' | 'works' | 'fair' | 'cinema' | 'school' | 'wind';
export type StockId = 'synrgy' | 'pike' | 'tubes' | 'cruise' | 'press';

/** Everything an idea, a building or a bit of news can bend. Dollars for `worth` and `purist`, points for `rep`, a yearly rate for `rate`, a number of `moves`. The rest multiply. */
export interface Mods { worth: number; passers: number; cost: number; speed: number; rent: number; wages: number; pay: number; rep: number; moves: number; rate: number; lend: number; tax: number; land: number; fade: number; purist: number; rush: number; living: number }
/** Something that is going on for a while, everywhere or at one stand. */
export interface Spell { label: string; good: boolean; left: number; site: SiteId | null; mods: Partial<Mods> }
export interface Plot { build: BuildId; size: 1 | 2 | 3; cost: number }
/** `fair` is what it is quietly worth. Nobody can see it. */
export interface Quote { price: number; fair: number; past: number[]; shares: number; paid: number }

/** Who money comes from and goes to on the money map. `home` is what your other city sends. */
export type FlowId = 'customers' | 'home' | 'land' | 'supplier' | 'rent' | 'wages' | 'bank' | 'living' | 'partners' | 'kept';

/**
 * Every movement of value goes through one of these.
 * cash: change in the bank. profit: change in earnings. capital: owners putting money in or taking it out.
 */
export interface Entry {
  label: string;
  cash: number;
  profit: number;
  capital: number;
  why: string;
  group: 'sales' | 'costs' | 'finance' | 'investing' | 'tax' | 'other' | 'away' | 'land';
  /** Its line on the money map. One-off things aren't on it. */
  flow: FlowId | null;
}

export interface Loan { id: string; label: string; balance: number; rate: number; payment: number }
export interface Receivable { id: string; from: string; amount: number; due: number }
export interface Holding { id: string; label: string; book: number }

export interface ShopMonth {
  passers: number;
  factors: { label: string; mult: number }[];
  wanted: number;
  rivalTook: number;
  capacity: number;
  sold: number;
  turnedAway: number;
  price: number;
  unitCost: number;
  sales: number;
  ingredients: number;
  wages: number;
  managerPay: number;
  rent: number;
  profit: number;
}

export interface Shop {
  site: SiteId;
  dish: DishId;
  price: number;
  staff: number;
  supplier: SupplierId;
  kitchen: number;
  looks: number;
  reputation: number;
  buzz: number;
  rent: number;
  equipment: number;
  manager: ManagerId | null;
  /** The month it opens again, while it's closed for the season. */
  shut: number | null;
  /** Everything it has ever sold. */
  served: number;
  last: ShopMonth | null;
}

/** Something wrong in a city you left. It eats part of the sales there until you go back. */
export interface Trouble { what: string; cut: number }
/** A city you own and aren't in. A deputy runs it, keeps a share, and sends you the rest. */
export interface Branch {
  city: CityId;
  shops: Shop[];
  deputy: ManagerId;
  /** What reached you last month. */
  sent: number;
  /** Months since you left. */
  months: number;
  trouble: Trouble | null;
}

export interface Rival {
  price: number;
  quality: number;
  reach: Record<SiteId, number>;
  grudge: number;
  lessons: RivalLesson[];
  losingStreak: number;
  returnsOn: number | null;
  defeats: number;
}

/** A story, who wrote it, what it says will happen, and whether it does. Nobody knows that last part until the month is over. */
export interface Headline { text: string; by: ReporterId; shock: string; holds: boolean }
/** What came of a story, and what it made or cost you if you had got ready for it. */
export interface Outcome extends Headline { made: number }
export interface Paper {
  lead: string; leadBody: string;
  /** Who or what is in the photo. */
  pic: string;
  headlines: Headline[]; ad: string;
  /** What it costs you if you get ready for something that never happens. */
  stake: number;
  /** The one story you are getting ready for. */
  bet: Headline | null;
  /** Last month's stories, now that everybody knows. */
  last: Outcome[];
  /** The month everything was last printed, so you don't read it twice in a year. */
  printed: Record<string, number>;
}

export interface Report {
  month: number;
  entries: Entry[];
  opening: number;
  closing: number;
  profit: number;
  /** The part of the profit that came in with the month end. Tax, visitors and poker had already happened. */
  made: number;
  shops: { site: SiteId; result: ShopMonth }[];
  shocks: string[];
  marge: string;
}

export interface Partner { who: CharacterId; share: number }

export interface Receipt { what: string; amount: number; kind: 'work' | 'grey' | 'home' }
export interface TaxScene {
  kind: 'tax'; profit: number; pile: Receipt[];
  /** The part of each receipt you claimed, in order. */
  claims: (0 | 0.5 | 1)[];
  result: { bill: number; fine: number; saved: number; missed: number; questioned: string[]; plan: number } | null;
}
export interface Card { rank: number; suit: number }
export type Mogul = 'chip' | 'lorraine' | 'zane' | 'delphine';
export interface PokerScene {
  kind: 'poker'; who: Mogul; chip: number; you: number; them: number; hand: number; step: 'stake' | 'act' | 'shown' | 'over';
  yours: Card[]; theirs: Card[]; pot: number;
  /** What it costs to match their bet. Zero when they checked. */
  call: number;
  tell: string; said: string; won: 'you' | 'them' | 'split' | null;
}
type Shark = 'delphine' | 'lorraine' | 'zane';
export interface PitchScene {
  kind: 'pitch'; worth: number; cash: number; share: number; panel: Shark[];
  /** Which shark is asking. -1 while you set your ask. */
  at: number;
  mood: Record<Shark, number>; caught: boolean; offers: { who: Shark; share: number; out: boolean }[]; pushed: boolean; said: string; deal: Shark | null;
}
export interface RepoScene { kind: 'repo'; blocks: number; owed: number; unit: number; offered: string[]; used: string[]; said: string; result: 'saved' | 'towed' | 'ruined' | null; /** Who turned up when the truck got there. */ by: Trait | null }
/** The four things you play rather than read. */
/** What Sterling Worthington hopes you won't read. */
export type Trap = 'upward' | 'share' | 'sausages' | 'always' | 'guarantee';
export type ClauseId = Trap | 'insured' | 'sign' | 'quiet';
/** `minutes` is how long he'll still wait, and `goodwill` how many fair lines you can strike before he leaves. */
export interface ContractScene { kind: 'contract'; clauses: { id: ClauseId; read: boolean; struck: boolean }[]; open: ClauseId | null; minutes: number; orders: number; goodwill: number; said: string; result: 'signed' | 'walked' | 'refused' | null }
/** One of three, for good. */
export interface IdeaScene { kind: 'idea'; offers: IdeaId[] }
/** Twenty seconds at the counter. The tapping happens on screen; this is what came of it. */
export interface RushScene { kind: 'rush'; site: SiteId; result: { served: number; tips: number; crowd: number } | null }
export type Scene = IdeaScene | RushScene | TaxScene | PokerScene | PitchScene | RepoScene | ContractScene;

export type Mood = 'calm' | 'boom' | 'crash';
export type Outfit = 'you-wrinkled' | 'you-pressed' | 'you-tailored' | 'you-linen';

/** Something that sinks businesses. Marge has a word for each of them. */
export type WorryId = 'burn' | 'cheap' | 'dear' | 'idle' | 'queue' | 'name' | 'debt' | 'thin' | 'alone' | 'loser';
/** How it ended. */
export interface Over { month: number; best: number; owed: number; sank: { id: WorryId; months: number; cost: number }[] }

export interface History { month: number; cash: number; profit: number; made: number; netWorth: number }

export interface State {
  version: 7;
  /** One goal per level. Reaching it opens one new thing. */
  level: number;
  /** The month you reached it. */
  leveled: number;
  /** The goal is already met, and pays out at the end of the month. */
  waits: boolean;
  rng: number;
  month: number;
  phase: 'event' | 'scene' | 'plan' | 'report' | 'over';
  moves: number;
  cash: number;
  openingCash: number;
  /** Where you are. `shops` are the ones here. */
  city: CityId;
  branches: Branch[];
  shops: Shop[];
  ownerAt: SiteId;
  loans: Loan[];
  receivables: Receivable[];
  holdings: Holding[];
  partners: Partner[];
  /** Profit made since the auditor last came. */
  taxable: number;
  credit: number;
  insured: boolean;
  ingredientDeal: number;
  staffSkill: number;
  traits: Record<Trait, number>;
  memories: Record<string, number>;
  eventsSeen: Record<string, number>;
  event: string | null;
  scene: Scene | null;
  /** How the whole economy is doing, and for how many more months. */
  market: { mood: Mood; left: number };
  outfit: Outfit;
  /** Decides who loves what. Different in every game. */
  tastes: number;
  /** Dishes whose welcome you know, at each stand. */
  known: Record<SiteId, DishId[]>;
  craze: { dish: DishId; left: number } | null;
  ideas: IdeaId[];
  /** Ideas you have earned and not chosen yet. */
  ideasDue: number;
  spells: Spell[];
  land: Plot[];
  stocks: Record<StockId, Quote>;
  /** What selling shares has earned you so far. */
  gains: number;
  /** Percent of Worthington Holdings that is yours. */
  stake: number;
  /** The most people you ever served in one lunch rush. */
  rushBest: number;
  /** Recent ticker headlines, newest first. */
  wire: { month: number; text: string }[];
  rival: Rival;
  paper: Paper;
  ledger: Entry[];
  /** Last month on the money map. */
  flows: Record<FlowId, number> | null;
  report: Report | null;
  history: History[];
  /** What has been wrong: how many months in a row, how many in all, and what it has cost. */
  woes: Partial<Record<WorryId, { row: number; months: number; cost: number }>>;
  /** The month the truck got you. The bank saves you once, and then not again for a year. */
  towed: number | null;
  over: Over | null;
  /** The daily chest: when you last opened it, in real time, and how many days in a row. */
  chest: { opened: number; streak: number };
  /** Every reporter's track record, as far as you have seen it. */
  desk: Partial<Record<ReporterId, { right: number; wrong: number }>>;
  firsts: Record<string, number>;
  newFirsts: string[];
  lastSeen: number;
}
