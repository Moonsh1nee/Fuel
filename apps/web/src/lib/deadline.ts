export function deadline(milliseconds: number, caller?: AbortSignal) {
  const timeout = AbortSignal.timeout(milliseconds);
  return caller ? AbortSignal.any([caller, timeout]) : timeout;
}

/** Some database operations cannot be cancelled; the caller can still stop waiting for them. */
export async function withinDeadline<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
  signal.throwIfAborted();
  let abort!: () => void;
  const cancelled = new Promise<never>((_, reject) => {
    abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
  });
  try {
    return await Promise.race([work(), cancelled]);
  } finally {
    signal.removeEventListener("abort", abort);
  }
}
