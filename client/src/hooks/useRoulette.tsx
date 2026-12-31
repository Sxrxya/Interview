import { useQueryClient } from '@tanstack/react-query';
import { useReducedMotion } from 'motion/react';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { interviewDetailsSchema, type InterviewDetails, type InterviewMode, type SquadDraft } from '../../../shared/contract.ts';
import { wallTimeToIso } from '../../../shared/time.ts';
import { api, ApiError } from '../services/api.ts';
import type { Character, CharacterSquad } from '../types/character.ts';
import { useInterviewers, useRefreshInterviewers } from './useInterviewers.ts';
import { INTERVIEWS_KEY } from './useInterviews.ts';
import { useTimezone } from './useConfig.ts';

export interface InterviewForm {
  candidateName: string;
  mode: InterviewMode | '';
  jobRole: string;
  /** Wall-clock value of the datetime-local input, in the app timezone. */
  when: string;
}
export type FormErrors = Partial<Record<keyof InterviewForm, string>>;

/**
 * idle     no squad drawn
 * calling  waiting for the server to draw a squad
 * rolling  the result is known and the dice are landing on it
 * revealed squad on stage, not saved
 * saving   waiting for Teable to confirm the record
 */
export type Phase = 'idle' | 'calling' | 'rolling' | 'revealed' | 'saving';

const EMPTY: InterviewForm = { candidateName: '', mode: '', jobRole: '', when: '' };

function useRouletteState() {
  const timezone = useTimezone();
  const reducedMotion = useReducedMotion();
  const roster = useInterviewers();
  const refreshRoster = useRefreshInterviewers();
  const queryClient = useQueryClient();

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<FormErrors>({});
  const [phase, setPhase] = useState<Phase>('idle');
  const [draft, setDraft] = useState<SquadDraft | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{ id: string; candidateName: string } | null>(null);
  // A ref locks synchronously, so a double click cannot start two operations before React re-renders.
  const locked = useRef(false);

  const people = roster.data;
  const captains = useMemo(() => people?.filter((p) => p.isActive && p.role === 'Captain') ?? [], [people]);
  const assistants = useMemo(() => people?.filter((p) => p.isActive && p.role === 'Assistant') ?? [], [people]);
  const canDraw = captains.length >= 1 && assistants.length >= 2;

  const discard = useCallback((message: string) => {
    setDraft(null);
    setPhase('idle');
    setProblem(message);
  }, []);

  const change = <K extends keyof InterviewForm>(key: K, value: InterviewForm[K]) => {
    if (locked.current) return;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    if (draft) discard('The details changed, so that squad was cleared. Roll again when you are ready.');
  };

  const validate = (): InterviewDetails | null => {
    const result = interviewDetailsSchema.safeParse({
      candidateName: form.candidateName,
      mode: form.mode,
      jobRole: form.jobRole,
      scheduledAt: wallTimeToIso(form.when, timezone) ?? '',
    });
    const next: FormErrors = {};
    for (const issue of result.error?.issues ?? []) {
      const key = issue.path[0] === 'scheduledAt' ? 'when' : (issue.path[0] as keyof InterviewForm);
      next[key] ??= issue.message;
    }
    setErrors(next);
    return result.data ?? null;
  };

  const roll = async () => {
    if (locked.current || !canDraw) return;
    const details = validate();
    if (!details) return;
    locked.current = true;
    setProblem(null);
    setConfirmed(null);
    setPhase('calling');
    try {
      const next = await api.shuffle(details);
      setDraft(next);
      if (reducedMotion) {
        setPhase('revealed');
        locked.current = false;
      } else {
        setPhase('rolling'); // Unlocked by settle() once the dice have landed.
      }
    } catch (error) {
      // A failed reshuffle leaves the squad that was already on stage.
      setPhase(draft ? 'revealed' : 'idle');
      setProblem(messageOf(error));
      if (error instanceof ApiError && error.code === 'INSUFFICIENT_ROSTER') void refreshRoster();
      locked.current = false;
    }
  };

  const settle = useCallback(() => {
    setPhase((p) => (p === 'rolling' ? 'revealed' : p));
    locked.current = false;
  }, []);

  const confirm = async () => {
    if (locked.current || !draft) return;
    const details = validate();
    if (!details) return;
    locked.current = true;
    setProblem(null);
    setPhase('saving');
    try {
      const record = await api.confirm({
        interviewId: draft.interviewId,
        details,
        captainId: draft.captain.id,
        assistantIds: [draft.assistants[0].id, draft.assistants[1].id],
        issuedAt: draft.issuedAt,
        signature: draft.signature,
      });
      setConfirmed({ id: record.interviewId, candidateName: record.candidateName });
      setDraft(null);
      setForm(EMPTY);
      setPhase('idle');
      void queryClient.invalidateQueries({ queryKey: INTERVIEWS_KEY });
    } catch (error) {
      if (error instanceof ApiError && (error.code === 'DRAFT_STALE' || error.code === 'ROSTER_CHANGED')) {
        discard(error.message);
        void refreshRoster();
      } else {
        // Keep the same squad and the same interview ID, so trying again cannot redraw or duplicate it.
        setPhase('revealed');
        setProblem(`Not saved. ${messageOf(error)}`);
      }
    } finally {
      locked.current = false;
    }
  };

  // A roster edit elsewhere in the app can make the squad on stage ineligible.
  useEffect(() => {
    if (!draft || !people || phase !== 'revealed') return;
    const eligible = [draft.captain, ...draft.assistants].every((m) =>
      people.some((p) => p.id === m.id && p.isActive && p.role === m.role),
    );
    if (!eligible) discard('The roster changed, so that squad was cleared. Roll again when you are ready.');
  }, [draft, people, phase, discard]);

  const squad = useMemo<CharacterSquad | null>(() => {
    if (!draft) return null;
    const find = (m: SquadDraft['captain']): Character => people?.find((p) => p.id === m.id) ?? { ...m, variant: 0 };
    return { captain: find(draft.captain), assistants: [find(draft.assistants[0]), find(draft.assistants[1])] };
  }, [draft, people]);

  return {
    form, errors, phase, draft, squad, problem, confirmed, roster, captains, assistants, canDraw,
    busy: phase === 'calling' || phase === 'rolling' || phase === 'saving',
    change, roll, settle, confirm,
    dismissConfirmed: useCallback(() => setConfirmed(null), []),
  };
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Try again.');

const RouletteContext = createContext<ReturnType<typeof useRouletteState> | null>(null);

/** Lives above the routes so a half-filled form or drawn squad survives a visit to another page. */
export function RouletteProvider({ children }: { children: ReactNode }) {
  return <RouletteContext value={useRouletteState()}>{children}</RouletteContext>;
}

export function useRoulette() {
  const value = use(RouletteContext);
  if (!value) throw new Error('useRoulette must be used inside RouletteProvider');
  return value;
}
