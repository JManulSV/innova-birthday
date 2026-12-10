/**
 * Shared return type for Server Actions: expected failures come back as
 * values instead of thrown errors.
 */

/**
 * Result of a Server Action: the data on success, or a user-facing error
 * message in Spanish on an expected failure.
 */
export type ActionResult<T = void> =
  { ok: true; data: T } | { ok: false; error: string };
