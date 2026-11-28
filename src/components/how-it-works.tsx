import { type Href, router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card } from '@/components/ui';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const STEPS: { icon: string; tab: string; what: string; href: Href }[] = [
  { icon: '🔁', tab: 'Routines', what: 'What needs doing, and how often', href: '/goals' },
  { icon: '👥', tab: 'Assign', what: 'Who does it, on which day', href: '/plan' },
  { icon: '📊', tab: 'Track', what: 'How the week went, for everyone', href: '/scorecard' },
];

/** How the app fits together in one look: Routines → Assign → Track, then tick things off on Today. */
export function HowItWorks({ onDismiss }: { onDismiss: () => void }) {
  const theme = useTheme();
  return (
    <Card style={{ gap: 12 }}>
      <ThemedText type="smallBold" style={{ fontSize: 16 }}>
        💡 How it works
      </ThemedText>
      <View style={{ gap: 8 }}>
        {STEPS.map((s, i) => (
          <Pressable
            key={s.tab}
            onPress={() => router.push(s.href)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              opacity: pressed ? 0.6 : 1,
            })}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: Radius.md,
                backgroundColor: theme.tintSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <ThemedText style={{ fontSize: 18 }}>{s.icon}</ThemedText>
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="smallBold">
                {i + 1}. {s.tab}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {s.what}
              </ThemedText>
            </View>
            <ThemedText themeColor="textSecondary">›</ThemedText>
          </Pressable>
        ))}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        Then everyone ticks off their part here on Today. Each tab is in the bar at the bottom.
      </ThemedText>
      <Button title="Got it" variant="secondary" onPress={onDismiss} />
    </Card>
  );
}
