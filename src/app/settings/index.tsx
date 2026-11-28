import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, Pressable, Share, View } from 'react-native';

import { createInvite, removeMember, setPlanningDay, updateHousehold, updateProfile } from '@/api/household';
import { ReminderSettings } from '@/components/reminder-settings';
import { ThemedText } from '@/components/themed-text';
import { Avatar, Button, Card, Dropdown, Field, Screen, SectionTitle, styles } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { deleteAccount, signOut } from '@/lib/auth';
import { confirmAsync, showAlert } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { PLANNING_DAY_NAMES, planningDayOf } from '@/lib/planning';
import { refreshReminders } from '@/lib/reminders';
import { inviteMessage, rateUrl, storeUrl } from '@/lib/store-links';
import type { Member } from '@/lib/types';
import { useHousehold } from '@/providers/household-provider';

const FEEDBACK_URL = 'https://forms.gle/ouMvjmui6T5MBDse9';

export default function SettingsScreen() {
  const theme = useTheme();
  const { household, members, memberById, userId } = useHousehold();
  const me = memberById.get(userId);
  const isOwner = me?.role === 'owner';
  const [householdName, setHouseholdName] = useState(household.name);
  const [displayName, setDisplayName] = useState(me?.profile.display_name ?? '');
  const [busy, setBusy] = useState<'invite' | 'save' | null>(null);

  const invite = async () => {
    setBusy('invite');
    try {
      const code = await createInvite(household.id);
      await Share.share({ message: inviteMessage(household.name, code) });
    } catch (e) {
      showAlert('Could not create invite', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (m: Member) => {
    const ok = await confirmAsync(
      `Remove ${m.profile.display_name}?`,
      'They lose access to the family routines and to-dos, and are taken off everything assigned to them. You can invite them again later.',
      'Remove',
    );
    if (!ok) return;
    try {
      await removeMember(household.id, m.user_id);
    } catch (e) {
      showAlert('Could not remove', errorMessage(e));
    }
  };

  const changePlanningDay = (day: number) =>
    setPlanningDay(household.id, day)
      .then(() => refreshReminders(day))
      .catch((e) =>
      showAlert(
        'Could not save',
        errorMessage(e).includes('set_planning_day')
          ? 'This needs a quick database update. Run supabase/migrations/20261027000000_planning_day.sql in the Supabase SQL Editor, then try again.'
          : errorMessage(e),
      ),
    );

  const removeAccount = async () => {
    const ok = await confirmAsync(
      'Delete your account?',
      'This can’t be undone. Your personal routines and to-dos are deleted. Shared family routines, to-dos and meals stay with your family, and if you are the last member, the household is deleted too.',
      'Delete account',
    );
    if (!ok) return;
    try {
      await deleteAccount();
    } catch (e) {
      showAlert('Could not delete your account', errorMessage(e));
    }
  };

  const save = async () => {
    setBusy('save');
    try {
      await updateProfile(userId, { display_name: displayName.trim() });
      if (householdName.trim() && householdName.trim() !== household.name) {
        await updateHousehold(household.id, { name: householdName.trim() });
      }
      showAlert('Saved');
    } catch (e) {
      showAlert('Could not save', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Settings' }} />
      <Screen>
        <SectionTitle>AI assistant</SectionTitle>
        <Button title="Connect to Claude" variant="secondary" onPress={() => router.push('/settings/ai')} />

        <SectionTitle>Profile</SectionTitle>
        <Card style={{ gap: 16 }}>
          <Field label="Household name" value={householdName} onChangeText={setHouseholdName} />
          <Field label="Your name" value={displayName} onChangeText={setDisplayName} />
          <Button title="Save" onPress={save} loading={busy === 'save'} disabled={!displayName.trim()} />
        </Card>

        <SectionTitle>Family</SectionTitle>
        <Card>
          {members.map((m) => (
            <View key={m.user_id} style={[styles.row, { paddingVertical: 4 }]}>
              <Avatar profile={m.profile} size={36} />
              <View style={{ flex: 1 }}>
                <ThemedText>
                  {m.profile.display_name}
                  {m.user_id === userId ? ' (you)' : ''}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {m.role === 'owner' ? 'Owner' : 'Member'}
                </ThemedText>
              </View>
              {isOwner && m.user_id !== userId && (
                <Pressable onPress={() => remove(m)} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                  <ThemedText type="small" style={{ color: theme.danger, fontWeight: 700 }}>
                    Remove
                  </ThemedText>
                </Pressable>
              )}
            </View>
          ))}
          <Button title="Invite a family member" variant="secondary" onPress={invite} loading={busy === 'invite'} />
          <Pressable onPress={() => router.push('/join-family')} hitSlop={8} style={{ alignSelf: 'center', paddingTop: 4 }}>
            <ThemedText type="small" themeColor="tint" style={{ fontWeight: 700 }}>
              Join another family with a code
            </ThemedText>
          </Pressable>
        </Card>

        <SectionTitle>Planning day</SectionTitle>
        <Card>
          <Dropdown options={PLANNING_DAY_NAMES} value={planningDayOf(household)} onChange={changePlanningDay} />
          <ThemedText type="small" themeColor="textSecondary">
            That day, everyone gets a ⛵ Plan the week together task on Today.
          </ThemedText>
        </Card>

        <SectionTitle>Reminders</SectionTitle>
        <ReminderSettings planningDay={planningDayOf(household)} />

        <SectionTitle>Help make WhoseTurn better</SectionTitle>
        <Card>
          <ThemedText type="small" themeColor="textSecondary">
            Tell the developer what works, what doesn’t, or what you’d like next. Only the developer sees it.
          </ThemedText>
          <Button title="Send private feedback" variant="secondary" onPress={() => Linking.openURL(FEEDBACK_URL)} />
          {/* Ratings are for the store apps; the web app has no store page to rate. */}
          {Platform.OS !== 'web' && (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                Enjoying it? A rating helps other families find WhoseTurn.
              </ThemedText>
              <Button
                title={`⭐ Rate WhoseTurn on ${Platform.OS === 'ios' ? 'the App Store' : 'Google Play'}`}
                onPress={() => Linking.openURL(rateUrl(Platform.OS)).catch(() => Linking.openURL(storeUrl(Platform.OS)))}
              />
            </>
          )}
        </Card>

        <SectionTitle>Account</SectionTitle>
        <Button title="Sign out" variant="secondary" onPress={signOut} />
        <Button title="Delete my account" variant="danger" onPress={removeAccount} />
        <Pressable onPress={() => router.push('/settings/privacy')} hitSlop={8} style={{ alignSelf: 'center' }}>
          <ThemedText type="small" themeColor="textSecondary" style={{ textDecorationLine: 'underline' }}>
            Privacy policy
          </ThemedText>
        </Pressable>
      </Screen>
    </>
  );
}
