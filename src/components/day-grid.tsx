import { format } from 'date-fns';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { WEEKDAYS } from '@/lib/routine-stats';

/**
 * A calendar of small squares: one row per week (Monday first), one square per day, coloured by `colorFor`.
 * Used for the family's heatmap on Track and a single routine's history.
 */
export function DayGrid({
  weeks,
  colorFor,
  outlineFor,
}: {
  weeks: Date[][];
  colorFor: (d: Date) => string;
  /** An optional ring around a square, e.g. today. */
  outlineFor?: (d: Date) => string | undefined;
}) {
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        <View style={{ width: 36 }} />
        {WEEKDAYS.map((w) => (
          <ThemedText key={w} type="small" themeColor="textSecondary" style={{ flex: 1, textAlign: 'center', fontSize: 10 }}>
            {w.charAt(0)}
          </ThemedText>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0].toISOString()} style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
          <ThemedText type="small" themeColor="textSecondary" style={{ width: 36, fontSize: 10 }}>
            {format(week[0], 'd MMM')}
          </ThemedText>
          {week.map((d) => {
            const outline = outlineFor?.(d);
            return (
              <View
                key={d.toISOString()}
                style={{
                  flex: 1,
                  height: 18,
                  borderRadius: 4,
                  backgroundColor: colorFor(d),
                  borderWidth: outline ? 1.5 : 0,
                  borderColor: outline,
                }}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** A colour with an alpha suffix, e.g. faded('#22aa55', 0.4). Theme colours are 6-digit hex. */
export const faded = (hex: string, alpha: number) =>
  `${hex.slice(0, 7)}${Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0')}`;
