import { Download, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { MODES, STATUSES, type InterviewRecord } from '../../../shared/contract.ts';
import { formatDateTime, isoToDay } from '../../../shared/time.ts';
import { Button } from '../components/ui/Button.tsx';
import { Confirm } from '../components/ui/Confirm.tsx';
import { Notice } from '../components/ui/Notice.tsx';
import { useToast } from '../components/ui/Toast.tsx';
import { useInterviews, useSetStatus } from '../hooks/useInterviews.ts';
import { useTimezone } from '../hooks/useConfig.ts';
import { downloadCsv, filterRecords, NO_FILTERS, recordsToCsv, type RecordFilters } from '../services/records.ts';

type Closing = { record: InterviewRecord; status: 'Completed' | 'Cancelled' };

const STATUS_STYLE = {
  Scheduled: 'font-semibold text-burgundy',
  Completed: 'text-slate',
  Cancelled: 'text-muted line-through',
} as const;

export function RecordsPage() {
  const interviews = useInterviews();
  const setStatus = useSetStatus();
  const timezone = useTimezone();
  const toast = useToast();
  const [filters, setFilters] = useState<RecordFilters>(NO_FILTERS);
  const [closing, setClosing] = useState<Closing | null>(null);

  const all = interviews.data;
  const visible = useMemo(() => filterRecords(all ?? [], filters, timezone), [all, filters, timezone]);
  const filtering = Object.values(filters).some(Boolean);
  const set = (key: keyof RecordFilters) => (e: { target: { value: string } }) => setFilters((f) => ({ ...f, [key]: e.target.value }));

  const ask = (record: InterviewRecord, status: Closing['status']) => {
    setStatus.reset();
    setClosing({ record, status });
  };
  const close = () => {
    if (!closing) return;
    const { record, status } = closing;
    setStatus.mutate({ recordId: record.recordId, status }, {
      onSuccess: () => {
        setClosing(null);
        toast(`${record.candidateName}'s interview is ${status.toLowerCase()}.`);
      },
    });
  };
  const exportCsv = () => downloadCsv(recordsToCsv(visible, timezone), `voltare-interviews-${isoToDay(new Date().toISOString(), timezone)}.csv`);

  return (
    <div className="px-6 py-10 lg:px-12">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <h1 className="text-5xl lg:text-6xl">Interview records</h1>
        <Button tone="outline" onClick={exportCsv} disabled={visible.length === 0}>
          <Download className="size-5" aria-hidden="true" />Export {visible.length || ''} to CSV
        </Button>
      </header>

      <search className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_180px_180px_190px]">
        <label className="relative block">
          <span className="sr-only">Search by candidate, interviewer or role</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input type="search" className="control pl-11!" placeholder="Candidate, interviewer or role" value={filters.query} onChange={set('query')} />
        </label>
        <select aria-label="Interview mode" className="control" value={filters.mode} onChange={set('mode')}>
          <option value="">Any mode</option>
          {MODES.map((m) => <option key={m}>{m}</option>)}
        </select>
        <select aria-label="Status" className="control" value={filters.status} onChange={set('status')}>
          <option value="">Any status</option>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <input type="date" aria-label="Interview date" className="control" value={filters.day} onChange={set('day')} />
      </search>

      <div className="mt-8 border-t border-line">
        {interviews.isPending ? (
          <div role="status" aria-label="Loading interview records">
            {[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-[76px] animate-[breathe_1.8s_ease-in-out_infinite] border-b border-line bg-line/40" style={{ animationDelay: `${i * 0.12}s` }} />)}
          </div>
        ) : interviews.isError && !all ? (
          <Notice alert title="The records could not be loaded" action={<Button onClick={() => void interviews.refetch()} busy={interviews.isFetching}>Try again</Button>}>{interviews.error.message}</Notice>
        ) : visible.length > 0 ? (
          <RecordTable records={visible} timezone={timezone} onClose={ask} />
        ) : filtering ? (
          <Notice title="No interviews match" action={<Button tone="outline" onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>}>Try a different name, date or status.</Notice>
        ) : (
          <Notice title="No interviews yet" action={<Link to="/" className="inline-flex min-h-12 items-center rounded-sm bg-burgundy px-6 font-semibold text-ivory hover:bg-wine">Roll the first panel</Link>}>
            Confirmed interviews appear here with their full panel.
          </Notice>
        )}
      </div>

      <Confirm
        open={closing !== null} busy={setStatus.isPending} error={setStatus.error?.message} onClose={() => setClosing(null)} onConfirm={close}
        title={closing?.status === 'Cancelled' ? 'Cancel this interview?' : 'Mark as completed?'}
        action={closing?.status === 'Cancelled' ? 'Cancel interview' : 'Mark completed'}
      >
        {closing?.record.candidateName}, {closing?.record.jobRole}. The record is kept, but its status cannot be changed here afterwards.
      </Confirm>
    </div>
  );
}

const COLUMNS = ['ID', 'Candidate', 'Mode', 'Scheduled', 'Captain', 'Assistants', 'Status', 'Created', ''];

/** A table on wide screens. Below `lg` each row stacks into a card and cells show their own labels. */
function RecordTable({ records, timezone, onClose }: { records: InterviewRecord[]; timezone: string; onClose: (r: InterviewRecord, s: Closing['status']) => void }) {
  const cell = 'py-1 wrap-anywhere lg:table-cell lg:px-3 lg:py-4 lg:align-top max-lg:grid max-lg:grid-cols-[96px_minmax(0,1fr)] max-lg:before:text-muted max-lg:before:content-[attr(data-label)]';
  return (
    <table className="block w-full text-left text-[15px] lg:table">
      <caption className="sr-only">Interview records, newest first</caption>
      <thead className="hidden lg:table-header-group">
        <tr className="border-b border-line">
          {COLUMNS.map((c) => <th key={c} scope="col" className="px-3 py-3.5 text-sm font-semibold text-muted first:pl-0">{c || <span className="sr-only">Actions</span>}</th>)}
        </tr>
      </thead>
      <tbody className="block lg:table-row-group">
        {records.map((r) => (
          <tr key={r.recordId} className="block border-b border-line py-5 lg:table-row lg:py-0 lg:hover:bg-paper">
            <td data-label="ID" className={`${cell} text-sm text-muted lg:pl-0`}><span title={r.interviewId} className="tabular-nums">{r.interviewId.slice(0, 8) || 'None'}</span></td>
            <td data-label="Candidate" className={cell}>
              <span>
                <span className="block font-display text-[1.4rem] leading-tight font-semibold wrap-anywhere">{r.candidateName}</span>
                <span className="block text-muted">{r.jobRole}</span>
              </span>
            </td>
            <td data-label="Mode" className={`${cell} whitespace-nowrap`}>{r.mode ?? 'Not set'}</td>
            <td data-label="Scheduled" className={cell}>{formatDateTime(r.scheduledAt, timezone)}</td>
            <td data-label="Captain" className={`${cell} font-semibold`}>{r.captain.name}</td>
            <td data-label="Assistants" className={cell}><span>{r.assistants.map((a, i) => <span key={i} className="block">{a.name}</span>)}</span></td>
            <td data-label="Status" className={cell}><span className={r.status ? STATUS_STYLE[r.status] : 'text-muted'}>{r.status ?? 'Not set'}</span></td>
            <td data-label="Created" className={`${cell} text-sm text-muted`}>{formatDateTime(r.createdAt, timezone)}</td>
            <td className="block pt-3 lg:table-cell lg:py-2.5 lg:text-right lg:whitespace-nowrap">
              {r.status === 'Scheduled' && (
                <>
                  <RowAction label="Complete" who={r.candidateName} onClick={() => onClose(r, 'Completed')} />
                  <RowAction label="Cancel" who={r.candidateName} onClick={() => onClose(r, 'Cancelled')} />
                </>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RowAction({ label, who, onClick }: { label: string; who: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${label} ${who}'s interview`} className="min-h-11 px-2.5 text-sm font-semibold text-burgundy underline decoration-burgundy/30 underline-offset-4 first:max-lg:pl-0 hover:decoration-burgundy">
      {label}
    </button>
  );
}
