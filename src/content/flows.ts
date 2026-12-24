import type { CityId, FlowId, State } from '../sim/types';
import { CAST } from './cast';
import { CITIES } from './cities';
import { DISHES } from './dishes';
import { MANAGERS } from './sites';
import { supplierOf } from './suppliers';

interface Stop {
  /** Whose picture is on the label. */
  pic: (s: State) => string;
  label: string;
  /** Who it is, and why the money goes there. */
  who: (s: State) => string;
  why: string;
}
/** The shop that buys the most food speaks for the rest. */
const main = (s: State) => [...s.shops].sort((a, b) => (b.last?.ingredients ?? 0) - (a.last?.ingredients ?? 0))[0]!;

/** These are the same people wherever you are. */
const EVERYWHERE: Pick<Record<FlowId, Stop>, 'home' | 'land' | 'partners' | 'kept'> = {
  land: { pic: () => 'farm', label: 'Your land', who: () => 'Things you own', why: 'Buildings, shares, and anything else that pays you **while you sleep**. Nobody has to serve a single customer for this one.' },
  home: { pic: (s) => s.branches[0]!.deputy, label: 'Other city', who: (s) => `${MANAGERS[s.branches[0]!.deputy].name}, running ${CITIES[s.branches[0]!.city].name}`, why: "What your other city made last month, after its own bills and your **deputy's share**. If this turns red, somebody should go and look." },
  partners: { pic: (s) => s.partners[0]!.who, label: 'Partners', who: () => 'People who own a slice', why: 'They bought a share of the company, so they get a share of the profit **every month** you make one.' },
  kept: { pic: () => 'cash', label: 'You keep', who: () => "What's left", why: "Everything coming in, minus everybody else on this map. Tax, upgrades and one-time bills aren't on it. To make it bigger, find the **thickest red line**." },
};

/** Everyone on the Money Vision map of each city. Each one stands where that person really is. */
export const FLOWS: Record<CityId, Record<FlowId, Stop>> = {
  lowside: {
    ...EVERYWHERE,
    customers: { pic: (s) => main(s).dish, label: 'Customers', who: (s) => `People buying ${DISHES[main(s).dish].unit}`, why: 'Money from people buying lunch. It has to pay for **every red line** on this map.' },
    supplier: { pic: (s) => `van-${main(s).supplier}`, label: 'Ingredients', who: (s) => supplierOf(main(s)).name, why: 'What you pay for food. The truck drives it in every morning. The more you sell, the **more you pay**.' },
    rent: { pic: () => 'lorraine', label: 'Rent', who: () => `${CAST.lorraine.name}, your landlord`, why: 'She owns the ground under your shops. That building is her office, **Pike Homes**. She gets the same if you sell one hot dog or a thousand.' },
    wages: { pic: () => 'hire', label: 'Wages', who: () => 'Your crew, on their way home', why: 'What you pay your crew and managers. It goes to the houses past the park, because that\'s where they live. They get paid **before you do**.' },
    bank: { pic: () => 'penelope', label: 'Loans', who: () => `${CAST.penelope.name}, First Reluctant Bank`, why: "Morty's old debt, and anything you've borrowed since. It stops when the loan is **paid off**." },
    living: { pic: (s) => s.outfit, label: 'You', who: () => 'Your room above the laundry', why: 'A bed, a bus pass and a lot of ramen. Your insurance is in here too. Even a mogul has to live somewhere.' },
  },
  costa: {
    ...EVERYWHERE,
    customers: { pic: (s) => main(s).dish, label: 'Customers', who: () => 'People in sandals', why: 'Huge in July, tiny in January. **Save in summer**, or the red lines will hurt in winter.' },
    supplier: { pic: (s) => `van-${main(s).supplier}`, label: 'Ingredients', who: (s) => `${supplierOf(main(s)).name}, by ship`, why: 'It comes over on the morning boat, packed in ice. The more you sell, the **more you pay**.' },
    rent: { pic: () => 'sterling', label: 'Rent', who: () => `${CAST.sterling.name}, who owns the view`, why: "The whole seafront is his, and the **Grand Hotel** is where he counts it. He charges the same in a month when nobody comes." },
    wages: { pic: () => 'hire', label: 'Wages', who: () => 'Your crew, on their way home', why: 'What you pay your crew and managers. They live in the streets behind the hotel. They get paid **before you do**.' },
    bank: { pic: () => 'penelope', label: 'Loans', who: () => 'First Reluctant Bank, Seaside Branch', why: 'The same bank, with a shell on the counter. Your loans came along for the trip. They stop when they are **paid off**.' },
    living: { pic: (s) => s.outfit, label: 'You', who: () => 'Your room above the ice cream parlor', why: 'A bed, a fan and one very loud freezer. Your insurance is in here too.' },
  },
};
