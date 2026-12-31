import type { TeableConfig } from '../config.ts';
import { AppError } from '../utils/errors.ts';
import {
  MODES,
  ROLES,
  STATUSES,
  type InterviewDetails,
  type Interviewer,
  type InterviewerInput,
  type InterviewerPatch,
  type InterviewRecord,
  type InterviewStatus,
} from '../../shared/contract.ts';

/**
 * The only module that talks to Teable. API reference: https://help.teable.ai/en/api-doc/overview
 *
 * Columns are resolved from name to stable field ID once per process (GET /table/{id}/field) and
 * every request then uses fieldKeyType=id. The same lookup verifies the tables have the columns
 * and select options this app relies on.
 *
 * Everything lives in one table. `record_type` says whether a row is an interviewer or an interview;
 * rows without it are ignored.
 */

const PAGE_SIZE = 100; // Teable Cloud caps `take` at 100 for newer keys.
const MAX_ATTEMPTS = 3;

const RECORD_TYPES = ['Interviewer', 'Interview'] as const;
type RecordType = (typeof RECORD_TYPES)[number];

const FIELDS = [
  'record_type',
  'name', // The interviewer's name, or the candidate's on an interview row.
  'designation', 'interviewer_role', 'is_active', 'is_fixed',
  'interview_id', 'interview_mode', 'job_role', 'scheduled_at',
  'captain_name', 'captain_id', 'assistant_1_name', 'assistant_1_id', 'assistant_2_name', 'assistant_2_id',
  'status', 'created_at',
] as const;
type Field = (typeof FIELDS)[number];

const EXPECTED_TYPES: Partial<Record<Field, string[]>> = {
  record_type: ['singleSelect'],
  interviewer_role: ['singleSelect'],
  interview_mode: ['singleSelect'],
  status: ['singleSelect'],
  is_active: ['checkbox'],
  is_fixed: ['checkbox'],
  scheduled_at: ['date'],
  created_at: ['date', 'createdTime'],
};
/** Every other column holds free text; a dropdown there would reject real values. */
const TEXT_TYPES = ['singleLineText', 'longText'];
const EXPECTED_OPTIONS: Partial<Record<Field, readonly string[]>> = {
  record_type: RECORD_TYPES,
  interviewer_role: ROLES,
  interview_mode: MODES,
  status: STATUSES,
};

interface TeableField {
  id: string;
  name: string;
  type: string;
  options?: { choices?: { name: string }[] };
}
interface TeableRow {
  id: string;
  fields: Record<string, unknown>;
}
interface Table {
  tableId: string;
  id: (field: Field) => string;
  /** False when Teable fills `created_at` itself (a "Created time" column). */
  writesCreatedAt: boolean;
}
interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH';
  query?: Record<string, string>;
  body?: unknown;
}

export class TeableService {
  readonly #config: TeableConfig;
  readonly #missing: string[];
  #table?: Promise<Table>;

  constructor(config: TeableConfig, missing: string[] = []) {
    this.#config = config;
    this.#missing = missing;
  }

  /** Confirms credentials, columns and select options. Read-only. */
  async verify() {
    await this.#loadedTable();
  }

  // ── Interviewers ──────────────────────────────────────────────────────────

  async listInterviewers(): Promise<Interviewer[]> {
    const table = await this.#loadedTable();
    return (await this.#listAll(table, 'Interviewer')).map((row) => this.#toInterviewer(row, table));
  }

  async createInterviewer(input: InterviewerInput & { isFixed?: boolean }): Promise<Interviewer> {
    const table = await this.#loadedTable();
    const row = await this.#create(table.tableId, {
      [table.id('record_type')]: 'Interviewer' satisfies RecordType,
      [table.id('name')]: input.name,
      [table.id('designation')]: input.designation || null,
      [table.id('interviewer_role')]: input.role,
      [table.id('is_active')]: true,
      [table.id('is_fixed')]: input.isFixed ?? false,
      ...(table.writesCreatedAt && { [table.id('created_at')]: new Date().toISOString() }),
    });
    return this.#toInterviewer(row, table);
  }

  async updateInterviewer(id: string, patch: InterviewerPatch): Promise<Interviewer> {
    const table = await this.#loadedTable();
    const fields: Record<string, unknown> = {};
    if (patch.name !== undefined) fields[table.id('name')] = patch.name;
    if (patch.designation !== undefined) fields[table.id('designation')] = patch.designation || null;
    if (patch.role !== undefined) fields[table.id('interviewer_role')] = patch.role;
    if (patch.isActive !== undefined) fields[table.id('is_active')] = patch.isActive;
    return this.#toInterviewer(await this.#update(table.tableId, id, fields), table);
  }

  // ── Interview records ─────────────────────────────────────────────────────

  async listInterviews(): Promise<InterviewRecord[]> {
    const table = await this.#loadedTable();
    const records = (await this.#listAll(table, 'Interview')).map((row) => toInterview(row, table));
    return records.reverse(); // Teable returns creation order; show the newest first.
  }

  async findInterview(interviewId: string): Promise<InterviewRecord | null> {
    const table = await this.#loadedTable();
    const page = await this.#request<{ records: TeableRow[] }>(`/table/${table.tableId}/record`, {
      query: {
        fieldKeyType: 'id',
        take: '2',
        filter: equals(table.id('interview_id'), interviewId),
      },
    });
    const row = page.records.find((r) => r.fields[table.id('interview_id')] === interviewId);
    return row ? toInterview(row, table) : null;
  }

  async createInterview(input: {
    interviewId: string;
    details: InterviewDetails;
    captain: Interviewer;
    assistants: [Interviewer, Interviewer];
  }): Promise<InterviewRecord> {
    const table = await this.#loadedTable();
    const { details, captain, assistants } = input;
    const row = await this.#create(table.tableId, {
      [table.id('record_type')]: 'Interview' satisfies RecordType,
      [table.id('interview_id')]: input.interviewId,
      [table.id('name')]: details.candidateName,
      [table.id('interview_mode')]: details.mode,
      [table.id('job_role')]: details.jobRole,
      [table.id('scheduled_at')]: details.scheduledAt,
      [table.id('captain_name')]: captain.name,
      [table.id('captain_id')]: captain.id,
      [table.id('assistant_1_name')]: assistants[0].name,
      [table.id('assistant_1_id')]: assistants[0].id,
      [table.id('assistant_2_name')]: assistants[1].name,
      [table.id('assistant_2_id')]: assistants[1].id,
      [table.id('status')]: 'Scheduled',
      ...(table.writesCreatedAt && { [table.id('created_at')]: new Date().toISOString() }),
    });
    return toInterview(row, table);
  }

  async setInterviewStatus(recordId: string, status: InterviewStatus): Promise<InterviewRecord> {
    const table = await this.#loadedTable();
    return toInterview(await this.#update(table.tableId, recordId, { [table.id('status')]: status }), table);
  }

  async getInterview(recordId: string): Promise<InterviewRecord> {
    const table = await this.#loadedTable();
    const row = await this.#request<TeableRow>(`/table/${table.tableId}/record/${recordId}`, { query: { fieldKeyType: 'id' } });
    if (row.fields[table.id('record_type')] !== 'Interview') throw new AppError(404, 'NOT_FOUND', 'That interview no longer exists in Teable.');
    return toInterview(row, table);
  }

  // ── Schema ────────────────────────────────────────────────────────────────

  #loadedTable() {
    return (this.#table ??= this.#loadTable().catch((error: unknown) => {
      this.#table = undefined; // Retry on the next request.
      throw error;
    }));
  }

  async #loadTable(): Promise<Table> {
    const { tableId, fieldIds } = this.#config;
    const fields = await this.#request<TeableField[]>(`/table/${tableId}/field`);
    const problems: string[] = [];
    const resolved = new Map<string, TeableField>();
    for (const name of FIELDS) {
      const pinned = fieldIds[name];
      const field = fields.find((f) => (pinned ? f.id === pinned : f.name === name));
      if (!field) {
        problems.push(`${name} is missing`);
        continue;
      }
      resolved.set(name, field);
      const types = EXPECTED_TYPES[name] ?? TEXT_TYPES;
      if (!types.includes(field.type)) problems.push(`${name} must be of type ${types.join(' or ')}`);
      const choices = field.options?.choices?.map((c) => c.name) ?? [];
      const absent = EXPECTED_OPTIONS[name]?.filter((option) => !choices.includes(option)) ?? [];
      if (absent.length) problems.push(`${name} needs the option ${absent.join(', ')}`);
    }
    if (problems.length) {
      throw new AppError(503, 'TEABLE_SCHEMA', `The Teable table needs attention: ${problems.join('; ')}.`);
    }
    return {
      tableId,
      id: (name) => resolved.get(name)!.id,
      writesCreatedAt: resolved.get('created_at')?.type === 'date',
    };
  }

  #toInterviewer(row: TeableRow, table: Table): Interviewer {
    const get = (field: Field) => row.fields[table.id(field)];
    return {
      id: row.id,
      name: str(get('name')),
      designation: str(get('designation')),
      role: get('interviewer_role') === 'Captain' ? 'Captain' : 'Assistant',
      // A row without a name or role is unfinished data entry, so it never joins the draw.
      isActive: get('is_active') === true && str(get('name')) !== '' && ROLES.some((r) => r === get('interviewer_role')),
      isFixed: get('is_fixed') === true,
      createdAt: date(get('created_at')),
    };
  }

  // ── HTTP ──────────────────────────────────────────────────────────────────

  async #listAll(table: Table, type: RecordType): Promise<TeableRow[]> {
    const typeField = table.id('record_type');
    const rows = new Map<string, TeableRow>();
    for (let skip = 0; ; skip += PAGE_SIZE) {
      const page = await this.#request<{ records: TeableRow[] }>(`/table/${table.tableId}/record`, {
        query: { fieldKeyType: 'id', take: String(PAGE_SIZE), skip: String(skip), filter: equals(typeField, type) },
      });
      for (const row of page.records) if (row.fields[typeField] === type) rows.set(row.id, row);
      if (page.records.length < PAGE_SIZE) return [...rows.values()];
    }
  }

  async #create(tableId: string, fields: Record<string, unknown>): Promise<TeableRow> {
    const result = await this.#request<{ records: TeableRow[] }>(`/table/${tableId}/record`, {
      method: 'POST',
      body: { fieldKeyType: 'id', records: [{ fields }] },
    });
    const row = result.records?.[0];
    if (!row?.id) throw new AppError(502, 'TEABLE_REJECTED', 'Teable did not confirm that the record was saved.');
    // Fall back to what was sent if the response omits cell values.
    return { id: row.id, fields: { ...fields, ...row.fields } };
  }

  #update(tableId: string, recordId: string, fields: Record<string, unknown>) {
    return this.#request<TeableRow>(`/table/${tableId}/record/${recordId}`, {
      method: 'PATCH',
      body: { fieldKeyType: 'id', record: { fields } },
    }).then(async (row) => {
      // Re-read so callers always get the complete record, whatever subset the PATCH echoes.
      return this.#request<TeableRow>(`/table/${tableId}/record/${row.id ?? recordId}`, { query: { fieldKeyType: 'id' } });
    });
  }

  async #request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    if (this.#missing.length) {
      throw new AppError(503, 'TEABLE_NOT_CONFIGURED', `Teable is not connected. Set ${this.#missing.join(', ')} in server/.env and restart the server.`);
    }
    const { method = 'GET', query, body } = options;
    const url = `${this.#config.baseUrl}/api${path}${query ? `?${new URLSearchParams(query)}` : ''}`;

    for (let attempt = 1; ; attempt++) {
      let failure: AppError;
      let retryAfterMs = 250 * 2 ** (attempt - 1);
      // Reads can always be repeated. Writes are repeated only after a 429, which means nothing was processed.
      let retryable = method === 'GET';
      try {
        const response = await fetch(url, {
          method,
          headers: {
            Authorization: `Bearer ${this.#config.token}`,
            Accept: 'application/json',
            ...(body !== undefined && { 'Content-Type': 'application/json' }),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(this.#config.timeoutMs),
        });
        if (response.ok) return (await response.json()) as T;

        const detail = await response.text().catch(() => '');
        // Status and Teable's own message only. Never the URL, headers or token.
        console.warn(`[teable] ${method} failed with ${response.status}: ${teableMessage(detail)}`);
        failure = fromStatus(response.status);
        if (response.status === 429) {
          retryable = true;
          const seconds = Number(response.headers.get('retry-after'));
          if (seconds > 0) retryAfterMs = seconds * 1000;
        } else if (response.status < 500) {
          retryable = false;
        }
      } catch (error) {
        const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
        failure = timedOut
          ? new AppError(504, 'TEABLE_TIMEOUT', 'Teable took too long to respond. Try again.')
          : new AppError(502, 'TEABLE_UNAVAILABLE', 'Teable could not be reached. Check the connection and try again.');
      }
      // A long Retry-After is better reported than waited out while someone watches a spinner.
      if (!retryable || attempt >= MAX_ATTEMPTS || retryAfterMs > 5000) throw failure;
      await new Promise((resolve) => setTimeout(resolve, retryAfterMs));
    }
  }
}

function toInterview(row: TeableRow, table: Table): InterviewRecord {
  const get = (field: Field) => row.fields[table.id(field)];
  return {
    recordId: row.id,
    interviewId: str(get('interview_id')),
    candidateName: str(get('name')),
    mode: MODES.find((m) => m === get('interview_mode')) ?? null,
    jobRole: str(get('job_role')),
    scheduledAt: date(get('scheduled_at')),
    captain: { id: str(get('captain_id')), name: str(get('captain_name')) },
    assistants: [
      { id: str(get('assistant_1_id')), name: str(get('assistant_1_name')) },
      { id: str(get('assistant_2_id')), name: str(get('assistant_2_name')) },
    ],
    status: STATUSES.find((s) => s === get('status')) ?? null,
    createdAt: date(get('created_at')),
  };
}

/** Teable's filter JSON for one exact match. */
const equals = (fieldId: string, value: string) =>
  JSON.stringify({ conjunction: 'and', filterSet: [{ fieldId, operator: 'is', value }] });

const str = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const date = (value: unknown) =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : null;

function teableMessage(body: string): string {
  try {
    return String((JSON.parse(body) as { message?: unknown }).message ?? 'no message').slice(0, 200);
  } catch {
    return 'no message';
  }
}

function fromStatus(status: number): AppError {
  if (status === 401 || status === 403) {
    return new AppError(502, 'TEABLE_AUTH', 'Teable refused the access token. Check that it is valid and has record and field permissions for this base.');
  }
  if (status === 404) return new AppError(404, 'NOT_FOUND', 'Teable could not find that table or record.');
  if (status === 429) return new AppError(503, 'TEABLE_RATE_LIMITED', 'Teable is receiving too many requests. Wait a moment and try again.');
  if (status >= 500) return new AppError(502, 'TEABLE_UNAVAILABLE', 'Teable is having trouble right now. Try again shortly.');
  return new AppError(502, 'TEABLE_REJECTED', 'Teable did not accept the request. Check the table setup against docs/teable-schema.md.');
}
