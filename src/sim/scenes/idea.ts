import { IDEA_IDS } from '../../content/ideas';
import type { IdeaId, IdeaScene, State } from '../types';
import { sample } from '../rng';

/** Three you haven't had. Once you have them all there is nothing left to think of. */
export function startIdea(s: State): IdeaScene {
  s.ideasDue -= 1;
  return { kind: 'idea', offers: sample(s, IDEA_IDS.filter((id) => !s.ideas.includes(id)), 3) };
}
export const ideasLeft = (s: State): boolean => IDEA_IDS.length - s.ideas.length >= 3;
export function take(s: State, id: IdeaId): void {
  const x = s.scene;
  if (x?.kind !== 'idea' || !x.offers.includes(id)) throw new Error(`"${id}" isn't on offer`);
  s.ideas.push(id);
}
