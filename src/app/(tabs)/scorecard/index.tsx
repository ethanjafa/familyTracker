import { addDays, format, isAfter, subDays } from 'date-fns';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useProjectItems, useProjects } from '@/api/projects';
import { DayGrid, faded } from '@/components/day-grid';
import { PieChart } from '@/components/pie-chart';
import { ThemedText } from '@/components/themed-text';
import {
  BarLegend,
  Button,
  EmptyState,
  type BarPart,
  BarParts,
  Card,
  Chip,
  hasParts,
  LoadError,
  Loading,
  ProgressBar,
  Screen,
  ScorePill,
  SectionTitle,
  styles,
  useBandColor,
} from '@/components/ui';
import { useRoutineData } from '@/hooks/use-routine-data';
import { useTheme } from '@/hooks/use-theme';
import { fromDay, toDay, today, weekStart } from '@/lib/dates';
import { loadProblem } from '@/lib/load-problem';
import { buildInsights } from '@/lib/insights';
import { categoryStats } from '@/lib/projects';
import { calendarWeeks, dailyScore } from '@/lib/routine-stats';
import { userRoutines } from '@/lib/starter';
import { assigneesOn, isFlexible } from '@/lib/schedule';
import { band, creditByPerson, familyRoutines, pct, routinesFor, scoreRoutine, scoreRoutines, streak } from '@/lib/scoring';
import { useHousehold } from '@/providers/household-provider';

const FAMILY = 'family';
/** Weeks in the day-by-day heatmap. */
const HEATMAP_WEEKS = 8;
/** To-dos done with nobody assigned. */
const ANYONE = 'anyone';

export default function ScorecardScreen() {
  const theme = useTheme();
  const bandColor = useBandColor();
  const { household, userId, members, memberById, memberColor } = useHousehold();
  const data = useRoutineData();
  const projects = useProjects();
  const items = useProjectItems();
  const period = 'week';
  const [scope, setScope] = useState<string>(FAMILY);
  const [explain, setExplain] = useState(false);

  const problem = data.problem ?? loadProblem(projects, items);
  if (problem) return <LoadError problem={problem} />;
  if (data.isLoading || projects.isPending || items.isPending) return <Loading />;

  // Nothing of the family's own to score yet: say what this tab will show and where to start.
  if (userRoutines(household, data.routines).length === 0 && !(items.data ?? []).length) {
    return (
      <>
        <Stack.Screen options={{ title: 'Track' }} />
        <Screen>
          <EmptyState
            icon="📊"
            title="Your week shows up here"
            body="Add routines, share them out in Assign, and tick them off on Today. Track then shows how the week went, who did what, and which routines slip."
            action={<Button title="Add routines" onPress={() => router.push('/goals')} />}
          />
        </Screen>
      </>
    );
  }

  const now = new Date();
  const from = weekStart(now);
  const prevFrom = subDays(from, 7);
  const prevTo = subDays(from, 1);

  const scoped =
    scope === FAMILY ? familyRoutines(data.routines, data.categoryById) : routinesFor(scope, data.routines, data.categoryById);
  const score = scoreRoutines(scoped, data.logIndex, from, now, now);
  const current = pct(score);
  // In plain numbers: how many check-ins were due so far, and how many are done.
  const dueSoFar = Math.round(score.expected);
  const doneSoFar = Math.min(Math.round(score.achieved), dueSoFar);
  const previous = pct(scoreRoutines(scoped, data.logIndex, prevFrom, prevTo, now));
  const delta = current !== null && previous !== null ? current - previous : null;

  // Unassigned to-dos: a see-through grey, so it can't be mistaken for a person's colour (one is slate).
  const anyoneColor = `${theme.textSecondary}80`;
  // Family: each bar is split into each person's share of what was done, in their own colour.
  // One person picked: their score is all theirs, so the bar is just their colour.
  const isPerson = scope !== FAMILY;
  const partsFrom = (credit: Map<string, number>): BarPart[] =>
    isPerson
      ? [{ key: scope, color: memberColor(scope), weight: [...credit.values()].reduce((a, b) => a + b, 0) }]
      : [
          ...members.map((m) => ({ key: m.user_id, color: memberColor(m.user_id), weight: credit.get(m.user_id) ?? 0 })),
          { key: ANYONE, color: anyoneColor, weight: credit.get(ANYONE) ?? 0 },
        ];
  const shownMembers = isPerson ? members.filter((m) => m.user_id === scope) : members;
  const memberLegend = shownMembers.map((m) => ({
    key: m.user_id,
    label: m.user_id === userId ? 'Me' : m.profile.display_name,
    color: memberColor(m.user_id),
  }));

  // Last 8 weeks trend.
  const trend = Array.from({ length: 8 }, (_, i) => {
    const start = subDays(weekStart(now), 7 * (7 - i));
    const end = addDays(start, 6);
    const to = isAfter(end, now) ? now : end;
    return {
      label: format(start, 'd/M'),
      value: pct(scoreRoutines(scoped, data.logIndex, start, to, now)),
      parts: partsFrom(creditByPerson(scoped, data.logIndex, start, to)),
    };
  });

  // Score per category, and how much it moved since last week (only when both weeks had something due).
  const categories = data.categories
    .map((c) => {
      const rs = scoped.filter((r) => r.category_id === c.id);
      const value = rs.length ? pct(scoreRoutines(rs, data.logIndex, from, now, now)) : undefined;
      const before = rs.length ? pct(scoreRoutines(rs, data.logIndex, prevFrom, prevTo, now)) : null;
      return {
        c,
        value,
        change: value != null && before !== null ? value - before : null,
        parts: partsFrom(creditByPerson(rs, data.logIndex, from, now)),
      };
    })
    .filter((x) => x.value !== undefined);

  // The heatmap only shows routines with set days; "3× a week" ones have no single due day.
  const hasDaily = scoped.some((r) => !isFlexible(r.schedule));

  // Each routine this week, weakest first, so what needs attention is at the top.
  const routineRows = scoped
    .map((r) => ({ r, value: pct(scoreRoutine(r, data.logIndex, from, now, now)), run: streak(r, data.logIndex, now) }))
    .sort((a, b) => (a.value ?? 101) - (b.value ?? 101) || a.r.name.localeCompare(b.r.name));

  // Who did the family routines this period. A check-in counts for the routine's owner that day,
  // whoever ticked it off (e.g. one parent ticking the other's routine still counts for its owner).
  const familyById = new Map(familyRoutines(data.routines, data.categoryById).map((r) => [r.id, r]));
  const fromKey = format(from, 'yyyy-MM-dd');
  const contributions = new Map<string, number>();
  for (const log of data.logs) {
    const routine = familyById.get(log.routine_id);
    if (!routine || log.log_date < fromKey || log.status === 'skipped') continue;
    const owners = assigneesOn(routine, fromDay(log.log_date));
    // Unowned routines ("anyone") credit whoever did them.
    for (const owner of owners.length ? owners : [log.user_id]) {
      contributions.set(owner, (contributions.get(owner) ?? 0) + (log.status === 'done' ? 1 : 0.5));
    }
  }
  const totalContribution = [...contributions.values()].reduce((a, b) => a + b, 0);

  // To-do categories visible in this scope.
  const day = today();
  const scopedCategories = projects.data ?? [];
  // To-dos don't record who ticked them off, so a done to-do counts for whoever it was assigned to,
  // or for its owner if it's personal 🔒 and unassigned. With one person picked, only theirs count.
  const todoParts = (categoryId: string) => {
    const credit = new Map<string, number>();
    for (const i of items.data ?? []) {
      if (i.project_id !== categoryId || i.status !== 'done') continue;
      const owner = [i.assignee_id, i.private_to].find((id) => id && memberById.has(id));
      const who = owner ?? ANYONE;
      if (isPerson && who !== scope) continue;
      credit.set(who, (credit.get(who) ?? 0) + 1);
    }
    return partsFrom(credit);
  };
  const categorySignals = scopedCategories.map((p) => {
    const stats = categoryStats(p, items.data ?? [], day);
    const parts = todoParts(p.id);
    // Done count on the bar: everyone's for the family, or just the picked person's.
    const done = isPerson ? parts.reduce((a, x) => a + x.weight, 0) : stats.done;
    return { name: p.name, icon: p.icon, ...stats, done, parts };
  });
  const anyoneTodos = !isPerson && categorySignals.some((c) => c.parts.some((p) => p.key === ANYONE && p.weight > 0));
  const todosDone = (items.data ?? []).filter(
    (i) => i.completed_at && i.completed_at >= from.toISOString() && scopedCategories.some((p) => p.id === i.project_id),
  ).length;

  const insights = buildInsights(scoped, data.logIndex, categorySignals, now);
  const isOther = scope !== FAMILY && scope !== userId;
  const who = scope === FAMILY ? 'The family' : scope === userId ? 'You' : (memberById.get(scope)?.profile.display_name ?? 'They');

  return (
    <>
      <Stack.Screen options={{ title: 'Track' }} />
      <Screen onRefresh={data.refetch} refreshing={data.isRefetching}>
        {totalContribution > 0 && (
          <>
            <SectionTitle>Family routines by person</SectionTitle>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <PieChart
                size={128}
                thickness={20}
                slices={members.map((m) => ({
                  key: m.user_id,
                  color: memberColor(m.user_id),
                  value: contributions.get(m.user_id) ?? 0,
                }))}>
                <ThemedText style={{ fontSize: 22, lineHeight: 26, fontWeight: 800 }}>{totalContribution}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>
                  done this {period}
                </ThemedText>
              </PieChart>
              <View style={{ flex: 1, gap: 10 }}>
                {[...members]
                  .sort((a, b) => (contributions.get(b.user_id) ?? 0) - (contributions.get(a.user_id) ?? 0))
                  .map((m) => {
                    const value = contributions.get(m.user_id) ?? 0;
                    const share = Math.round((100 * value) / totalContribution);
                    return (
                      <View key={m.user_id} style={[styles.row, { gap: 8 }]}>
                        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: memberColor(m.user_id) }} />
                        {/* Long names shorten with "…" so the numbers always fit on the card. */}
                        <View style={{ flex: 1 }}>
                          <ThemedText numberOfLines={1} type="smallBold">
                            {m.user_id === userId ? 'Me' : m.profile.display_name}
                          </ThemedText>
                          <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>
                            {value} done · {share}%
                          </ThemedText>
                        </View>
                      </View>
                    );
                  })}
              </View>
            </Card>
          </>
        )}

        <View style={styles.wrap}>
          <Chip label="👨‍👩‍👧 Family" selected={scope === FAMILY} onPress={() => setScope(FAMILY)} />
          {members.map((m) => (
            <Chip
              key={m.user_id}
              label={m.user_id === userId ? 'Me' : m.profile.display_name}
              selected={scope === m.user_id}
              onPress={() => setScope(m.user_id)}
            />
          ))}
        </View>

        <Card style={{ alignItems: 'center', paddingVertical: 24, gap: 4 }}>
          {current === null ? (
            <ThemedText type="small" themeColor="textSecondary">
              Nothing was due yet this {period}.
            </ThemedText>
          ) : (
            <>
              <ThemedText style={{ fontSize: 30, lineHeight: 36, fontWeight: 800, color: bandColor(band(current)) }}>
                {doneSoFar} of {dueSoFar}
              </ThemedText>
              <ThemedText type="smallBold" style={{ textAlign: 'center' }}>
                routines done this {period} so far · {current}%
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center' }}>
                {delta === null
                  ? `${who} had nothing due last ${period}.`
                  : delta === 0
                    ? `Same as last ${period}.`
                    : `${Math.abs(delta)}% ${delta > 0 ? 'better' : 'lower'} than last ${period} (${previous}%).`}
              </ThemedText>
            </>
          )}
          {isOther && (
            <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center' }}>
              Counting the family routines {memberById.get(scope)?.profile.display_name} owns.
            </ThemedText>
          )}
          <Pressable onPress={() => setExplain((e) => !e)} hitSlop={8} style={{ marginTop: 6 }}>
            <ThemedText type="small" themeColor="tint" style={{ fontWeight: 700 }}>
              {explain ? 'Hide' : 'How is this counted?'}
            </ThemedText>
          </Pressable>
          {explain && (
            <View style={{ gap: 4, alignSelf: 'stretch', marginTop: 4 }}>
              {[
                'Every time a routine is due counts once: "Every day" is 7 a week, "Mon, Wed, Fri" is 3.',
                'Ticked off = done. Today only counts once you tick it, so an unfinished day never lowers it.',
                '"3× a week" routines count toward the days that have passed so far.',
                scope === FAMILY
                  ? 'Family counts all shared routines. Personal 🔒 routines are left out.'
                  : 'A person counts their personal routines plus the family routines they own.',
                'To-dos are shown separately below, not in this score.',
              ].map((line) => (
                <ThemedText key={line} type="small" themeColor="textSecondary">
                  • {line}
                </ThemedText>
              ))}
            </View>
          )}
        </Card>

        <SectionTitle>Last 8 weeks</SectionTitle>
        <Card>
          <BarLegend items={memberLegend} />
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 6 }}>
            {trend.map((t, i) => (
              <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 10 }}>
                  {t.value ?? ''}
                </ThemedText>
                <View
                  style={{
                    width: '70%',
                    height: `${Math.max(t.value ?? 0, 2) * 0.8}%`,
                    borderRadius: 4,
                    overflow: 'hidden',
                    backgroundColor:
                      t.value === null ? theme.backgroundSelected : hasParts(t.parts) ? undefined : bandColor(band(t.value)),
                  }}>
                  {t.value !== null && hasParts(t.parts) && <BarParts parts={t.parts} vertical />}
                </View>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {trend.map((t, i) => (
              <ThemedText key={i} type="small" themeColor="textSecondary" style={{ flex: 1, textAlign: 'center', fontSize: 10 }}>
                {t.label}
              </ThemedText>
            ))}
          </View>
        </Card>

        {hasDaily && (
          <>
            <SectionTitle>Day by day</SectionTitle>
            <Card>
              <DayGrid
                weeks={calendarWeeks(HEATMAP_WEEKS, now)}
                colorFor={(d) => {
                  const p = dailyScore(scoped, data.logIndex, d, now);
                  return p === null ? theme.backgroundElement : p === 0 ? faded(theme.danger, 0.35) : faded(theme.success, 0.25 + (0.75 * p) / 100);
                }}
                outlineFor={(d) => (toDay(d) === toDay(now) ? theme.tint : undefined)}
              />
              <View style={[styles.row, { gap: 4, justifyContent: 'flex-end' }]}>
                <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>
                  None
                </ThemedText>
                {[0, 0.25, 0.5, 0.75, 1].map((a) => (
                  <View
                    key={a}
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 3,
                      backgroundColor: a === 0 ? faded(theme.danger, 0.35) : faded(theme.success, 0.25 + 0.75 * a),
                    }}
                  />
                ))}
                <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>
                  All done
                </ThemedText>
              </View>
            </Card>
          </>
        )}

        {categories.length > 0 && (
          <>
            <SectionTitle>By category</SectionTitle>
            <Card>
              <BarLegend items={memberLegend} />
              {categories.map(({ c, value, parts, change }) => (
                <View key={c.id} style={{ gap: 4, paddingVertical: 4 }}>
                  <View style={[styles.row, { justifyContent: 'space-between', gap: 8 }]}>
                    <ThemedText numberOfLines={1} style={{ flex: 1 }}>
                      {c.icon} {c.name}
                    </ThemedText>
                    {change !== null && change !== 0 && (
                      <ThemedText type="small" style={{ fontWeight: 700, color: change > 0 ? theme.success : theme.danger }}>
                        {change > 0 ? '▲' : '▼'} {Math.abs(change)}
                      </ThemedText>
                    )}
                    <ScorePill value={value ?? null} />
                  </View>
                  {value != null && <ProgressBar value={value} parts={parts} />}
                </View>
              ))}
            </Card>
          </>
        )}

        {routineRows.length > 0 && (
          <>
            <SectionTitle>Routines</SectionTitle>
            <ThemedText type="small" themeColor="textSecondary">
              Tap one to follow it over time.
            </ThemedText>
            <Card style={{ gap: 0, paddingVertical: 4 }}>
              {routineRows.map(({ r, value, run }, i) => (
                <Pressable
                  key={r.id}
                  onPress={() => router.push({ pathname: '/routine-stats', params: { id: r.id } })}
                  style={({ pressed }) => [
                    styles.row,
                    {
                      gap: 8,
                      paddingVertical: 10,
                      opacity: pressed ? 0.6 : 1,
                      borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
                      borderTopColor: theme.border,
                    },
                  ]}>
                  <ThemedText numberOfLines={1} style={{ flex: 1 }}>
                    {data.categoryById.get(r.category_id)?.icon} {r.name}
                  </ThemedText>
                  {run >= 2 && (
                    <ThemedText type="small" themeColor="textSecondary">
                      🔥 {run}
                    </ThemedText>
                  )}
                  <ScorePill value={value} />
                  <ThemedText themeColor="textSecondary">›</ThemedText>
                </Pressable>
              ))}
            </Card>
          </>
        )}

        {scopedCategories.length > 0 && (
          <>
            <SectionTitle>To do</SectionTitle>
            <Card>
              <ThemedText type="small" themeColor="textSecondary">
                {todosDone} to-do{todosDone === 1 ? '' : 's'} done this {period}
              </ThemedText>
              <BarLegend
                items={anyoneTodos ? [...memberLegend, { key: ANYONE, label: 'Anyone', color: anyoneColor }] : memberLegend}
              />
              {categorySignals.map((c, i) => (
                <View key={i} style={{ gap: 4, paddingVertical: 4 }}>
                  <View style={[styles.row, { justifyContent: 'space-between' }]}>
                    <ThemedText numberOfLines={1} style={{ flex: 1 }}>
                      {c.icon} {c.name}
                    </ThemedText>
                    <ThemedText type="smallBold">
                      {c.done}/{c.total}
                    </ThemedText>
                  </View>
                  <ProgressBar value={c.total ? (100 * c.done) / c.total : 0} color={theme.tint} parts={c.parts} />
                </View>
              ))}
            </Card>
          </>
        )}
        <SectionTitle>Feedback</SectionTitle>
        {insights.map((i) => (
          <Card
            key={i.id}
            style={{
              borderLeftWidth: 4,
              borderLeftColor: i.tone === 'good' ? theme.success : i.tone === 'warn' ? theme.warning : theme.tint,
            }}>
            <ThemedText type="smallBold">
              {i.icon} {i.title}
            </ThemedText>
            {i.body && (
              <ThemedText type="small" themeColor="textSecondary">
                {i.body}
              </ThemedText>
            )}
          </Card>
        ))}

      </Screen>
    </>
  );
}
