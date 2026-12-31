import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api.ts';

export const useConfig = () => useQuery({ queryKey: ['config'], queryFn: api.config, staleTime: Infinity });
export const useTimezone = () => useConfig().data?.timezone ?? 'Asia/Kolkata';
