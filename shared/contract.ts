import { z } from 'zod';

export const ROLES = ['Captain', 'Assistant'] as const;
export const MODES = ['Online', 'In-person'] as const;
export const STATUSES = ['Scheduled', 'Completed', 'Cancelled'] as const;

export type InterviewerRole = (typeof ROLES)[number];
export type InterviewMode = (typeof MODES)[number];
export type InterviewStatus = (typeof STATUSES)[number];

export interface Interviewer {
  id: string;
  name: string;
  designation: string;
  role: InterviewerRole;
  isActive: boolean;
  isFixed: boolean;
  createdAt: string | null;
}

export interface InterviewRecord {
  recordId: string;
  interviewId: string;
  candidateName: string;
  mode: InterviewMode | null;
  jobRole: string;
  scheduledAt: string | null;
  captain: { id: string; name: string };
  assistants: [{ id: string; name: string }, { id: string; name: string }];
  status: InterviewStatus | null;
  createdAt: string | null;
}

const text = (label: string, max: number) =>
  z
    .string({ error: `Enter the ${label}.` })
    .transform((v) => v.trim().replace(/\s+/g, ' '))
    .pipe(z.string().min(1, `Enter the ${label}.`).max(max, `Keep the ${label} under ${max} characters.`));

export const interviewDetailsSchema = z.object({
  candidateName: text('candidate name', 120),
  mode: z.enum(MODES, { error: 'Choose Online or In-person.' }),
  jobRole: text('role', 120),
  scheduledAt: z.iso
    .datetime({ offset: true, error: 'Choose a date and time.' })
    .transform((v) => new Date(v).toISOString()),
});
export type InterviewDetails = z.infer<typeof interviewDetailsSchema>;

/** A shuffled squad that has not been saved. `signature` proves the server drew it. */
export interface SquadDraft {
  interviewId: string;
  details: InterviewDetails;
  captain: Interviewer;
  assistants: [Interviewer, Interviewer];
  issuedAt: number;
  signature: string;
}

export const confirmSchema = z.object({
  interviewId: z.uuid(),
  details: interviewDetailsSchema,
  captainId: z.string().min(1),
  assistantIds: z.tuple([z.string().min(1), z.string().min(1)]),
  issuedAt: z.number().int(),
  signature: z.string().min(1),
});
export type ConfirmRequest = z.infer<typeof confirmSchema>;

export const interviewerSchema = z.object({
  name: text('full name', 100),
  designation: z.string().trim().max(100, 'Keep the designation under 100 characters.').default(''),
  role: z.enum(ROLES, { error: 'Choose Captain or Assistant.' }),
});
export type InterviewerInput = z.infer<typeof interviewerSchema>;

export const interviewerPatchSchema = z
  .object({
    name: interviewerSchema.shape.name,
    designation: z.string().trim().max(100, 'Keep the designation under 100 characters.'),
    role: interviewerSchema.shape.role,
    isActive: z.boolean(),
  })
  .partial()
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Nothing to update.');
export type InterviewerPatch = z.infer<typeof interviewerPatchSchema>;

export const statusSchema = z.object({ status: z.enum(['Completed', 'Cancelled']) });

export interface AppConfig {
  timezone: string;
}

export const ERROR_CODES = [
  'VALIDATION',
  'FORBIDDEN',
  'NOT_FOUND',
  'DUPLICATE_NAME',
  'FIXED_MEMBER',
  'INSUFFICIENT_ROSTER',
  'DRAFT_STALE',
  'ROSTER_CHANGED',
  'STATUS_LOCKED',
  'TEABLE_NOT_CONFIGURED',
  'TEABLE_SCHEMA',
  'TEABLE_AUTH',
  'TEABLE_RATE_LIMITED',
  'TEABLE_TIMEOUT',
  'TEABLE_UNAVAILABLE',
  'TEABLE_REJECTED',
  'NETWORK',
  'INTERNAL',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ApiErrorBody {
  error: { code: ErrorCode; message: string; fields?: Record<string, string> };
}

export const normalizeName = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en');
