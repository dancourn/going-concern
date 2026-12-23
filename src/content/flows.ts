import type { FlowId } from '../sim/flows';
import type { State } from '../sim/types';
import { CAST } from './cast';
import { SUPPLIERS } from './sites';

interface Stop {
  /** Whose picture is on the label. */
  pic: (s: State) => string;
  label: string;
  /** Who it is, and why the money goes there. */
  who: (s: State) => string;
  why: string;
}
const mainSupplier = (s: State) => [...s.shops].sort((a, b) => (b.last?.ingredients ?? 0) - (a.last?.ingredients ?? 0))[0]!.supplier;

/** Everyone on the Money Vision map. Each one stands where that person really is in the city. */
export const FLOWS: Record<FlowId, Stop> = {
  customers: { pic: () => 'hotdog', label: 'Customers', who: () => 'People buying hot dogs', why: 'The only money coming **in**. Every red line on this map is paid out of this green one.' },
  supplier: { pic: mainSupplier, label: 'Ingredients', who: (s) => SUPPLIERS[mainSupplier(s)].name, why: 'The delivery truck comes in by road and leaves with this. Sell more hot dogs and you **pay more**.' },
  rent: { pic: () => 'lorraine', label: 'Rent', who: () => `${CAST.lorraine.name}, your landlord`, why: 'She owns the ground under your shops. That building is her office, **Pike Homes**. She gets the same if you sell one hot dog or a thousand.' },
  wages: { pic: () => 'hire', label: 'Wages', who: () => 'Your crew, on their way home', why: 'They live in the terraced houses past the park. Managers are in here too. They get paid **before you do**.' },
  bank: { pic: () => 'penelope', label: 'Loans', who: () => `${CAST.penelope.name}, First Reluctant Bank`, why: "Morty's old debt, and anything you've borrowed since. It stops when the loan is **paid off**." },
  living: { pic: (s) => s.outfit, label: 'You', who: () => 'Your room above the laundry', why: 'A bed, a bus pass and a lot of ramen. Even a mogul has to live somewhere.' },
  partners: { pic: (s) => s.partners[0]!.who, label: 'Partners', who: () => 'People who own a slice', why: 'They bought a share of the company, so they get a share of the profit **every month** you make one.' },
  kept: { pic: () => 'cash', label: 'You keep', who: () => "What's left", why: 'Customers, minus everybody else on this map. To make it bigger, find the **thickest red line**.' },
};
