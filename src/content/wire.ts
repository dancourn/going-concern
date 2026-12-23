import type { State } from '../sim/types';
import { SITES } from './sites';
import { allShops } from '../sim/books';

/** What the ticker needs to know about the thing that just happened: a name or a place. */
type Line = (about: string, s: State) => string;
const place = (about: string): string => SITES[about as keyof typeof SITES].name.toUpperCase();
const staff = (s: State): number => s.shops.reduce((a, x) => a + x.staff, 0);
const profit = (s: State): number => s.history.at(-1)?.profit ?? 0;
const share = (s: State): string => `${Math.round(s.partners.at(-1)!.share * 100)}%`;
const cash = (n: number): string => `$${Math.abs(n).toLocaleString('en-US')}`;

/** The ticker's reaction to each thing you do. One is picked at random. */
export const WIRE: Record<string, Line[]> = {
  // Layoffs
  'let-someone-go': [
    (a, s) => (profit(s) > 0 ? `${place(a)} CUTS JOB AFTER ${cash(profit(s))} PROFIT, BLAMES "HEADWINDS"` : `${place(a)} CUTS JOB. HEADWINDS SAY THEY WEREN'T CONSULTED`),
    (_, s) => (staff(s) === 0 ? 'ENTIRE WORKFORCE LET GO. CEO NAMES SELF EMPLOYEE OF THE MONTH' : `CREW "RIGHT-SIZED" TO ${staff(s)}. REMAINING STAFF CALLED "LUCKY" BY THE PERSON WHO DECIDED`),
    () => 'COMPANY "A FAMILY," CONFIRMS LETTER ASKING FAMILY MEMBER TO RETURN APRON',
    () => 'WORKER FREED TO "PURSUE OTHER OPPORTUNITIES," SUCH AS LUNCH',
  ],
  'manager-out': [
    (a) => `${a} LEAVES TO SPEND MORE TIME WITH FAMILY, WHO WERE NOT TOLD`,
    (a) => `${a} OUT. GRILL REPORTS NO CHANGE IN LEADERSHIP`,
  ],
  'closed-shop': [
    (a) => `${place(a)} SHUTS. MANAGEMENT CALLS IT "STRATEGIC," PIGEONS CALL IT A TRAGEDY`,
    (a) => `"WE'RE NOT RETREATING, WE'RE EXPANDING BACKWARDS," SAYS HOT DOG BOSS AS ${place(a)} CLOSES`,
  ],
  // What you sell, what you build, what you own
  'new-dish': [
    (a) => `${a} NOW ON SALE. HOT DOG "PROCESSING THE NEWS"`,
    (a) => `CITY MOGUL PIVOTS TO ${a}, CALLS IT "THE PLAN ALL ALONG"`,
    (a) => `${a}: FIRST CUSTOMER "CAUTIOUSLY CHEWING"`,
  ],
  craze: [
    (a) => `EVERYBODY WANTS ${a}. NOBODY CAN SAY WHY. QUEUES FORM ANYWAY`,
    (a) => `${a} DECLARED "THE NEW ${a}" BY CONFUSED TREND REPORT`,
    (a) => `DOCTORS PUZZLED AS WHOLE CITY WAKES UP CRAVING ${a}`,
  ],
  built: [
    (a) => `SHEEP GIVEN NOTICE: ${a} RISES ON EDGE OF TOWN`,
    (a) => `${a} OPENS. RIBBON CUT ON THIRD ATTEMPT`,
    (a) => `"IT WAS JUST GRASS," SAYS HOT DOG BOSS OF NEW ${a}. SHEEP DISAGREE`,
  ],
  rush: [() => 'BOSS SEEN WORKING. STAFF ASK IF EVERYTHING IS OKAY', () => 'CEO PUTS ON APRON, SHARES RISE, MUSTARD EVERYWHERE'],
  'sold-high': [(a) => `INVESTOR SELLS ${a} AT TOP, WILL MENTION IT AT EVERY PARTY`, (a) => `${a} SHARES SOLD FOR PROFIT. "SKILL," CLAIMS LUCKY PERSON`],
  'sold-low': [(a) => `${a} SHARES SOLD AT LOSS. SELLER "WAS NEVER THAT INTO IT"`, (a) => `LONG-TERM ${a} INVESTOR NO LONGER LONG-TERM`],
  stake: [() => 'MYSTERY BUYER PICKS UP MORE WORTHINGTON STOCK. MYSTERY BUYER SMELLS OF ONIONS', () => 'STERLING WORTHINGTON "NOT WORRIED," SAYS SECOND STATEMENT THIS WEEK', () => 'WORTHINGTON SHARES CHANGE HANDS. HANDS SLIGHTLY GREASY'],
  'took-over': [() => 'IT\'S OFFICIAL: HOT DOG CART BUYS WORTHINGTON HOLDINGS'],
  award: [() => 'SMALL BUSINESS OF THE YEAR AWARDED TO BUSINESS THAT IS NO LONGER SMALL'],
  // The other city
  sailed: [
    (a) => `HOT DOG BOSS SEEN BOARDING SHIP TO ${a} WITH ONE SUITCASE AND ONE SPATULA`,
    (a) => `CART OWNER SAILS FOR ${a}. DEPUTY ALREADY SITTING IN THE CHAIR`,
    (a) => `${a} "NOT READY," SAYS ${a}`,
  ],
  'shut-for-winter': [
    (a) => `${place(a)} CLOSES FOR THE SEASON. GULLS DEMAND TO SPEAK TO SOMEONE`,
    (a) => `SHUTTERS DOWN AT ${place(a)}. OWNER CALLS IT "SLEEPING, NOT DYING"`,
    () => 'HALF THE RENT, NONE OF THE CUSTOMERS: LOCAL CLOSURE "MAKES HORRIBLE SENSE"',
  ],
  'read-it-all': [
    () => 'TENANT READS ENTIRE LEASE. LANDLORD "NEEDS A MOMENT"',
    () => 'WORTHINGTON SEEN FINISHING LUNCH ALONE. FIVE CLAUSES FOUND UNDER THE TABLE',
  ],
  'like-morty': [
    () => 'PIER LEASE SIGNED IN RECORD TIME. "JUST LIKE HIS UNCLE," SAYS DELIGHTED LANDLORD',
    () => 'WORTHINGTON HOLDINGS UPGRADES OWN SMILE TO "BUY"',
  ],
  'sterling-left': [
    () => 'TALKS OVER OLD PIER COLLAPSE. SO DID A SMALL PART OF THE PIER',
    () => 'LANDLORD LEAVES LUNCH EARLY. SHRIMP COUNT UNCONFIRMED',
  ],
  'pier-fund': [
    () => 'ONE BULB LIT ON OLD PIER. TOWN CALLS IT "THE SHOW OF THE YEAR"',
  ],
  // Mergers and money
  'opened-shop': [
    (a) => `HOT DOG EMPIRE REACHES ${place(a)}. ANALYSTS UPGRADE LUNCH TO "BUY"`,
    (a, s) => `${allShops(s).length} LOCATIONS IS "BASICALLY A CHAIN," SAYS MAN WHO SELLS CHAINS. ${place(a)} OPEN TODAY`,
  ],
  'own-sal': [
    () => 'CART SWALLOWS SAUSAGE MAKER. SAUSAGE MAKER SAYS IT KNOWS HOW THAT FEELS',
    () => 'MORETTI SAUSAGE DEAL CLOSES. "SYNERGY" MENTIONED 40 TIMES, PIGS NOT ONCE',
  ],
  'partner-in': [
    (a, s) => `${a} BUYS ${share(s)} OF HOT DOG CART. NOBODY SURE WHICH ${share(s)}`,
    (a) => `${a} JOINS THE BOARD. BOARD FORMERLY USED FOR CHOPPING ONIONS`,
  ],
  'bought-back': [
    (a) => `FOUNDER BUYS OUT ${a}. BOTH SIDES CLAIM VICTORY, ONE SIDE HAS THE MONEY`,
    () => 'HOT DOG BOSS PAYS EXTRA TO OWN WHAT THEY USED TO OWN',
  ],
  'took-loan': [
    () => 'FIRST RELUCTANT BANK LENDS AGAIN. RELUCTANCE "MOSTLY CEREMONIAL"',
    () => 'CART BORROWS TO GROW. BANK BORROWS UMBRELLA BACK AT FIRST SIGN OF RAIN',
  ],
  // Manipulation, and getting caught
  'inflated-numbers': [
    () => 'HOT DOG BOSS GETS CREATIVE WITH PROFIT ON LIVE TV. AUDIENCE DOES THE MATH',
    () => '"THOSE WERE VIBES, NOT FIGURES," SAYS CART OWNER AFTER DEEP END FACT-CHECK',
    () => 'ACCOUNTANT SEEN LEAVING STUDIO WITH A COAT OVER HER HEAD',
  ],
  cartel: [
    () => 'HOT DOGS HIT $8 AT FRÄNK IN "COMPLETE COINCIDENCE," SAYS NAPKIN',
    () => 'RIVALS WHO "NEVER SPEAK" SET MATCHING PRICES, WEAR MATCHING GRINS',
  ],
  'exposed-chip': [() => 'NAPKINGATE: WORTHINGTON DENIES NAPKIN. NAPKIN STANDS BY ITS STORY'],
  sued: [
    () => 'PRICE-FIXING CASE CLOSES. PRICES STILL BROKEN',
    () => 'COURT HEARS NAPKIN EVIDENCE. JURY ASKS FOR FRIES',
  ],
  coin: [
    () => 'HOTDOGCOIN SURGES AFTER LOCAL CART BUYS IN. BOTH BUYERS THRILLED',
    () => 'WHALE ALERT: MYSTERY INVESTOR PUTS $1,000 INTO HOTDOGCOIN. IT IS THE HOT DOG PERSON',
  ],
  jackpot: [() => 'SPECULATOR CASHES OUT, CALLS IT SKILL. SKILL DECLINES TO COMMENT'],
  wipeout: [
    () => 'SPECULATOR LOSES EVERYTHING AT 3:14 A.M. EXPERTS CALL FLOOR "FIRM"',
    () => 'INVESTORS HOLD THE LINE. THE LINE IS NOW ON THE GROUND',
  ],
  bribed: [() => 'CART PASSES INSPECTION IN RECORD FOUR SECONDS. INSPECTOR SEEN IN NEW HAT'],
  'tax-fine': [
    (a) => `TAX OFFICE QUESTIONS "${a.toUpperCase()}." CART OWNER QUESTIONS TAX OFFICE. TAX OFFICE WINS`,
    () => 'WALTER QUILL RAISES EYEBROW. MARKETS FALL 3%',
  ],
  // The weather that isn't weather
  boom: [
    () => 'MARKETS SOAR ON NEWS THAT MARKETS ARE SOARING',
    () => 'TECH FIRM WORTH $9 BILLION STILL DECIDING WHAT IT DOES',
    () => 'ECONOMIST ADMITS EVERYTHING IS FINE, SEEKS THERAPY',
  ],
  crash: [
    () => 'MARKETS FALL. TRADERS SEEN HUGGING PHONES, THEN THROWING THEM',
    () => 'EXPERTS WHO MISSED CRASH NOW CERTAIN ABOUT RECOVERY',
    () => '"BUY THE DIP," URGES MAN SELLING THE DIP',
  ],
  // Trouble
  'repo-saved': [() => 'TOW TRUCK STOPPED JUST SHORT OF CART. DRIVER "HONESTLY PRETTY MOVED"'],
  restructured: [
    () => 'CART RESTRUCTURED. IT IS THE SAME CART WITH A SADDER FONT',
    () => 'LENDERS TAKE A HAIRCUT. BARBER ALSO OWED MONEY',
  ],
  'poker-win': [(a) => `${a} LOSES AT CARDS, ANNOUNCES "PIVOT TO GRATITUDE"`],
  'mocked-chip': [() => 'VIDEO OF LAUGHING CART OWNER PASSES 1M VIEWS. 400,000 ARE CHIP'],
};
