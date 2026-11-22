import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export type Slice = { key: string; color: string; value: number };

/**
 * A donut chart made of plain views, so it needs no native chart library (and app updates keep
 * reaching installed builds). Each slice is cut into pieces of at most half a turn; a piece is a
 * half disc, turned by its size, seen through a window onto the right half of the circle.
 */
export function PieChart({
  slices,
  size = 160,
  thickness = 26,
  children,
}: {
  slices: Slice[];
  size?: number;
  thickness?: number;
  /** Shown in the hole, e.g. the total. */
  children?: ReactNode;
}) {
  const theme = useTheme();
  const shown = slices.filter((s) => s.value > 0);
  const total = shown.reduce((a, s) => a + s.value, 0);
  const half = size / 2;

  const pieces: { key: string; color: string; start: number; sweep: number }[] = [];
  let angle = 0;
  for (const s of shown) {
    let left = (360 * s.value) / total;
    let n = 0;
    while (left > 0.01) {
      const sweep = Math.min(left, 180);
      pieces.push({ key: `${s.key}-${n++}`, color: s.color, start: angle, sweep });
      angle += sweep;
      left -= sweep;
    }
  }

  return (
    <View style={{ width: size, height: size, borderRadius: half, backgroundColor: theme.backgroundElement }}>
      {shown.length === 1 ? (
        <View style={{ position: 'absolute', inset: 0, borderRadius: half, backgroundColor: shown[0].color }} />
      ) : (
        pieces.map((p) => (
          <View
            key={p.key}
            style={{ position: 'absolute', width: size, height: size, transform: [{ rotate: `${p.start}deg` }] }}>
            {/* The window: the right half of the circle, i.e. the first half turn from 12 o'clock. */}
            <View style={{ position: 'absolute', left: half, width: half, height: size, overflow: 'hidden' }}>
              {/* A full-size box turned about the circle's centre, carrying the left half disc into view. */}
              <View
                style={{ position: 'absolute', left: -half, width: size, height: size, transform: [{ rotate: `${p.sweep}deg` }] }}>
                <View
                  style={{
                    width: half,
                    height: size,
                    backgroundColor: p.color,
                    borderTopLeftRadius: half,
                    borderBottomLeftRadius: half,
                  }}
                />
              </View>
            </View>
          </View>
        ))
      )}
      <View
        style={{
          position: 'absolute',
          top: thickness,
          left: thickness,
          width: size - 2 * thickness,
          height: size - 2 * thickness,
          borderRadius: half - thickness,
          backgroundColor: theme.card,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {children}
      </View>
    </View>
  );
}
