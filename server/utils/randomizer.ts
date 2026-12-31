import { randomInt } from 'node:crypto';

/** Returns a uniformly distributed integer in [0, max). Injectable so tests can script it. */
export type RandomIndex = (max: number) => number;

const secureIndex: RandomIndex = (max) => randomInt(max);

export class InsufficientRosterError extends Error {}

/**
 * Draws one captain and two distinct assistants. Every eligible squad is equally likely.
 *
 * The draw depends only on the two pools passed in: there is deliberately no history,
 * weighting, candidate or date input, so repeats across interviews are allowed.
 */
export function drawSquad<T extends { id: string }>(
  captains: readonly T[],
  assistants: readonly T[],
  random: RandomIndex = secureIndex,
): { captain: T; assistants: [T, T] } {
  const captainPool = uniqueById(captains);
  const assistantPool = uniqueById(assistants);
  if (captainPool.length < 1 || assistantPool.length < 2) {
    throw new InsufficientRosterError('At least one active captain and two active assistants are required.');
  }
  const captain = captainPool[random(captainPool.length)]!;
  // Sampling without replacement: remove the first pick, then draw uniformly from the rest.
  const [first] = assistantPool.splice(random(assistantPool.length), 1);
  const second = assistantPool[random(assistantPool.length)]!;
  return { captain, assistants: [first!, second] };
}

function uniqueById<T extends { id: string }>(pool: readonly T[]): T[] {
  return [...new Map(pool.map((p) => [p.id, p])).values()];
}
