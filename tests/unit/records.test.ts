import { describe, expect, it } from 'vitest';
import { filterRecords, NO_FILTERS, recordsToCsv } from '../../client/src/services/records.ts';
import type { InterviewRecord } from '../../shared/contract.ts';

const record = (over: Partial<InterviewRecord>): InterviewRecord => ({
  recordId: 'rec1', interviewId: 'id-1', candidateName: 'Asha Rao', mode: 'Online', jobRole: 'Designer', scheduledAt: '2025-12-31T20:30:00.000Z',
  captain: { id: 'c', name: 'Ajith' }, assistants: [{ id: 'a', name: 'Rakshitha' }, { id: 'b', name: 'Mohana priya' }],
  status: 'Scheduled', createdAt: '2025-12-30T05:00:00.000Z', ...over,
});
const all = [record({}), record({ recordId: 'rec2', candidateName: 'Ben', mode: 'In-person', jobRole: 'Analyst', status: 'Completed', scheduledAt: null })];
const find = (f: Partial<typeof NO_FILTERS>) => filterRecords(all, { ...NO_FILTERS, ...f }, 'Asia/Kolkata').map((r) => r.recordId);

describe('records', () => {
  it('searches candidate, interviewer and role, ignoring case', () => {
    expect(find({ query: 'ASHA' })).toEqual(['rec1']);
    expect(find({ query: 'analyst' })).toEqual(['rec2']);
    expect(find({ query: 'mohana' })).toEqual(['rec1', 'rec2']);
    expect(find({ query: 'nobody' })).toEqual([]);
  });
  it('filters by mode, status and the IST calendar day', () => {
    expect(find({ mode: 'In-person' })).toEqual(['rec2']);
    expect(find({ status: 'Scheduled' })).toEqual(['rec1']);
    expect(find({ day: '2026-01-01' })).toEqual(['rec1']);
    expect(find({ day: '2025-12-31' })).toEqual([]);
  });
  it('escapes CSV and defuses spreadsheet formulas', () => {
    const csv = recordsToCsv([record({ candidateName: '=HYPERLINK("http://x")', jobRole: 'Lead, "Core"' })], 'Asia/Kolkata');
    expect(csv.startsWith('\uFEFF"Interview ID"')).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(csv).toContain('"Lead, ""Core"""');
  });
});
