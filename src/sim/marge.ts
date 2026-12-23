import type { Report } from './types';
import { SITES } from '../content/sites';

/** Your accountant's one remark on the month. First matching rule wins. */
export function margeSays(r: Report): string {
  const cash = r.closing - r.opening;
  const costs = -r.entries.filter((e) => e.group === 'costs').reduce((a, e) => a + e.cash, 0);
  const queue = r.shops.find((x) => x.result.turnedAway > x.result.sold * 0.25);
  const idle = r.shops.find((x) => x.result.capacity > x.result.wanted * 1.6 && x.result.wages > 0);
  const losing = r.shops.find((x) => x.result.profit < 0);
  if (r.closing < 0) return "We're out of cash, and somebody has already called the tow truck. Put your shoes on.";
  if (r.profit < 0 && r.made > 0) return "The shops did their job this month. It's everything else that cost you. Look under tax and one-time bills before you blame the hot dogs.";
  if (r.profit > 0 && cash < 0) return `You made a profit of $${r.profit.toLocaleString()} and have less money than before. Both are true. Profit is an opinion. Cash is a fact.`;
  if (r.profit < 0 && cash > 0) return "There's more cash in the bank and you still lost money this month. Look at where the cash came from before you celebrate.";
  if (queue) return `At ${SITES[queue.site].name}, ${queue.result.turnedAway.toLocaleString()} people wanted a hot dog and left. A queue that long is a message. Either serve faster, or charge more.`;
  if (losing) return `${SITES[losing.site].name} is losing money. Its rent and wages don't care how many you sell. Sell more, earn more on each, or carry less.`;
  if (idle) return `You're paying people at ${SITES[idle.site].name} to look at the street. Wages are the same whether they serve one person or a thousand.`;
  if (costs > 0 && r.closing < costs) return `If sales stopped tomorrow, you'd last ${Math.max(1, Math.round((r.closing / costs) * 30))} days. I sleep badly under 60.`;
  if (r.closing > costs * 5) return "You have a lot of cash sitting very still. It's safe there. It's also not doing anything.";
  if (r.profit > 0) return 'A profit, and cash to match. I checked it twice. I may frame it.';
  return "Not a good month. Not a fatal one either. Tap the numbers, they'll tell you why.";
}
