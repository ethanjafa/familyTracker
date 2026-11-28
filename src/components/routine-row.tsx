import { Pressable, View } from 'react-native';

import { setLog } from '@/api/routines';
import { ThemedText } from '@/components/themed-text';
import { Avatar, styles } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { noteCheckIn } from '@/lib/ask-review';
import { fromDay } from '@/lib/dates';
import { assigneesOn, completedBetween, flexibleTarget, isFlexible, periodName, periodStart } from '@/lib/schedule';
import type { LogStatus, Member, Routine, RoutineCategory, RoutineLog } from '@/lib/types';

const MARK: Record<LogStatus, string> = { done: '✓', partial: '½', skipped: '–' };

type Props = {
  routine: Routine;
  category: RoutineCategory;
  day: string;
  logs: Map<string, RoutineLog> | undefined;
  streak: number;
  userId: string;
  memberById: Map<string, Member>;
  /** Preview only (e.g. tomorrow): shows the routine without letting anyone check it off. */
  readOnly?: boolean;
  /** Shown first in the details line, e.g. "Yesterday" for a missed day. */
  dayLabel?: string;
  /** Called before the check-in is saved. */
  onToggle?: () => void;
  /** Extra detail after the category, e.g. the meal that's planned ("Tacos"). */
  note?: string;
};

/** A checkable routine: tap to mark it done, tap again to undo. */
export function RoutineRow({ routine, category, day, logs, streak, userId, memberById, readOnly = false, dayLabel, onToggle, note }: Props) {
  const theme = useTheme();
  const log = logs?.get(day);
  const status = log?.status;

  const toggle = () => {
    onToggle?.();
    const ticking = !status;
    setLog(routine, day, ticking ? 'done' : null, userId).then(() => {
      // A good moment for the occasional store rating popup: right after something got done.
      if (ticking) noteCheckIn();
    });
  };

  const details: string[] = [...(dayLabel ? [dayLabel] : []), `${category.icon} ${category.name}`, ...(note ? [note] : [])];
  if (isFlexible(routine.schedule)) {
    const done = completedBetween(logs, periodStart(routine, fromDay(day)), fromDay(day));
    const period = periodName(routine.schedule);
    details.push(`${done}/${flexibleTarget(routine.schedule)} ${period === '2 weeks' ? 'in 2 weeks' : `this ${period}`}`);
  }
  const loggedBy = log && log.user_id !== userId ? memberById.get(log.user_id) : undefined;
  if (loggedBy) details.push(`by ${loggedBy.profile.display_name}`);

  const onDuty = assigneesOn(routine, fromDay(day));
  const checkColor =status === 'done' ? theme.success : status === 'partial' ? theme.warning : theme.textSecondary;

  return (
    <Pressable
      onPress={toggle}
      disabled={readOnly}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1, paddingVertical: 10 }]}>
      <View
        style={{
          opacity: readOnly ? 0.4 : 1,
          width: 28,
          height: 28,
          borderRadius: 9,
          borderWidth: 2,
          borderColor: status ? checkColor : theme.backgroundSelected,
          backgroundColor: status && status !== 'skipped' ? checkColor : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {status && (
          <ThemedText style={{ color: status === 'skipped' ? checkColor : '#fff', fontWeight: 800, fontSize: 15, lineHeight: 20 }}>
            {MARK[status]}
          </ThemedText>
        )}
      </View>
      <View style={{ flex: 1 }}>
        <ThemedText
          style={status === 'done' || status === 'skipped' ? { textDecorationLine: 'line-through', opacity: 0.6 } : undefined}>
          {routine.name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {details.join(' · ')}
        </ThemedText>
      </View>
      {onDuty.length > 0 && (
        <View style={{ flexDirection: 'row' }}>
          {onDuty.slice(0, 3).map((id) => (
            <View key={id} style={{ marginLeft: -6 }}>
              <Avatar profile={memberById.get(id)?.profile} size={22} />
            </View>
          ))}
        </View>
      )}
      {streak >= 2 && (
        <View style={{ backgroundColor: theme.tintSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
          <ThemedText type="smallBold" style={{ color: theme.tint }}>
            🔥 {streak}
          </ThemedText>
        </View>
      )}
    </Pressable>
  );
}
