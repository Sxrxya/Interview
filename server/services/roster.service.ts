import type { TeableService } from './teable.service.ts';
import { AppError } from '../utils/errors.ts';
import { normalizeName, type Interviewer, type InterviewerInput, type InterviewerPatch } from '../../shared/contract.ts';

/** Roster rules: unique names, and fixed captains that cannot be renamed, moved or deactivated. */
export class RosterService {
  readonly #teable: TeableService;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(teable: TeableService) {
    this.#teable = teable;
  }

  list() {
    return this.#teable.listInterviewers();
  }

  create(input: InterviewerInput) {
    return this.#serialize(async () => {
      assertUniqueName(await this.list(), input.name);
      return this.#teable.createInterviewer(input);
    });
  }

  update(id: string, patch: InterviewerPatch) {
    return this.#serialize(async () => {
      const roster = await this.list();
      const current = find(roster, id);
      if (current.isFixed) {
        const changed =
          (patch.role !== undefined && patch.role !== current.role) ||
          (patch.isActive !== undefined && patch.isActive !== current.isActive) ||
          (patch.name !== undefined && patch.name !== current.name);
        if (changed) {
          throw new AppError(403, 'FIXED_MEMBER', `${current.name} is a fixed captain. Only the designation can change.`);
        }
      }
      if (patch.name !== undefined) assertUniqueName(roster, patch.name, id);
      return this.#teable.updateInterviewer(id, patch);
    });
  }

  /** Runs roster writes one at a time so two requests cannot both pass the duplicate-name check. */
  #serialize<T>(task: () => Promise<T>): Promise<T> {
    const run = this.#queue.then(task, task);
    this.#queue = run.catch(() => undefined);
    return run;
  }
}

function find(roster: Interviewer[], id: string) {
  const match = roster.find((p) => p.id === id);
  if (!match) throw new AppError(404, 'NOT_FOUND', 'That interviewer no longer exists in Teable.');
  return match;
}

function assertUniqueName(roster: Interviewer[], name: string, exceptId?: string) {
  const clash = roster.find((p) => p.id !== exceptId && normalizeName(p.name) === normalizeName(name));
  if (clash) {
    const message = clash.isActive
      ? `${clash.name} is already on the roster.`
      : `${clash.name} is already on the roster but inactive. Reactivate them instead.`;
    throw new AppError(409, 'DUPLICATE_NAME', message, { name: message });
  }
}
