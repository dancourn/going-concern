export const money = (n: number): string => `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
const COMPACT = new Intl.NumberFormat('en-US', { notation: 'compact', maximumSignificantDigits: 3 });
/** Where a fortune still has to fit: $1.23M from a million up. The Money sheet and the lines of the receipt have every dollar. */
export const brief = (n: number): string => (Math.abs(n) < 1e6 ? money(n) : `${n < 0 ? '−' : ''}$${COMPACT.format(Math.abs(n))}`);
/** The same, for what came in or went out. */
export const briefSigned = (n: number): string => (n > 0 ? `+${brief(n)}` : brief(n));
export const signed = (n: number): string => (n > 0 ? `+${money(n)}` : money(n));
export const tone = (n: number): string => (n < 0 ? 'down' : 'up');
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Month 1 is March of year 1. */
export const fullMonth = (m: number): string => MONTHS[(m + 1) % 12]!;
export const monthName = (m: number): string => fullMonth(m).slice(0, 3);
export const yearOf = (m: number): number => Math.floor((m + 1) / 12) + 1;

const TERMS = ['variable cost', 'fixed cost', 'depreciation', 'vertical integration', 'factoring', 'sunk cost', 'net worth', 'profit', 'cash', 'interest', 'asset', 'margin', 'competition', 'insurance'];
const TERM = new RegExp(`\\b(${TERMS.join('|')})(s?)\\b(?![^<]*>)`, 'i');
/** *italic* for a voice leaning on a word, **bold** for what matters, and dollar figures always stand out. */
export const rich = (text: string): string => text
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>')
  .replace(/\$[\d,]+(?:\.\d+)?[MK]?/g, '<span class="amt">$&</span>');
/** For explanations: also bolds the first finance term, since that's the word to take away. */
export const explain = (text: string): string => rich(text.replace(TERM, '**$1$2**'));
