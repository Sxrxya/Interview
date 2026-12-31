import { expect, it } from 'vitest';
import { slug } from '../../client/src/services/slug.ts';

it('matches miniature files to people however the name is written', () => {
  for (const name of ['Mohana priya', ' mohana  PRIYA ', 'Mohana_Priya', 'mohana-priya']) expect(slug(name)).toBe('mohana-priya');
  expect(slug('Ajith K.')).toBe('ajith-k');
  expect(slug('மோகனா')).toBe('மோகனா');
  expect(slug('  ')).toBe('');
});
