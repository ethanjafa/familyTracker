import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { addStarterRoutines } from '@/api/routines';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Chip, styles } from '@/components/ui';
import { showAlert } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { STARTER_DEFAULTS, STARTER_PICKS, starterGroups } from '@/lib/starter';
import type { RoutineCategory } from '@/lib/types';

/**
 * Shown on Today while the family has no routines of its own: tap a few common ones and they're
 * set up straight away, so a new family has a working week in seconds instead of an empty app.
 */
export function StarterRoutines({
  householdId,
  categories,
  onDismiss,
}: {
  householdId: string;
  categories: RoutineCategory[];
  onDismiss: () => void;
}) {
  const [picked, setPicked] = useState<string[]>(STARTER_DEFAULTS);
  const [busy, setBusy] = useState(false);

  const toggle = (name: string) => setPicked((p) => (p.includes(name) ? p.filter((x) => x !== name) : [...p, name]));
  const add = async () => {
    setBusy(true);
    try {
      await addStarterRoutines(householdId, starterGroups(picked, categories));
      // Nothing more to do: once the routines exist, this card goes away by itself.
    } catch (e) {
      showAlert('Could not add', errorMessage(e));
      setBusy(false);
    }
  };
  const own = () => {
    onDismiss();
    router.push('/create');
  };

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ gap: 4 }}>
        <ThemedText type="smallBold" style={{ fontSize: 16 }}>
          👋 What does your family do every week?
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Tap the ones that fit. They&apos;re added as shared routines, and you can change days, owners and names any
          time.
        </ThemedText>
      </View>
      <View style={styles.wrap}>
        {STARTER_PICKS.map((p) => (
          <Chip key={p.routine} label={p.label} selected={picked.includes(p.routine)} onPress={() => toggle(p.routine)} />
        ))}
      </View>
      <Button
        title={picked.length ? `Add ${picked.length} routine${picked.length === 1 ? '' : 's'}` : 'Pick a few above'}
        onPress={add}
        loading={busy}
        disabled={!picked.length}
      />
      <Button title="I'll add my own" variant="secondary" onPress={own} />
    </Card>
  );
}
