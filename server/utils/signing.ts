import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const sign = (key: string, payload: string) => createHmac('sha256', `voltare-draft\n${key}`).update(payload).digest('base64url');

/** Constant-time comparison for strings of any length. */
export function safeEqual(a: string, b: string): boolean {
  const digest = (v: string) => createHash('sha256').update(v).digest();
  return timingSafeEqual(digest(a), digest(b));
}
