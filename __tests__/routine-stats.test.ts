import { toDay } from '@/lib/dates';
import { bestStreak, calendarWeeks, dailyScore, dayState, weekdayScores, weeklyScores } from '@/lib/routine-stats';
import { indexLogs } from '@/lib/scoring';

import { at, day, doneOn, log, routine } from './factories';

// November 2026: the 16th is a Monday.

describe('bestStreak', () => {
  it('finds the longest run of done days; a skipped day neither breaks nor extends it', () => {
    const r = routine({ start_date: '2026-11-01' });
    const logs = indexLogs([
      ...['02', '03', '04', '06', '07', '08', '09', '11'].map((d) => log('r1', `2026-11-${d}`)),
      log('r1', '2026-11-10', 'skipped'),
    ]);
    // 2–4 is 3 in a row; 6–9, skip the 10th, then the 11th is 5. Today (the 12th) isn't missed yet.
    expect(bestStreak(r, logs, day('2026-10-01'), at('2026-11-12'))).toBe(5);
  });

  it('counts whole periods for "2× a week", and the current week only once it is met', () => {
    const r = routine({ schedule: { type: 'weekly', times: 2 }, start_date: '2026-11-02' });
    const weeks = ['2026-11-03', '2026-11-05', '2026-11-10', '2026-11-12', '2026-11-17'];
    expect(bestStreak(r, doneOn('r1', ...weeks), day('2026-11-01'), at('2026-11-18'))).toBe(2);
    expect(bestStreak(r, doneOn('r1', ...weeks, '2026-11-18'), day('2026-11-01'), at('2026-11-18'))).toBe(3);
  });

  it('is 0 with nothing done', () => {
    expect(bestStreak(routine({ start_date: '2026-11-01' }), new Map(), day('2026-11-01'), at('2026-11-05'))).toBe(0);
  });
});

describe('weekdayScores', () => {
  it('scores each weekday, Monday first, leaving out today until it is ticked', () => {
    const r = routine({ start_date: '2026-11-01' });
    const logs = doneOn('r1', '2026-11-16', '2026-11-18');
    expect(weekdayScores([r], logs, day('2026-11-16'), at('2026-11-20'))).toEqual([100, 0, 100, 0, null, null, null]);
  });

  it('ignores "3× a week" routines, which have no set days', () => {
    const r = routine({ schedule: { type: 'weekly', times: 3 }, start_date: '2026-11-01' });
    expect(weekdayScores([r], new Map(), day('2026-11-16'), at('2026-11-20'))).toEqual(Array(7).fill(null));
  });
});

describe('weeklyScores', () => {
  it('gives each week a score, oldest first, with this week counted so far', () => {
    const r = routine({ start_date: '2026-11-02' });
    const days = ['09', '10', '11', '12', '13', '14', '15', '16', '17'].map((d) => `2026-11-${d}`);
    const weeks = weeklyScores([r], doneOn('r1', ...days), 3, at('2026-11-18'));
    expect(weeks.map((w) => toDay(w.start))).toEqual(['2026-11-02', '2026-11-09', '2026-11-16']);
    expect(weeks.map((w) => w.value)).toEqual([0, 100, 100]);
  });
});

describe('dayState', () => {
  const r = routine({ schedule: { type: 'weekdays', days: [1, 3] }, start_date: '2026-11-01' }); // Mon, Wed
  const logs = indexLogs([log('r1', '2026-11-16'), log('r1', '2026-11-11', 'partial')]);
  const now = at('2026-11-18');
  const state = (d: string) => dayState(r, logs, day(d), now);

  it('tells done, partly done, missed, not due, today and the future apart', () => {
    expect(state('2026-11-16')).toBe('done');
    expect(state('2026-11-11')).toBe('partial');
    expect(state('2026-11-09')).toBe('missed');
    expect(state('2026-11-17')).toBe('off');
    expect(state('2026-11-18')).toBe('pending');
    expect(state('2026-11-19')).toBe('future');
    expect(state('2026-10-28')).toBe('off'); // before it started
  });

  it('never calls an empty day missed for a "3× a week" routine', () => {
    const flexible = routine({ schedule: { type: 'weekly', times: 3 }, start_date: '2026-11-01' });
    expect(dayState(flexible, new Map(), day('2026-11-16'), now)).toBe('off');
  });
});

describe('calendarWeeks and dailyScore', () => {
  it('lays out whole weeks, Monday first, ending with this week', () => {
    const weeks = calendarWeeks(2, at('2026-11-18'));
    expect(weeks.map((w) => w.map(toDay)[0])).toEqual(['2026-11-09', '2026-11-16']);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it('scores a past day and leaves future days empty', () => {
    const r = routine({ start_date: '2026-11-01' });
    const logs = doneOn('r1', '2026-11-16');
    expect(dailyScore([r], logs, day('2026-11-16'), at('2026-11-18'))).toBe(100);
    expect(dailyScore([r], logs, day('2026-11-17'), at('2026-11-18'))).toBe(0);
    expect(dailyScore([r], logs, day('2026-11-19'), at('2026-11-18'))).toBeNull();
  });
});
