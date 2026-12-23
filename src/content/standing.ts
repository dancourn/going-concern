import type { Mods, Trait } from '../sim/types';

/** Points it takes to be known for something, then famous, then a legend. */
export const RANKS = [4, 10, 18] as const;
export interface Standing { title: string; opens: string; closes: string; mods: Partial<Mods> }
/** Who you can't be at the same time. Being famous for one shuts the other one's door. */
export const OPPOSITE: Record<Trait, Trait> = { champion: 'shark', shark: 'champion', builder: 'gambler', gambler: 'builder' };

/** Every rank gives you something and costs you something. They add up. */
export const STANDING: Record<Trait, [Standing, Standing, Standing]> = {
  champion: [
    { title: 'A friend of the street', opens: 'Reputation settles **5 higher** everywhere', closes: 'People expect to pay **$0.10 less**', mods: { rep: 5, worth: -0.1 } },
    { title: "The People's Champion", opens: 'Crews work for **8% less**. They like it here', closes: 'The sharks stop calling, and so do their **deals**', mods: { wages: 0.92 } },
    { title: 'The name on the mural', opens: '**10% more people**, every month, everywhere', closes: 'Nobody will ever sell you **anything cheap** again. Food costs 3% more', mods: { passers: 1.1, cost: 1.03 } },
  ],
  shark: [
    { title: 'Somebody to watch', opens: 'Suppliers check their prices twice. Food costs **4% less**', closes: 'Crews want **3% more** to work for you', mods: { cost: 0.96, wages: 1.03 } },
    { title: 'The Shark', opens: 'Landlords blink first. Rent is **10% lower**', closes: 'The street stops asking you for **help**, or offering any', mods: { rent: 0.9 } },
    { title: 'The name they lower their voice for', opens: 'Food **6% cheaper** and rent **8% lower**, on top', closes: 'Reputation settles **8 lower**. They come for the food', mods: { cost: 0.94, rent: 0.92, rep: -8 } },
  ],
  builder: [
    { title: 'Always near a ladder', opens: 'Crews serve **4% more**. You fixed the hatch', closes: 'Managers have heard, and want **4% more**', mods: { speed: 1.04, pay: 1.04 } },
    { title: 'The Builder', opens: 'Your land earns **30% more**', closes: 'The gamblers find you **boring**, and leave you out of things', mods: { land: 1.3 } },
    { title: 'The one who built it', opens: 'Crews serve **8% more**, and the land earns **30% more** again', closes: 'You live better now. Your own bills are **40% higher**', mods: { speed: 1.08, land: 1.3, living: 1.4 } },
  ],
  gambler: [
    { title: 'Feeling lucky', opens: 'Advertising **lasts longer**. You are good company', closes: 'The bank adds **1% interest**, to be safe', mods: { fade: 0.85, rate: 0.01 } },
    { title: 'The Gambler', opens: 'Tips from the lunch rush are **50% bigger**, and **5% more people** come to watch you', closes: 'The careful people take their **plans** somewhere else', mods: { rush: 1.5, passers: 1.05 } },
    { title: 'The one they tell stories about', opens: '**10% more people**. Half of them want to shake your hand', closes: 'The bank lends you **a third less**', mods: { passers: 1.1, lend: 0.67 } },
  ],
};
