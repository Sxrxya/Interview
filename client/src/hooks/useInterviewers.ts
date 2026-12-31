import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Interviewer, InterviewerPatch } from '../../../shared/contract.ts';
import { api } from '../services/api.ts';
import type { Character } from '../types/character.ts';

const KEY = ['interviewers'];

/** Gives each member of a role its own stand-in figurine, stable across pages. */
function toCharacters(people: Interviewer[]): Character[] {
  const seen = { Captain: 0, Assistant: 0 };
  return people.map((p) => ({ ...p, variant: seen[p.role]++ }));
}

export const useInterviewers = () =>
  useQuery({ queryKey: KEY, queryFn: api.interviewers, select: toCharacters, staleTime: 60_000 });

export function useRefreshInterviewers() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: KEY });
}

export function useUpdateInterviewer() {
  const refresh = useRefreshInterviewers();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: InterviewerPatch }) => api.updateInterviewer(id, patch),
    onSettled: refresh,
  });
}
