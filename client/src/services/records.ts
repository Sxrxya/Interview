import type { InterviewRecord } from '../../../shared/contract.ts';
import { formatDateTime, isoToDay } from '../../../shared/time.ts';

export interface RecordFilters {
  query: string;
  mode: string;
  status: string;
  day: string;
}
export const NO_FILTERS: RecordFilters = { query: '', mode: '', status: '', day: '' };

export function filterRecords(records: InterviewRecord[], f: RecordFilters, timezone: string): InterviewRecord[] {
  const query = f.query.trim().toLocaleLowerCase('en');
  return records.filter(
    (r) =>
      (!f.mode || r.mode === f.mode) &&
      (!f.status || r.status === f.status) &&
      (!f.day || (r.scheduledAt !== null && isoToDay(r.scheduledAt, timezone) === f.day)) &&
      (!query ||
        [r.candidateName, r.jobRole, r.captain.name, ...r.assistants.map((a) => a.name)].some((v) =>
          v.toLocaleLowerCase('en').includes(query),
        )),
  );
}

/** Quotes every cell and defuses values a spreadsheet would run as a formula. */
const cell = (value: string) => `"${value.replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;

export function recordsToCsv(records: InterviewRecord[], timezone: string): string {
  const header = ['Interview ID', 'Candidate', 'Interview mode', 'Role', 'Scheduled', 'Captain', 'Assistant 1', 'Assistant 2', 'Status', 'Created'];
  const rows = records.map((r) => [
    r.interviewId, r.candidateName, r.mode ?? '', r.jobRole, formatDateTime(r.scheduledAt, timezone),
    r.captain.name, r.assistants[0].name, r.assistants[1].name, r.status ?? '', formatDateTime(r.createdAt, timezone),
  ]);
  return '\uFEFF' + [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}

export function downloadCsv(csv: string, filename: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
