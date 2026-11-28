import { differenceInCalendarDays } from 'date-fns';

/**
 * When to show the store's own "Enjoying WhoseTurn?" rating popup. Only after someone has really
 * used the app (a few weeks of ticking things off), never twice in a short while, and never from a
 * button, as Apple and Google ask. The stores also limit how often the popup actually appears.
 */
export type ReviewState = { firstSeen: string; doneCount: number; lastAsked: string | null };

/** Check-ins before the first ask. */
export const DONE_BEFORE_ASKING = 20;
/** Days since first use before the first ask. */
export const DAYS_BEFORE_ASKING = 7;
/** Days between asks. */
export const DAYS_BETWEEN_ASKS = 120;

export const freshState = (now: Date): ReviewState => ({ firstSeen: now.toISOString(), doneCount: 0, lastAsked: null });

/** One more routine ticked off; says whether this is a good moment to ask for a rating. */
export function afterCheckIn(state: ReviewState, now: Date): { state: ReviewState; ask: boolean } {
  const next = { ...state, doneCount: state.doneCount + 1 };
  const ask =
    next.doneCount >= DONE_BEFORE_ASKING &&
    differenceInCalendarDays(now, new Date(state.firstSeen)) >= DAYS_BEFORE_ASKING &&
    (!state.lastAsked || differenceInCalendarDays(now, new Date(state.lastAsked)) >= DAYS_BETWEEN_ASKS);
  return { state: ask ? { ...next, lastAsked: now.toISOString() } : next, ask };
}
