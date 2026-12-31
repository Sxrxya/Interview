import { randomBytes } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';

/**
 * An in-memory stand-in for the Teable endpoints this app uses, shaped after the public docs.
 * It proves our side of the contract. It does not prove that live Teable behaves the same way.
 */

type Row = { id: string; fields: Record<string, unknown> };
interface Field { id: string; name: string; type: string; options?: { choices: { name: string }[] } }
interface Table { fields: Field[]; rows: Row[] }

export const TOKEN = 'mock-teable-token-do-not-leak';
export const TABLE = 'tblRoulette';
/** Values of `record_type`, used to address one kind of row. */
export const INTERVIEWERS = 'Interviewer';
export const RECORDS = 'Interview';
type Kind = typeof INTERVIEWERS | typeof RECORDS;

const select = (...names: string[]) => ({ choices: names.map((name) => ({ name })) });
const uid = (prefix: string) => prefix + randomBytes(8).toString('hex');

function field(name: string, type = 'singleLineText', options?: Field['options']): Field {
  return { id: `fld${name.replace(/_/g, '')}`, name, type, options };
}

export type Fault = { method: string; match: RegExp; kind?: Kind; times: number; status?: number; retryAfter?: number; hang?: boolean; applyFirst?: boolean };

export class MockTeable {
  readonly table: Table = {
    rows: [],
    fields: [
      field('record_type', 'singleSelect', select('Interviewer', 'Interview')), field('name'), field('designation'),
      field('interviewer_role', 'singleSelect', select('Captain', 'Assistant')),
      field('is_active', 'checkbox'), field('is_fixed', 'checkbox'), field('interview_id'),
      field('interview_mode', 'singleSelect', select('Online', 'In-person')), field('job_role'), field('scheduled_at', 'date'),
      field('captain_name'), field('captain_id'), field('assistant_1_name'), field('assistant_1_id'), field('assistant_2_name'), field('assistant_2_id'),
      field('status', 'singleSelect', select('Scheduled', 'Completed', 'Cancelled')), field('created_at', 'date'),
    ],
  };
  readonly requests: string[] = [];
  readonly faults: Fault[] = [];
  url = '';
  #server?: Server;

  async start(port = 0) {
    this.#server = this.#app().listen(port, '127.0.0.1');
    await new Promise((resolve) => this.#server!.once('listening', resolve));
    this.url = `http://127.0.0.1:${(this.#server.address() as AddressInfo).port}`;
    return this;
  }
  async stop() {
    this.#server?.closeAllConnections();
    await new Promise((resolve) => this.#server?.close(resolve));
  }

  env(): Record<string, string> {
    return {
      TEABLE_BASE_URL: this.url, TEABLE_ACCESS_TOKEN: TOKEN, TEABLE_TABLE_ID: TABLE,
    };
  }

  /** Adds a row using column names. */
  add(kind: Kind, values: Record<string, unknown>): Row {
    const row = { id: uid('rec'), fields: Object.fromEntries(Object.entries({ record_type: kind, ...values }).map(([k, v]) => [this.fieldId(k), v])) };
    this.table.rows.push(row);
    return row;
  }
  /** Raw rows of one kind. */
  raw(kind: Kind): Row[] {
    return this.table.rows.filter((r) => r.fields[this.fieldId('record_type')] === kind);
  }
  /** Deletes rows of one kind, except those listed, and returns what was deleted. */
  remove(kind: Kind, except: Row[] = []): Row[] {
    const gone = this.raw(kind).filter((r) => !except.includes(r));
    this.table.rows = this.table.rows.filter((r) => !gone.includes(r));
    return gone;
  }
  addPerson(name: string, interviewer_role: 'Captain' | 'Assistant', extra: Record<string, unknown> = {}) {
    return this.add(INTERVIEWERS, { name, interviewer_role, is_active: true, created_at: new Date().toISOString(), ...extra });
  }
  addDefaultRoster() {
    for (const n of ['Priyanshu', 'Thahura', 'Ajith']) this.addPerson(n, 'Captain', { is_fixed: true });
    for (const n of ['Rakshitha', 'Sethukarthick', 'Bavadharani', 'Mohana priya']) this.addPerson(n, 'Assistant');
  }
  /** Rows keyed by column name. */
  rows(kind: Kind): Record<string, unknown>[] {
    return this.raw(kind).map((r) => ({ id: r.id, ...Object.fromEntries(this.table.fields.map((f) => [f.name, r.fields[f.id]])) }));
  }
  fieldId(name: string) {
    return this.table.fields.find((f) => f.name === name)!.id;
  }

  #app() {
    const app = express();
    app.use((req, res, next) => {
      if (req.get('authorization') !== `Bearer ${TOKEN}`) return void res.status(401).json({ message: 'Unauthorized', status: 401, code: 'unauthorized' });
      const label = `${req.method} ${req.path}`;
      this.requests.push(label);
      const fault = this.faults.find((f) => f.times > 0 && f.method === req.method && f.match.test(req.path) && (!f.kind || String(req.query.filter).includes(`"${f.kind}"`)));
      if (!fault) return next();
      fault.times--;
      const fail = () => {
        if (fault.hang) return; // Never answers, so the caller times out.
        if (fault.retryAfter !== undefined) res.set('Retry-After', String(fault.retryAfter));
        res.status(fault.status ?? 500).json({ message: 'injected fault', status: fault.status ?? 500, code: 'injected' });
      };
      if (!fault.applyFirst) return fail();
      // The write succeeds but its response is lost.
      res.json = (() => (res.json = Object.getPrototypeOf(res).json, fail(), res)) as typeof res.json;
      next();
    });
    app.use(express.json());

    const table = (id: string | string[] | undefined) => (id === TABLE ? this.table : undefined);
    app.param('table', (req, res, next) => (table(req.params.table) ? next() : void res.status(404).json({ message: 'table not found', status: 404 })));

    app.get('/api/table/:table/field', (req, res) => void res.json(table(req.params.table)!.fields));
    app.get('/api/table/:table/record', (req, res) => {
      let rows = table(req.params.table)!.rows;
      if (typeof req.query.filter === 'string') {
        const { filterSet } = JSON.parse(req.query.filter) as { filterSet: { fieldId: string; operator: string; value: unknown }[] };
        rows = rows.filter((r) => filterSet.every((f) => f.operator === 'is' && r.fields[f.fieldId] === f.value));
      }
      const skip = Number(req.query.skip ?? 0);
      res.json({ records: rows.slice(skip, skip + Math.min(Number(req.query.take ?? 100), 100)) });
    });
    app.post('/api/table/:table/record', (req, res) => {
      const t = table(req.params.table)!;
      const created = (req.body as { records: { fields: Row['fields'] }[] }).records.map(({ fields }) => ({ id: uid('rec'), fields: compact(fields) }));
      if (created.some((r) => Object.keys(r.fields).some((k) => !t.fields.some((f) => f.id === k)))) {
        return void res.status(400).json({ message: 'unknown field', status: 400 });
      }
      t.rows.push(...created);
      res.status(201).json({ records: created });
    });
    const withRow = (handler: (row: Row, req: express.Request, res: express.Response) => void) => (req: express.Request, res: express.Response) => {
      const row = table(req.params.table)!.rows.find((r) => r.id === req.params.record);
      if (!row) return void res.status(404).json({ message: 'record not found', status: 404 });
      handler(row, req, res);
    };
    app.get('/api/table/:table/record/:record', withRow((row, _req, res) => void res.json(row)));
    app.patch('/api/table/:table/record/:record', withRow((row, req, res) => {
      row.fields = compact({ ...row.fields, ...(req.body as { record: { fields: Row['fields'] } }).record.fields });
      res.json(row);
    }));
    return app;
  }
}

/** Teable omits empty cells and stores an unticked checkbox as empty. */
const compact = (fields: Row['fields']) => Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== null && v !== false && v !== ''));
