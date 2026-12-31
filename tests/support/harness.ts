import request from 'supertest';
import { createApp } from '../../server/app.ts';
import { readConfig } from '../../server/config.ts';
import type { RandomIndex } from '../../server/utils/randomizer.ts';
import { MockTeable } from './mock-teable.ts';

export async function setup(options: { env?: Record<string, string>; random?: RandomIndex; roster?: boolean } = {}) {
  const teable = await new MockTeable().start();
  if (options.roster !== false) teable.addDefaultRoster();
  const config = readConfig({ ...teable.env(), TEABLE_TIMEOUT_MS: '400', ...options.env });
  const app = createApp(config, { random: options.random, clientDir: 'does-not-exist' });
  const agent = request.agent(app).set('X-Requested-With', 'voltare');
  return { teable, app, agent };
}

export const details = { candidateName: 'Asha Rao', mode: 'Online', jobRole: 'Designer', scheduledAt: '2026-05-04T05:00:00.000Z' };

type Draft = { interviewId: string; details: typeof details; captain: { id: string }; assistants: [{ id: string }, { id: string }]; issuedAt: number; signature: string };
export const toConfirm = (d: Draft) => ({
  interviewId: d.interviewId, details: d.details, captainId: d.captain.id,
  assistantIds: d.assistants.map((a) => a.id), issuedAt: d.issuedAt, signature: d.signature,
});
