// Browser uploads have no size or count cap: the user attaches whatever they
// need. Only the running total is validated so a bad size never poisons it.
export function addBrowserUploadBytes(current: number, next: number) {
  if (!Number.isSafeInteger(current) || current < 0 || !Number.isSafeInteger(next) || next < 0) {
    throw new Error("Browser upload sizes must be non-negative safe integers.");
  }
  return current + next;
}
