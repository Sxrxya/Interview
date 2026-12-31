import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { details, setup } from '../support/harness.ts';
import { INTERVIEWERS, TOKEN } from '../support/mock-teable.ts';

let ctx: Awaited<ReturnType<typeof setup>>;
afterEach(async () => {
  vi.restoreAllMocks();
  await ctx.teable.stop();
});

describe('access', () => {
  it('needs no sign-in, but blocks writes and reads from other websites', async () => {
    ctx = await setup({ env: { CLIENT_ORIGIN: 'http://localhost:5173' } });
    await ctx.agent.get('/api/health').expect(200, { status: 'ok', teableConfigured: true });
    await ctx.agent.get('/api/config').expect(200, { timezone: 'Asia/Kolkata' });
    await ctx.agent.get('/api/interviewers').expect(200);
    await request(ctx.app).post('/api/interviews/shuffle').send(details).expect(403);
    const allowed = (origin: string) => request(ctx.app).get('/api/interviews').set('Origin', origin).then((r) => r.headers['access-control-allow-origin']);
    expect(await allowed('http://localhost:5173')).toBe('http://localhost:5173');
    expect(await allowed('https://evil.example')).toBeUndefined();
  });
});

describe('Teable failures', () => {
  it('waits out a rate limit, then succeeds', async () => {
    ctx = await setup();
    ctx.teable.faults.push({ method: 'GET', match: /\/record$/, times: 1, status: 429, retryAfter: 1 });
    await ctx.agent.get('/api/interviewers').expect(200);
  });

  it.each([
    [{ status: 429, retryAfter: 60 }, 503, 'TEABLE_RATE_LIMITED'],
    [{ status: 403 }, 502, 'TEABLE_AUTH'],
    [{ status: 500 }, 502, 'TEABLE_UNAVAILABLE'],
    [{ hang: true }, 504, 'TEABLE_TIMEOUT'],
  ])('turns %j into a clear error without leaking the token', async (fault, status, code) => {
    const logs = vi.spyOn(console, 'warn').mockImplementation(() => {});
    ctx = await setup();
    ctx.teable.faults.push({ method: 'GET', match: /\/record$/, times: 9, ...fault });
    const res = await ctx.agent.get('/api/interviewers').expect(status);
    expect(res.body.error.code).toBe(code);
    const visible = JSON.stringify([res.body, res.headers, logs.mock.calls]);
    expect(visible).not.toContain(TOKEN);
  });

  it('names missing settings, and missing or mistyped columns', async () => {
    ctx = await setup({ env: { TEABLE_ACCESS_TOKEN: '' } });
    expect((await ctx.agent.get('/api/interviewers').expect(503)).body.error).toMatchObject({ code: 'TEABLE_NOT_CONFIGURED', message: expect.stringContaining('TEABLE_ACCESS_TOKEN') });
    await ctx.teable.stop();

    ctx = await setup();
    const fields = ctx.teable.table.fields;
    fields.find((f) => f.name === 'interviewer_role')!.options = { choices: [{ name: 'Captain' }] };
    fields.find((f) => f.name === 'is_active')!.type = 'singleLineText';
    const { message } = (await ctx.agent.get('/api/interviewers').expect(503)).body.error;
    expect(message).toContain('interviewer_role needs the option Assistant');
    expect(message).toContain('is_active must be of type checkbox');
  });

  it('honours pinned field IDs after a rename, and leaves a "Created time" column to Teable', async () => {
    ctx = await setup({ env: { TEABLE_FIELD_IDS: '{"name":"fldname"}' } });
    const fields = ctx.teable.table.fields;
    fields.find((f) => f.name === 'name')!.name = 'Renamed';
    fields.find((f) => f.name === 'created_at')!.type = 'createdTime';
    await ctx.agent.post('/api/interviewers').send({ name: 'Nila', role: 'Captain' }).expect(201);
    expect(ctx.teable.rows(INTERVIEWERS).at(-1)).toMatchObject({ Renamed: 'Nila', created_at: undefined });
  });
});
