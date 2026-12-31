import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { details, setup, toConfirm } from '../support/harness.ts';
import { INTERVIEWERS, RECORDS } from '../support/mock-teable.ts';

let ctx: Awaited<ReturnType<typeof setup>>;
beforeEach(async () => {
  ctx = await setup();
});
afterEach(() => ctx.teable.stop());

const shuffle = async () => (await ctx.agent.post('/api/interviews/shuffle').send(details).expect(200)).body;
const confirm = (draft: Parameters<typeof toConfirm>[0]) => ctx.agent.post('/api/interviews').send(toConfirm(draft));
const saved = () => ctx.teable.rows(RECORDS);

describe('shuffle', () => {
  it('returns a valid squad and saves nothing, however often it is repeated', async () => {
    const ids = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const draft = await shuffle();
      expect(draft.captain.role).toBe('Captain');
      expect(draft.assistants.map((a: { role: string }) => a.role)).toEqual(['Assistant', 'Assistant']);
      expect(draft.assistants[0].id).not.toBe(draft.assistants[1].id);
      ids.add(draft.interviewId);
    }
    expect(ids.size).toBe(12);
    expect(saved()).toHaveLength(0);
  });

  it('validates the details and names each bad field', async () => {
    const res = await ctx.agent.post('/api/interviews/shuffle').send({ mode: 'Phone' }).expect(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['candidateName', 'jobRole', 'mode', 'scheduledAt']);
  });

  it('follows roster changes made in Teable and ignores inactive or unfinished rows', async () => {
    const active = ctx.teable.fieldId('is_active');
    for (const row of ctx.teable.raw(INTERVIEWERS)) delete row.fields[active];
    ctx.teable.addPerson('', 'Captain');
    const res = await ctx.agent.post('/api/interviews/shuffle').send(details).expect(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_ROSTER');

    ctx.teable.addPerson('New Captain', 'Captain');
    ctx.teable.addPerson('New One', 'Assistant');
    await ctx.agent.post('/api/interviews/shuffle').send(details).expect(409);
    ctx.teable.addPerson('New Two', 'Assistant');
    const draft = await shuffle();
    expect([draft.captain.name, ...draft.assistants.map((a: { name: string }) => a.name).sort()]).toEqual(['New Captain', 'New One', 'New Two']);
  });
});

describe('confirm', () => {
  it('writes the complete record with names, IDs and the exact UTC time', async () => {
    const draft = await shuffle();
    const res = await confirm(draft).expect(201);
    expect(res.body).toMatchObject({ interviewId: draft.interviewId, status: 'Scheduled', scheduledAt: details.scheduledAt });
    expect(saved()).toEqual([
      expect.objectContaining({
        record_type: 'Interview', name: 'Asha Rao', interview_id: draft.interviewId, interview_mode: 'Online', job_role: 'Designer',
        scheduled_at: '2026-05-04T05:00:00.000Z', captain_name: draft.captain.name, captain_id: draft.captain.id,
        assistant_1_name: draft.assistants[0].name, assistant_1_id: draft.assistants[0].id,
        assistant_2_name: draft.assistants[1].name, assistant_2_id: draft.assistants[1].id,
        status: 'Scheduled', created_at: expect.any(String),
      }),
    ]);
  });

  it('saves once when the same draft is confirmed many times, at once or later', async () => {
    const draft = await shuffle();
    const all = await Promise.all(Array.from({ length: 6 }, () => confirm(draft).expect(201)));
    await confirm(draft).expect(201);
    expect(new Set(all.map((r) => r.body.recordId)).size).toBe(1);
    expect(saved()).toHaveLength(1);
  });

  it('can be retried with the same squad after Teable fails', async () => {
    const draft = await shuffle();
    ctx.teable.faults.push({ method: 'POST', match: /\/record$/, times: 1, status: 500 });
    const failed = await confirm(draft).expect(502);
    expect(failed.body.error.code).toBe('TEABLE_UNAVAILABLE');
    expect(saved()).toHaveLength(0);
    const res = await confirm(draft).expect(201);
    expect(res.body.captain.id).toBe(draft.captain.id);
    expect(saved()).toHaveLength(1);
  });

  it('recognises a save whose response was lost instead of writing it twice', async () => {
    const draft = await shuffle();
    ctx.teable.faults.push({ method: 'POST', match: /\/record$/, times: 1, applyFirst: true, hang: true });
    await confirm(draft).expect(201);
    expect(saved()).toHaveLength(1);
  });

  it('returns the saved record on retry even if the roster changed in between', async () => {
    const draft = await shuffle();
    await confirm(draft).expect(201);
    ctx.teable.remove(INTERVIEWERS);
    await confirm(draft).expect(201);
    expect(saved()).toHaveLength(1);
  });

  it('refuses a squad the server did not draw, or details edited after the roll', async () => {
    const draft = await shuffle();
    const other = ctx.teable.rows(INTERVIEWERS).find((p) => p.interviewer_role === 'Captain' && p.id !== draft.captain.id)!;
    for (const forged of [
      { ...toConfirm(draft), captainId: other.id },
      { ...toConfirm(draft), details: { ...details, candidateName: 'Someone Else' } },
      { ...toConfirm(draft), signature: 'nope' },
    ]) {
      const res = await ctx.agent.post('/api/interviews').send(forged).expect(409);
      expect(res.body.error.code).toBe('DRAFT_STALE');
    }
    expect(saved()).toHaveLength(0);
  });

  it.each(['deactivated', 'moved to another role', 'deleted'])('refuses when a selected assistant was %s', async (change) => {
    const draft = await shuffle();
    const row = ctx.teable.raw(INTERVIEWERS).find((r) => r.id === draft.assistants[1].id)!;
    if (change === 'deactivated') delete row.fields[ctx.teable.fieldId('is_active')];
    else if (change === 'deleted') ctx.teable.remove(INTERVIEWERS, ctx.teable.raw(INTERVIEWERS).filter((r) => r !== row));
    else row.fields[ctx.teable.fieldId('interviewer_role')] = 'Captain';
    const res = await confirm(draft).expect(409);
    expect(res.body.error.code).toBe('ROSTER_CHANGED');
    expect(saved()).toHaveLength(0);
  });
});

describe('records', () => {
  it('reads every page, newest first', async () => {
    for (let i = 0; i < 250; i++) ctx.teable.add(RECORDS, { name: `Candidate ${i}`, interview_id: `id-${i}`, status: 'Scheduled' });
    const res = await ctx.agent.get('/api/interviews').expect(200);
    expect(res.body).toHaveLength(250);
    expect(res.body[0].candidateName).toBe('Candidate 249');
    expect(res.body[249].candidateName).toBe('Candidate 0');
  });

  it('keeps interviewers and interviews apart in the shared table, and ignores untyped rows', async () => {
    await confirm(await shuffle()).expect(201);
    ctx.teable.table.rows.push({ id: 'recBlank', fields: { [ctx.teable.fieldId('name')]: 'Typed by hand' } });
    expect((await ctx.agent.get('/api/interviewers').expect(200)).body).toHaveLength(7);
    expect((await ctx.agent.get('/api/interviews').expect(200)).body).toHaveLength(1);
    const person = ctx.teable.raw(INTERVIEWERS)[0]!;
    await ctx.agent.patch(`/api/interviews/${person.id}/status`).send({ status: 'Completed' }).expect(404);
    await ctx.agent.patch(`/api/interviewers/${ctx.teable.raw(RECORDS)[0]!.id}`).send({ isActive: false }).expect(404);
  });

  it('closes a scheduled interview once and keeps the record', async () => {
    const { body } = await confirm(await shuffle()).expect(201);
    const patch = (status: string) => ctx.agent.patch(`/api/interviews/${body.recordId}/status`).send({ status });
    await patch('Scheduled').expect(400);
    expect((await patch('Completed').expect(200)).body.status).toBe('Completed');
    await patch('Completed').expect(200);
    expect((await patch('Cancelled').expect(409)).body.error.code).toBe('STATUS_LOCKED');
    expect(saved()).toHaveLength(1);
    await ctx.agent.patch('/api/interviews/..%2F..%2Fspace/status').send({ status: 'Completed' }).expect(404);
  });
});
