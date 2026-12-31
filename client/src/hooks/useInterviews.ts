import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InterviewRecord } from '../../../shared/contract.ts';
import { api } from '../services/api.ts';

export const INTERVIEWS_KEY = ['interviews'];

export const useInterviews = () => useQuery({ queryKey: INTERVIEWS_KEY, queryFn: api.interviews, staleTime: 15_000 });

export function useSetStatus() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ recordId, status }: { recordId: string; status: 'Completed' | 'Cancelled' }) => api.setStatus(recordId, status),
    onSuccess: (updated) =>
      client.setQueryData<InterviewRecord[]>(INTERVIEWS_KEY, (all) => all?.map((r) => (r.recordId === updated.recordId ? updated : r))),
    onSettled: () => client.invalidateQueries({ queryKey: INTERVIEWS_KEY }),
  });
}
