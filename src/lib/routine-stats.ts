import { addDays, endOfDay, getDay, isAfter, isBefore, max as maxDate, startOfDay, subDays } from 'date-fns';

import { fromDay, toDay, weekStart } from '@/lib/dates';
import { completedBetween, flexibleTarget, isFixedDueOn, isFlexible, logValue, periodEnd, periodStart } from '@/lib/schedule';
import { type LogIndex, pct, type Score, scoreRoutine, scoreRoutines } from '@/lib/scoring';
import type { Routine } from '@/lib/types';

/** Monday-first weekday names, matching how weeks are shown everywhere else. */
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** date-fns getDay (0 = Sunday) → Monday-first index. */
const mondayFirst = (d: Date) => (getDay(d) + 6) % 7;

/** The score of each of the last `weeks` weeks, oldest first. The current week counts up to now. */
export function weeklyScores(routines: Routine[], logs: LogIndex, weeks: number, now = new Date()) {
  return Array.from({ length: weeks }, (_, i) => {
    const start = subDays(weekStart(now), 7 * (weeks - 1 - i));
    const end = endOfDay(addDays(start, 6));
    return { start, value: pct(scoreRoutines(routines, logs, start, isAfter(end, now) ? now : end, now)) };
  });
}

/**
 * The longest run of completed occurrences between `from` and now: days for fixed schedules, periods
 * for "3× a week" ones. Skipped days neither break nor extend a run, as with the current streak.
 */
export function bestStreak(routine: Routine, logs: LogIndex, from: Date, now = new Date()): number {
  const byDay = logs.get(routine.id);
  const start = maxDate([startOfDay(from), fromDay(routine.start_date)]);
  let best = 0;
  let run = 0;
  const step = (done: boolean) => {
    run = done ? run + 1 : 0;
    best = Math.max(best, run);
  };

  if (!isFlexible(routine.schedule)) {
    const todayKey = toDay(now);
    for (let d = start; !isAfter(d, now); d = addDays(d, 1)) {
      if (!isFixedDueOn(routine, d)) continue;
      const key = toDay(d);
      const log = byDay?.get(key);
      if (key === todayKey && !log) continue; // today isn't missed yet
      const value = logValue(log);
      if (value === null) continue;
      step(value > 0);
    }
    return best;
  }

  const target = flexibleTarget(routine.schedule);
  for (let p = periodStart(routine, start); !isAfter(p, now); ) {
    const last = periodEnd(routine, p);
    const done = completedBetween(byDay, p, last) >= target;
    // The current period only counts once its target is met.
    if (done || isBefore(last, startOfDay(now))) step(done);
    p = addDays(last, 1);
  }
  return best;
}

/** How each weekday went for fixed-schedule routines, Monday first. null = nothing was due that weekday. */
export function weekdayScores(routines: Routine[], logs: LogIndex, from: Date, now = new Date()): (number | null)[] {
  const fixed = routines.filter((r) => !isFlexible(r.schedule));
  const totals: Score[] = Array.from({ length: 7 }, () => ({ expected: 0, achieved: 0 }));
  for (let d = startOfDay(from); !isAfter(d, now); d = addDays(d, 1)) {
    const s = scoreRoutines(fixed, logs, d, endOfDay(d), now);
    totals[mondayFirst(d)].expected += s.expected;
    totals[mondayFirst(d)].achieved += s.achieved;
  }
  return totals.map(pct);
}

export type DayState = 'done' | 'partial' | 'skipped' | 'missed' | 'off' | 'pending' | 'future';

/** What happened to one routine on one day, for its calendar. */
export function dayState(routine: Routine, logs: LogIndex, d: Date, now = new Date()): DayState {
  const key = toDay(d);
  if (key > toDay(now)) return 'future';
  if (isBefore(d, fromDay(routine.start_date))) return 'off';
  const log = logs.get(routine.id)?.get(key);
  if (log) return log.status === 'done' ? 'done' : log.status === 'partial' ? 'partial' : 'skipped';
  // "3× a week" routines have no single due day, so an empty day isn't a miss.
  if (isFlexible(routine.schedule) || !isFixedDueOn(routine, d)) return 'off';
  return key === toDay(now) ? 'pending' : 'missed';
}

/** One week per row, Monday first, for the last `weeks` weeks ending with this one. */
export function calendarWeeks(weeks: number, now = new Date()): Date[][] {
  const first = subDays(weekStart(now), 7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, i) => addDays(first, 7 * w + i)));
}

/** The day-by-day score of fixed-schedule routines: null when nothing was due (or the day hasn't come). */
export function dailyScore(routines: Routine[], logs: LogIndex, d: Date, now = new Date()): number | null {
  if (toDay(d) > toDay(now)) return null;
  return pct(scoreRoutines(routines.filter((r) => !isFlexible(r.schedule)), logs, startOfDay(d), endOfDay(d), now));
}

/** This routine's score over [from, to], or null when nothing was due. */
export const routineScore = (routine: Routine, logs: LogIndex, from: Date, to: Date, now = new Date()) =>
  pct(scoreRoutine(routine, logs, from, to, now));
