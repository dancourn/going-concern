import { drawn } from './drawn';
const files = import.meta.glob<string>('./pictures/*.webp', { eager: true, import: 'default', query: '?inline' });
/** A portrait or prop, rendered by tools/studio or drawn in drawn.ts. */
export function pic(id: string, cls = ''): string {
  const url = drawn(id) ?? files[`./pictures/${id}.webp`];
  if (!url) throw new Error(`No picture "${id}"`);
  return `<img class="${cls}" src="${url}" alt="" draggable="false">`;
}
