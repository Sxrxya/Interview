import { AppError } from '../utils/errors.ts';

/** Teable record IDs are placed in upstream URLs, so only the documented `rec…` shape is accepted. */
export function recordId(value: unknown): string {
  if (typeof value !== 'string' || !/^rec[A-Za-z0-9]{1,40}$/.test(value)) {
    throw new AppError(404, 'NOT_FOUND', 'That record does not exist.');
  }
  return value;
}
