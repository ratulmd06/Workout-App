const FULL = "Your phone is out of storage, so the last change isn't saved. Free up some space, then try again.";
const BROKEN = "The last change couldn't be saved on this phone. Close the app, open it again, and check your last entry.";

/** Plain words for a save that failed on the phone. Null when the error is about something else. */
export function saveProblem(e: unknown): string | null {
  const { name = "", message = "", inner } = (e ?? {}) as { name?: string; message?: string; inner?: { name?: string } };
  if (/quota/i.test(`${name} ${message} ${inner?.name ?? ""}`)) return FULL;
  return /^(AbortError|TransactionInactiveError|InvalidStateError|OpenFailedError|DatabaseClosedError|UnknownError)$/.test(name) && !/play|media/i.test(message) ? BROKEN : null;
}
