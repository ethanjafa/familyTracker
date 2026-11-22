import { format, subDays } from 'date-fns';
import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { DayGrid, faded } from '@/components/day-grid';
import { PieChart } from '@/components/pie-chart';
import { ThemedText } from '@/components/themed-text';
import { Avatar, Card, EmptyState, LoadError, Loading, Screen, SectionTitle, styles, useBandColor } from '@/components/ui';
import { useRoutineData } from '@/hooks/use-routine-data';
import { useTheme } from '@/hooks/use-theme';
import { toDay, weekStart } from '@/lib/dates';
import {
  bestStreak,
  calendarWeeks,
  type DayState,
  dayState,
  routineScore,
  WEEKDAYS,
  weekdayScores,
  weeklyScores,
} from '@/lib/routine-stats';
import { describeSchedule, isFlexible, periodName } from '@/lib/schedule';
import { band, creditByPerson, streak } from '@/lib/scoring';
import { useHousehold } from '@/providers/household-provider';

/** Weeks of history shown. The app loads about this much of the log. */
const WEEKS = 12;

/** One routine over time: how it's going, its streaks, which days slip, and who does it. */
export default function RoutineStatsScreen() {
  const theme = useTheme();
  const bandColor = useBandColor();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { memberById, memberColor, userId } = useHousehold();
  const data = useRoutineData();

  if (data.problem) return <LoadError problem={data.problem} />;
  if (data.isLoading) return <Loading />;
  const routine = data.routines.find((r) => r.id === id);
  if (!routine) {
    return (
      <Screen>
        <EmptyState icon="🔍" title="Routine not found" body="It may have been deleted." />
      </Screen>
    );
  }

  const now = new Date();
  const thisWeekStart = weekStart(now);
  const historyStart = subDays(thisWeekStart, 7 * (WEEKS - 1));
  const flexible = isFlexible(routine.schedule);
  const unit = flexible ? `${periodName(routine.schedule)}s` : 'times';

  const thisWeek = routineScore(routine, data.logIndex, thisWeekStart, now, now);
  const lastWeek = routineScore(routine, data.logIndex, subDays(thisWeekStart, 7), subDays(thisWeekStart, 1), now);
  const overall = routineScore(routine, data.logIndex, historyStart, now, now);
  const current = streak(routine, data.logIndex, now);
  const best = Math.max(current, bestStreak(routine, data.logIndex, historyStart, now));
  const trend = weeklyScores([routine], data.logIndex, WEEKS, now);
  const weekdays = flexible ? null : weekdayScores([routine], data.logIndex, historyStart, now);
  const ratedDays = (weekdays ?? []).map((p, i) => ({ p, i })).filter((x): x is { p: number; i: number } => x.p !== null);
  const weakest = ratedDays.length >= 2 ? ratedDays.reduce((a, b) => (b.p < a.p ? b : a)) : null;

  const credit = creditByPerson([routine], data.logIndex, historyStart, now);
  const doers = [...credit.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const totalDone = doers.reduce((a, [, v]) => a + v, 0);
  const isFamily = !routine.private_to && data.categoryById.get(routine.category_id)?.visibility === 'family';

  const stateColor: Record<DayState, string> = {
    done: theme.success,
    partial: faded(theme.success, 0.45),
    skipped: theme.backgroundSelected,
    missed: faded(theme.danger, 0.55),
    off: theme.backgroundElement,
    pending: theme.backgroundElement,
    future: 'transparent',
  };
  const legend: { state: DayState; label: string }[] = [
    { state: 'done', label: 'Done' },
    { state: 'partial', label: 'Partly' },
    ...(flexible ? [] : [{ state: 'missed' as const, label: 'Missed' }]),
    { state: 'skipped', label: 'Skipped' },
  ];

  const category = data.categoryById.get(routine.category_id);
  return (
    <>
      <Stack.Screen options={{ title: routine.name }} />
      <Screen onRefresh={data.refetch} refreshing={data.isRefetching}>
        <ThemedText type="small" themeColor="textSecondary">
          {category ? `${category.icon} ${category.name} · ` : ''}
          {describeSchedule(routine.schedule)}
        </ThemedText>

        <View style={[styles.row, { gap: 10 }]}>
          <Stat label="This week" value={thisWeek === null ? '—' : `${thisWeek}%`} color={bandColor(band(thisWeek))} />
          <Stat label="Last week" value={lastWeek === null ? '—' : `${lastWeek}%`} color={bandColor(band(lastWeek))} />
          <Stat label={`${WEEKS} weeks`} value={overall === null ? '—' : `${overall}%`} color={bandColor(band(overall))} />
        </View>
        <View style={[styles.row, { gap: 10 }]}>
          <Stat label={`${unit} in a row now`} value={`🔥 ${current}`} />
          <Stat label={`best in ${WEEKS} weeks`} value={`🏆 ${best}`} />
        </View>

        <SectionTitle>Week by week</SectionTitle>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 110, gap: 4 }}>
            {trend.map((t) => (
              <View key={t.start.toISOString()} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 9 }}>
                  {t.value ?? ''}
                </ThemedText>
                <View
                  style={{
                    width: '75%',
                    height: `${Math.max(t.value ?? 0, 2) * 0.8}%`,
                    borderRadius: 3,
                    backgroundColor: t.value === null ? theme.backgroundSelected : bandColor(band(t.value)),
                  }}
                />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {trend.map((t, i) => (
              <ThemedText key={i} type="small" themeColor="textSecondary" style={{ flex: 1, textAlign: 'center', fontSize: 9 }}>
                {i % 2 === WEEKS % 2 ? '' : format(t.start, 'd/M')}
              </ThemedText>
            ))}
          </View>
        </Card>

        {weekdays && ratedDays.length > 0 && (
          <>
            <SectionTitle>By day of the week</SectionTitle>
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 90, gap: 6 }}>
                {weekdays.map((p, i) => (
                  <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                    <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 10 }}>
                      {p ?? ''}
                    </ThemedText>
                    <View
                      style={{
                        width: '70%',
                        height: `${Math.max(p ?? 0, 2) * 0.75}%`,
                        borderRadius: 4,
                        backgroundColor: p === null ? theme.backgroundElement : bandColor(band(p)),
                      }}
                    />
                  </View>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {WEEKDAYS.map((w, i) => (
                  <ThemedText
                    key={w}
                    type="small"
                    themeColor={weakest?.i === i ? 'text' : 'textSecondary'}
                    style={{ flex: 1, textAlign: 'center', fontSize: 11, fontWeight: weakest?.i === i ? 700 : 400 }}>
                    {w}
                  </ThemedText>
                ))}
              </View>
              {weakest && weakest.p < 80 && (
                <ThemedText type="small" themeColor="textSecondary">
                  {WEEKDAYS[weakest.i]} slips most ({weakest.p}%). A reminder that day could help.
                </ThemedText>
              )}
            </Card>
          </>
        )}

        <SectionTitle>Calendar</SectionTitle>
        <Card>
          <DayGrid
            weeks={calendarWeeks(WEEKS, now)}
            colorFor={(d) => stateColor[dayState(routine, data.logIndex, d, now)]}
            outlineFor={(d) => (toDay(d) === toDay(now) ? theme.tint : undefined)}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 }}>
            {legend.map((l) => (
              <View key={l.state} style={[styles.row, { gap: 4 }]}>
                <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: stateColor[l.state] }} />
                <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>
                  {l.label}
                </ThemedText>
              </View>
            ))}
          </View>
        </Card>

        {isFamily && totalDone > 0 && (
          <>
            <SectionTitle>Who does it</SectionTitle>
            <Card style={{ alignItems: 'center' }}>
              <PieChart
                size={140}
                thickness={22}
                slices={doers.map(([who, v]) => ({ key: who, color: memberColor(who), value: v }))}>
                <ThemedText type="smallBold">{Math.round(totalDone)}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>
                  done
                </ThemedText>
              </PieChart>
              <View style={{ alignSelf: 'stretch', gap: 6 }}>
                {doers.map(([who, v]) => {
                  const m = memberById.get(who);
                  return (
                    <View key={who} style={[styles.row, { gap: 8 }]}>
                      <Avatar profile={m?.profile} size={22} />
                      <ThemedText numberOfLines={1} style={{ flex: 1 }}>
                        {who === userId ? 'Me' : (m?.profile.display_name ?? 'Former member')}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {Math.round(v * 10) / 10} · {Math.round((100 * v) / totalDone)}%
                      </ThemedText>
                    </View>
                  );
                })}
              </View>
            </Card>
          </>
        )}
      </Screen>
    </>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <Card style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 14 }}>
      <ThemedText style={{ fontSize: 22, lineHeight: 28, fontWeight: 800, color }}>{value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center', fontSize: 11 }}>
        {label}
      </ThemedText>
    </Card>
  );
}
