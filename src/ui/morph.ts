import { settings } from '../settings';

/** How a piece of the screen goes away, set with `data-leave`. */
const LEAVE: Record<string, Keyframe[]> = {
  drop: [{ transform: 'none' }, { transform: 'translateY(105%)' }],
  fade: [{ opacity: 1 }, { opacity: 0 }],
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
    if (!a) { live.append(b); return; }
    if (!same(a, b)) { a.before(b); retire(a); return; }
    if (a instanceof Element && b instanceof Element) { attributes(a, b); patch(a, b); return; }
    if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
  });
  old.slice(wanted.length).forEach(retire);
}

function attributes(a: Element, b: Element): void {
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && name !== 'open') a.removeAttribute(name); // `open` belongs to the player
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
}

function retire(n: ChildNode): void {
  if (!(n instanceof HTMLElement) || n.dataset['leave'] === undefined) { n.remove(); return; }
  const way = LEAVE[n.dataset['leave']];
  if (!way) throw new Error(`No way to leave called "${n.dataset['leave']}"`);
  n.dataset['leaving'] = '';
  void n.animate(way, { duration: settings.calm ? 1 : 230, easing: 'cubic-bezier(.5,0,.9,.4)', fill: 'forwards' }).finished.then(() => n.remove());
}
