import * as StoreReview from 'expo-store-review';

import { afterCheckIn, freshState, type ReviewState } from '@/lib/review-prompt';

const KEY = 'review-prompt';

function load(now: Date): ReviewState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as ReviewState;
  } catch {
    // Fall through: start counting again.
  }
  return freshState(now);
}

function save(state: ReviewState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Not remembered on this device; at worst the count starts again.
  }
}

/** Call after the person ticks a routine off. Now and then, shows the store's rating popup. */
export async function noteCheckIn() {
  const now = new Date();
  const { state, ask } = afterCheckIn(load(now), now);
  save(state);
  if (!ask) return;
  try {
    // False on the web and in TestFlight builds.
    if (await StoreReview.isAvailableAsync()) await StoreReview.requestReview();
  } catch {
    // A rating popup that doesn't show is fine.
  }
}
