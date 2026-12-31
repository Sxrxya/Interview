import { describe, expect, it } from 'vitest';
import { interviewDetailsSchema, interviewerPatchSchema, interviewerSchema } from '../../shared/contract.ts';
import { readConfig } from '../../server/config.ts';

const valid = { candidateName: '  Asha   Rao ', mode: 'Online', jobRole: 'Designer', scheduledAt: '2026-05-04T10:30:00+05:30' };

describe('validation', () => {
  it('normalises good interview details', () => {
    expect(interviewDetailsSchema.parse(valid)).toEqual({ candidateName: 'Asha Rao', mode: 'Online', jobRole: 'Designer', scheduledAt: '2026-05-04T05:00:00.000Z' });
  });
  it.each([
    ['candidateName', '   '], ['candidateName', 'x'.repeat(121)], ['mode', 'Phone'], ['mode', ''], ['jobRole', ''], ['scheduledAt', ''], ['scheduledAt', '2026-05-04T10:30'],
  ])('rejects %s = %j', (key, value) => {
    const result = interviewDetailsSchema.safeParse({ ...valid, [key]: value });
    expect(result.error?.issues.map((i) => i.path[0])).toContain(key);
  });
  it('validates interviewers', () => {
    expect(interviewerSchema.safeParse({ name: 'A', role: 'Boss' }).success).toBe(false);
    expect(interviewerSchema.parse({ name: 'A', role: 'Captain' }).designation).toBe('');
    expect(interviewerPatchSchema.safeParse({}).success).toBe(false);
  });
  it('reports missing Teable settings by name', () => {
    expect(readConfig({}).missingTeable).toEqual(['TEABLE_ACCESS_TOKEN', 'TEABLE_TABLE_ID']);
  });
});
