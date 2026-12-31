import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError, type z } from 'zod';
import type { ApiErrorBody } from '../../shared/contract.ts';
import { AppError } from '../utils/errors.ts';

export const notFound: RequestHandler = () => {
  throw new AppError(404, 'NOT_FOUND', 'That address does not exist.');
};

/** Parses untrusted input, turning schema failures into per-field messages. */
export function parse<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  return schema.parse(value);
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  const known = toAppError(error);
  if (known.code === 'INTERNAL') console.error('[server]', error);
  const body: ApiErrorBody = { error: { code: known.code, message: known.message, ...(known.fields && { fields: known.fields }) } };
  res.status(known.status).json(body);
};

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) fields[String(issue.path.at(-1) ?? 'form')] ??= issue.message;
    return new AppError(400, 'VALIDATION', Object.values(fields)[0] ?? 'Check the details and try again.', fields);
  }
  // body-parser errors: malformed JSON, oversized payloads.
  if (error instanceof Error && 'status' in error && typeof error.status === 'number' && error.status < 500) {
    return new AppError(error.status, 'VALIDATION', 'The request could not be read.');
  }
  return new AppError(500, 'INTERNAL', 'Something went wrong on the server. Try again.');
}
