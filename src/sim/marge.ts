import type { Report } from './types';
import { SITES } from '../content/sites';

/** Your accountant's one remark on the month. First matching rule wins. */
export function margeSays(r: Report): string {
  const cash = r.closing - r.opening;
  const costs = -r.entries.filter((e) => e.group === 'costs').reduce((a, e) => a + e.cash, 0);
  const queue = r.shops.find((x) => x.result.turnedAway > x.result.sold * 0.25);
  const idle = r.shops.find((x) => x.result.capacity > x.result.wanted * 1.6 && x.result.wages > 0);
  const losing = r.shops.find((x) => x.result.profit < 0);
  if (r.closing < 0) return "We're out of cash. Get back above zero fast, or we lose the shops.";
  if (r.profit < 0 && r.made > 0) return "Your shops made money this month. Tax and one-time bills cost more than they made.";
  if (r.profit > 0 && cash < 0) return `You made a profit of $${r.profit.toLocaleString()} but have less cash than before. That happens when you pay off a loan, stock up or buy something. Watch both numbers.`;
  if (r.profit < 0 && cash > 0) return "You have more cash, but the business lost money this month. A loan or a sale can hide a loss, so check the profit first.";
  if (queue) return `At ${SITES[queue.site].name}, ${queue.result.turnedAway.toLocaleString()} people gave up on the line and left. Add crew to serve them, or raise the price.`;
  if (losing) return `${SITES[losing.site].name} is losing money. Rent and wages cost the same however little it sells. Try a new price, or a smaller crew.`;
  if (idle) return `Your crew at ${SITES[idle.site].name} has too little to do, and you pay them anyway. Bring in more customers, or cut the crew.`;
  if (costs > 0 && r.closing < costs) return `If sales stopped tomorrow, your cash would last ${Math.max(1, Math.round((r.closing / costs) * 30))} days. Try to keep enough for 60.`;
  if (r.closing > costs * 5) return "You have a lot of cash doing nothing. Put some of it into a shop, so it can earn you more.";
  if (r.profit > 0) return "You made a profit, and your cash went up too. That's a good month. I may frame it.";
  return "Not a good month, but not a disaster. Tap any number on the receipt to see why.";
}
