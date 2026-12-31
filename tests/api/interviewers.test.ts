import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { seedRoster } from '../../scripts/seed.ts';
import { readConfig } from '../../server/config.ts';
import { TeableService } from '../../server/services/teable.service.ts';
import { setup } from '../support/harness.ts';
import { INTERVIEWERS } from '../support/mock-teable.ts';

let ctx: Awaited<ReturnType<typeof setup>>;
beforeEach(async () => {
  ctx = await setup();
});
afterEach(() => ctx.teable.stop());

const list = async () => (await ctx.agent.get('/api/interviewers').expect(200)).body as { id: string; name: string; isActive: boolean }[];
const idOf = async (name: string) => (await list()).find((p) => p.name === name)!.id;

describe('interviewers', () => {
  it('adds, edits and soft-deactivates, all in Teable', async () => {
    const { body } = await ctx.agent.post('/api/interviewers').send({ name: ' Nila  K ', designation: 'HR', role: 'Assistant' }).expect(201);
    expect(body).toMatchObject({ name: 'Nila K', designation: 'HR', role: 'Assistant', isActive: true, isFixed: false });
    await ctx.agent.patch(`/api/interviewers/${body.id}`).send({ role: 'Captain', designation: '' }).expect(200);
    const res = await ctx.agent.patch(`/api/interviewers/${body.id}`).send({ isActive: false }).expect(200);
    expect(res.body).toMatchObject({ role: 'Captain', designation: '', isActive: false });
    expect(await list()).toHaveLength(8);
  });

  it('rejects duplicate names, ignoring case and spacing, even in simultaneous requests', async () => {
    const res = await ctx.agent.post('/api/interviewers').send({ name: 'mohana   PRIYA', role: 'Assistant' }).expect(409);
    expect(res.body.error).toMatchObject({ code: 'DUPLICATE_NAME', fields: { name: expect.any(String) } });
    await ctx.agent.patch(`/api/interviewers/${await idOf('Rakshitha')}`).send({ name: 'ajith' }).expect(409);
    const both = await Promise.all([1, 2].map(() => ctx.agent.post('/api/interviewers').send({ name: 'Twin', role: 'Assistant' })));
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('protects fixed captains but lets their designation change', async () => {
    const id = await idOf('Priyanshu');
    for (const patch of [{ isActive: false }, { role: 'Assistant' }, { name: 'Other' }]) {
      const res = await ctx.agent.patch(`/api/interviewers/${id}`).send(patch).expect(403);
      expect(res.body.error.code).toBe('FIXED_MEMBER');
    }
    await ctx.agent.patch(`/api/interviewers/${id}`).send({ designation: 'Founder' }).expect(200);
  });

  it('cannot be asked to change is_fixed', async () => {
    const res = await ctx.agent.post('/api/interviewers').send({ name: 'Sneaky', role: 'Captain', isFixed: true }).expect(201);
    expect(res.body.isFixed).toBe(false);
  });

});

describe('seed script', () => {
  it('fills an empty table, then adds nothing on a second run', async () => {
    ctx.teable.remove(INTERVIEWERS);
    ctx.teable.addPerson('  thahura', 'Captain', { designation: 'Kept' });
    const teable = new TeableService(readConfig(ctx.teable.env()).teable);
    expect((await seedRoster(teable, { dryRun: true })).added).toHaveLength(6);
    expect(ctx.teable.rows(INTERVIEWERS)).toHaveLength(1);
    expect((await seedRoster(teable)).added).toHaveLength(6);
    expect((await seedRoster(teable)).added).toEqual([]);
    const rows = ctx.teable.rows(INTERVIEWERS);
    expect(rows).toHaveLength(7);
    expect(rows.filter((r) => r.is_fixed)).toHaveLength(2); // The existing Thahura row was left alone.
    expect(rows[0]).toMatchObject({ designation: 'Kept' });
  });
});
