import { addDays } from 'date-fns';

import { afterCheckIn, DAYS_BETWEEN_ASKS, DONE_BEFORE_ASKING, freshState, type ReviewState } from '@/lib/review-prompt';

import { at } from './factories';

const start = at('2026-11-01');
/** Tick `n` routines on `day`, returning the state and whether any tick asked. */
const tick = (state: ReviewState, n: number, day: Date) => {
  let asked = false;
  for (let i = 0; i < n; i++) {
    const r = afterCheckIn(state, day);
    state = r.state;
    asked ||= r.ask;
  }
  return { state, asked };
};

describe('when to ask for a store rating', () => {
  it('waits for enough check-ins, even after a week', () => {
    expect(tick(freshState(start), DONE_BEFORE_ASKING - 1, addDays(start, 10)).asked).toBe(false);
  });

  it('waits a week, however many check-ins there are', () => {
    expect(tick(freshState(start), 50, addDays(start, 3)).asked).toBe(false);
  });

  it('asks once both are met, then not again for months', () => {
    const first = tick(freshState(start), DONE_BEFORE_ASKING, addDays(start, 8));
    expect(first.asked).toBe(true);
    expect(first.state.lastAsked).not.toBeNull();
    expect(tick(first.state, 30, addDays(start, 60)).asked).toBe(false);
    expect(tick(first.state, 1, addDays(start, 8 + DAYS_BETWEEN_ASKS)).asked).toBe(true);
  });
});
