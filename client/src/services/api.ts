import type {
  ApiErrorBody, AppConfig, ConfirmRequest, ErrorCode, Interviewer, InterviewerInput, InterviewerPatch,
  InterviewDetails, InterviewRecord, SquadDraft,
} from '../../../shared/contract.ts';

const BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly fields: Record<string, string>;
  constructor(code: ErrorCode, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.code = code;
    this.fields = fields;
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(BASE + path, {
      method,
      headers: { 'X-Requested-With': 'voltare', ...(body !== undefined && { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new ApiError('NETWORK', 'The server could not be reached. Check your connection and try again.');
  }
  const data: unknown = await response.json().catch(() => null);
  if (response.ok && data !== null) return data as T;
  const error = (data as ApiErrorBody | null)?.error;
  throw new ApiError(error?.code ?? 'INTERNAL', error?.message ?? 'The server gave an unexpected response. Try again.', error?.fields);
}

export const api = {
  config: () => request<AppConfig>('GET', '/config'),

  interviewers: () => request<Interviewer[]>('GET', '/interviewers'),
  createInterviewer: (input: InterviewerInput) => request<Interviewer>('POST', '/interviewers', input),
  updateInterviewer: (id: string, patch: InterviewerPatch) => request<Interviewer>('PATCH', `/interviewers/${id}`, patch),

  shuffle: (details: InterviewDetails) => request<SquadDraft>('POST', '/interviews/shuffle', details),
  confirm: (body: ConfirmRequest) => request<InterviewRecord>('POST', '/interviews', body),
  interviews: () => request<InterviewRecord[]>('GET', '/interviews'),
  setStatus: (recordId: string, status: 'Completed' | 'Cancelled') =>
    request<InterviewRecord>('PATCH', `/interviews/${recordId}/status`, { status }),
};
