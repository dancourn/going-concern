import type { CharacterId } from '../content/cast';

export type CityId = 'lowside' | 'costa';
export type Trait = 'shark' | 'builder' | 'gambler' | 'champion';
export type SupplierId = 'mystery' | 'standard' | 'butcher';
export type CityId = 'lowside' | 'costa';
export type SiteId = 'corner' | 'station' | 'plaza' | 'stadium' | 'diner' | 'boardwalk' | 'sands' | 'port' | 'hotel' | 'pier';
export type ManagerId = 'brenda' | 'gus' | 'priya' | 'dale' | 'nell' | 'skip' | 'coco';
export type RivalLesson = 'price' | 'quality' | 'buzz';

/** Who money comes from and goes to on the money map. `home` is what your other city sends. */
export type FlowId = 'customers' | 'home' | 'supplier' | 'rent' | 'wages' | 'bank' | 'living' | 'partners' | 'kept';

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
  group: 'sales' | 'costs' | 'finance' | 'investing' | 'tax' | 'other' | 'away';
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

export interface Headline {
  text: string;
  byline: string;
  shock: string | null;
  checked: boolean;
}
export interface Paper { lead: string; leadBody: string; headlines: Headline[]; ad: string }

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
export interface RepoScene { kind: 'repo'; blocks: number; owed: number; unit: number; offered: string[]; used: string[]; said: string; result: 'saved' | 'towed' | null }
/** The four things you play rather than read. */
/** What Sterling Worthington hopes you won't read. */
export type Trap = 'upward' | 'share' | 'sausages' | 'always' | 'guarantee';
export type ClauseId = Trap | 'insured' | 'sign' | 'quiet';
/** `minutes` is how long he'll still wait, and `goodwill` how many fair lines you can strike before he leaves. */
export interface ContractScene { kind: 'contract'; clauses: { id: ClauseId; read: boolean; struck: boolean }[]; open: ClauseId | null; minutes: number; orders: number; goodwill: number; said: string; result: 'signed' | 'walked' | 'refused' | null }
export type Scene = TaxScene | PokerScene | PitchScene | RepoScene | ContractScene;

export type Mood = 'calm' | 'boom' | 'crash';
export type Outfit = 'you-wrinkled' | 'you-pressed' | 'you-tailored' | 'you-linen';

export interface History { month: number; cash: number; profit: number; made: number; netWorth: number }

export interface State {
  version: 4;
  /** One goal per level. Reaching it opens one new thing. */
  level: number;
  /** The goal was met before this month began, so it pays out at the end of it. */
  waits: boolean;
  rng: number;
  month: number;
  phase: 'event' | 'scene' | 'plan' | 'report';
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
  /** Recent ticker headlines, newest first. */
  wire: { month: number; text: string }[];
  rival: Rival;
  paper: Paper;
  ledger: Entry[];
  /** Last month on the money map. */
  flows: Record<FlowId, number> | null;
  report: Report | null;
  history: History[];
  firsts: Record<string, number>;
  newFirsts: string[];
  lastSeen: number;
}
