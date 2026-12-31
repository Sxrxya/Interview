import { describe, expect, it } from 'vitest';
import { drawSquad, InsufficientRosterError } from '../../server/utils/randomizer.ts';

const people = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => ({ id: `${prefix}${i}` }));

describe('drawSquad', () => {
  it('always returns one captain and two different assistants from the right pools', () => {
    for (let i = 0; i < 5000; i++) {
      const { captain, assistants } = drawSquad(people('c', 3), people('a', 4));
      expect(captain.id).toMatch(/^c/);
      expect(assistants).toHaveLength(2);
      expect(assistants.every((a) => a.id.startsWith('a'))).toBe(true);
      expect(assistants[0].id).not.toBe(assistants[1].id);
    }
  });

  it('gives every squad the same probability (chi-squared over 180,000 draws)', () => {
    const draws = 180_000;
    const counts = new Map<string, number>();
    for (let i = 0; i < draws; i++) {
      const { captain, assistants } = drawSquad(people('c', 3), people('a', 4));
      const key = [captain.id, ...assistants.map((a) => a.id)].join('>');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    // 3 captains x 4 x 3 ordered assistant pairs. Uniform ordered pairs imply uniform squads.
    expect(counts.size).toBe(36);
    const expected = draws / 36;
    const chiSquared = [...counts.values()].reduce((sum, n) => sum + (n - expected) ** 2 / expected, 0);
    expect(chiSquared).toBeLessThan(80.1); // p = 0.00002 at 35 degrees of freedom, so a fair draw practically never fails.
  });

  it('draws independently, so the same squad can come up twice in a row', () => {
    let repeats = 0;
    let previous = '';
    for (let i = 0; i < 20_000; i++) {
      const { captain, assistants } = drawSquad(people('c', 3), people('a', 4));
      const key = [captain.id, ...assistants.map((a) => a.id).sort()].join();
      if (key === previous) repeats++;
      previous = key;
    }
    expect(repeats / 20_000).toBeGreaterThan(0.045); // 1 in 18 = 0.0556
    expect(repeats / 20_000).toBeLessThan(0.066);
  });

  it.each([[0, 2], [1, 1], [1, 0], [0, 0]])('refuses %i captains and %i assistants', (c, a) => {
    expect(() => drawSquad(people('c', c), people('a', a))).toThrow(InsufficientRosterError);
  });

  it('does not count a duplicated assistant as two people', () => {
    expect(() => drawSquad(people('c', 1), [{ id: 'a0' }, { id: 'a0' }])).toThrow(InsufficientRosterError);
  });

  it('works with the smallest valid roster and leaves the pools untouched', () => {
    const assistants = people('a', 2);
    const squad = drawSquad(people('c', 1), assistants);
    expect(squad.assistants.map((a) => a.id).sort()).toEqual(['a0', 'a1']);
    expect(assistants).toHaveLength(2);
  });
});
