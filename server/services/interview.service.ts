import { randomUUID } from 'node:crypto';
import type { TeableService } from './teable.service.ts';
import { AppError } from '../utils/errors.ts';
import { drawSquad, InsufficientRosterError, type RandomIndex } from '../utils/randomizer.ts';
import { safeEqual, sign } from '../utils/signing.ts';
import type { ConfirmRequest, InterviewDetails, Interviewer, InterviewRecord, SquadDraft } from '../../shared/contract.ts';

const DRAFT_LIFETIME_MS = 12 * 60 * 60 * 1000;

/**
 * Shuffles are stateless: nothing is stored until confirmation. Each draft carries its own UUID and
 * an HMAC, so the server can prove it drew that exact squad for those exact details. The key is derived from the
 * Teable token, so drafts stay valid across restarts and no extra secret has to be configured.
 */
export class InterviewService {
  readonly #teable: TeableService;
  readonly #key: string;
  readonly #random?: RandomIndex;
  readonly #inFlight = new Map<string, Promise<InterviewRecord>>();

  constructor(teable: TeableService, key: string, random?: RandomIndex) {
    this.#teable = teable;
    this.#key = key;
    this.#random = random;
  }

  list() {
    return this.#teable.listInterviews();
  }

  async shuffle(details: InterviewDetails): Promise<SquadDraft> {
    const active = (await this.#teable.listInterviewers()).filter((p) => p.isActive);
    try {
      const squad = drawSquad(
        active.filter((p) => p.role === 'Captain'),
        active.filter((p) => p.role === 'Assistant'),
        this.#random,
      );
      const interviewId = randomUUID();
      const issuedAt = Date.now();
      const signature = this.#sign(interviewId, details, squad.captain.id, [squad.assistants[0].id, squad.assistants[1].id], issuedAt);
      return { interviewId, details, ...squad, issuedAt, signature };
    } catch (error) {
      if (error instanceof InsufficientRosterError) throw new AppError(409, 'INSUFFICIENT_ROSTER', error.message);
      throw error;
    }
  }

  /** Saves a drawn squad once. Repeating the call with the same draft returns the same record. */
  confirm(request: ConfirmRequest): Promise<InterviewRecord> {
    const expected = this.#sign(request.interviewId, request.details, request.captainId, request.assistantIds, request.issuedAt);
    if (!safeEqual(expected, request.signature)) {
      throw new AppError(409, 'DRAFT_STALE', 'The interview details changed after the roll. Roll again to continue.');
    }
    const pending = this.#inFlight.get(request.interviewId);
    if (pending) return pending;
    const task = this.#save(request).finally(() => this.#inFlight.delete(request.interviewId));
    this.#inFlight.set(request.interviewId, task);
    return task;
  }

  async setStatus(recordId: string, status: 'Completed' | 'Cancelled'): Promise<InterviewRecord> {
    const current = await this.#teable.getInterview(recordId);
    if (current.status === status) return current;
    if (current.status !== 'Scheduled') {
      throw new AppError(409, 'STATUS_LOCKED', `This interview is already ${(current.status ?? 'closed').toLowerCase()}.`);
    }
    return this.#teable.setInterviewStatus(recordId, status);
  }

  async #save(request: ConfirmRequest): Promise<InterviewRecord> {
    // An earlier attempt may have saved and then lost its response, so look before anything else.
    const existing = await this.#teable.findInterview(request.interviewId);
    if (existing) return existing;

    if (Date.now() - request.issuedAt > DRAFT_LIFETIME_MS) {
      throw new AppError(409, 'DRAFT_STALE', 'This squad was drawn too long ago. Roll again to continue.');
    }

    const roster = await this.#teable.listInterviewers();
    const eligible = (id: string, role: Interviewer['role']) => {
      const person = roster.find((p) => p.id === id && p.isActive && p.role === role);
      if (!person) throw new AppError(409, 'ROSTER_CHANGED', 'Someone in this squad is no longer available. Roll again to continue.');
      return person;
    };
    const squad = {
      interviewId: request.interviewId,
      details: request.details,
      captain: eligible(request.captainId, 'Captain'),
      assistants: [eligible(request.assistantIds[0], 'Assistant'), eligible(request.assistantIds[1], 'Assistant')] as [Interviewer, Interviewer],
    };

    try {
      return await this.#teable.createInterview(squad);
    } catch (error) {
      // Timeouts are ambiguous, and a unique constraint rejects a second copy. Either way, check what is stored.
      const saved = await this.#teable.findInterview(request.interviewId).catch(() => null);
      if (saved) return saved;
      throw error;
    }
  }

  #sign(interviewId: string, d: InterviewDetails, captainId: string, assistantIds: [string, string], issuedAt: number) {
    const payload = JSON.stringify([interviewId, d.candidateName, d.mode, d.jobRole, d.scheduledAt, captainId, ...assistantIds, issuedAt]);
    return sign(this.#key, payload);
  }
}
