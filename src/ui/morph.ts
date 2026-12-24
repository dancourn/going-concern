import { settings } from '../settings';

/** How a piece of the screen goes away, set with `data-leave`. No starting point is given, so each leaves from wherever it is, even halfway through arriving. How things arrive is in entrances.css. */
const LEAVE: Record<string, Keyframe[]> = {
  /** A small hop first, the way you push off before a jump. */
  drop: [{ transform: 'translateY(-1.6%)', offset: 0.26 }, { transform: 'translateY(105%)' }],
  /** Thrown out by a finger that is already on its way down. */
  flung: [{ transform: 'translateY(105%)' }],
  fade: [{ opacity: 0 }],
  /** One note makes room for the next. */
  aside: [{ transform: 'translateX(-26px)', opacity: 0, offset: 0.6 }, { transform: 'translateX(-26px)', opacity: 0 }],
  tuck: [{ transform: 'translateY(24px) scale(.9)', opacity: 0 }],
  /** An answered visitor's card is dealt with, and off it goes. */
  flick: [{ transform: 'translate(-118%, 6%) rotate(-14deg)' }],
  /** The paper is read. Over the shoulder it goes. */
  toss: [{ transform: 'translate(-30%, -16%) rotate(-24deg) scale(.7)', offset: 0.45 }, { transform: 'translate(-120%, 40%) rotate(-80deg) scale(.4)' }],
  /** A tug, and the receipt comes off the till. */
  tear: [{ transform: 'translateY(-8px) rotate(1.2deg)', offset: 0.3 }, { transform: 'translateY(110%) rotate(-7deg)' }],
  cut: [{ transform: 'translateX(115%) skewX(-16deg)' }],
  /** A booklet closes, and the credits roll on up. */
  shut: [{ transform: 'perspective(900px) rotateX(-84deg)', opacity: 1, offset: 0.8 }, { transform: 'perspective(900px) rotateX(-90deg)', opacity: 0 }],
  scroll: [{ transform: 'translateY(-130%)' }],
  unlatch: [{ transform: 'translateY(110%)' }],
  /** A tip is filed in the notebook, down in the office. */
  file: [{ transform: 'translateY(84px) scale(.2)', opacity: 0 }],
  /** The ticket window rolls up its board. */
  curl: [{ transform: 'perspective(900px) translateY(-6%) rotateX(24deg)', offset: 0.35 }, { transform: 'perspective(900px) translateY(110%) rotateX(0deg)' }],
  /** The fence drives off in both directions (travel.css), and takes the notice with it. */
  part: [{ opacity: 1, offset: 0.9 }, { opacity: 0 }],
  up: [{ transform: 'translateY(-140%)' }],
  /** Off they go, down the street. */
  off: [{ transform: 'translate(130%, 10%) rotate(7deg)', opacity: 0 }],
  /** The bird leaves the way it came. */
  flap: [{ transform: 'translate(-60%, -46%) rotate(-16deg) scale(.9)', offset: 0.35 }, { transform: 'translate(-240%, -260%) rotate(-28deg) scale(.6)' }],
  /** The light closes in on the goal at the top, or on the shelf in the office. */
  iris: [{ clipPath: 'circle(90% at 50% 40%)' }, { clipPath: 'circle(0% at 50% 14%)' }],
  shelve: [{ clipPath: 'circle(90% at 50% 40%)' }, { clipPath: 'circle(0% at 50% 94%)' }],
};

/**
 * Makes `host` match `html` by changing only what differs. What stays on screen is never rebuilt,
 * so it can't flicker, lose its scroll position or replay its entrance.
 */
export function morph(host: Element, html: string): void {
  const next = document.createElement('template');
  next.innerHTML = html;
  patch(host, next.content);
}

const key = (n: Node): string => (n instanceof HTMLElement ? (n.dataset['key'] ?? '') : '');
const same = (a: Node, b: Node): boolean => a.nodeName === b.nodeName && key(a) === key(b);

function patch(live: Element, next: Node): void {
  const old = [...live.childNodes].filter((n) => !(n instanceof HTMLElement && n.dataset['leaving'] !== undefined));
  const wanted = [...next.childNodes];
  wanted.forEach((b, i) => {
    const a = old[i];
    if (!a) { live.append(b); arrive(b); return; }
    if (!same(a, b)) { a.before(b); arrive(b); void retire(a); return; }
    if (a instanceof Element && b instanceof Element) { attributes(a, b); patch(a, b); return; }
    if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
  });
  old.slice(wanted.length).forEach((n) => void retire(n));
}

function attributes(a: Element, b: Element): void {
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && name !== 'open') a.removeAttribute(name); // `open` belongs to the player
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
}

/** With less motion, everything simply fades in. */
export function arrive(n: Node): void { if (settings.calm && n instanceof HTMLElement) n.animate([{ opacity: 0, offset: 0 }], 120); }

export async function retire(n: ChildNode): Promise<void> {
  if (!(n instanceof HTMLElement) || n.dataset['leave'] === undefined) { n.remove(); return; }
  const way = LEAVE[n.dataset['leave']];
  if (!way) throw new Error(`No way to leave called "${n.dataset['leave']}"`);
  n.dataset['leaving'] = '';
  await n.animate(settings.calm ? LEAVE['fade']! : way, { duration: settings.calm ? 100 : 300, easing: 'cubic-bezier(.45,0,.75,.3)', fill: 'forwards' }).finished;
  n.remove();
}
