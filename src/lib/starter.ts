import { mealSlotOf } from '@/lib/meal-routines';
import { type CategoryTemplate, getTemplate, type RoutineTemplate, templateFor } from '@/lib/suggestions';
import type { Household, Routine, RoutineCategory } from '@/lib/types';

/**
 * Routines the family made themselves. Every new family already has "Plan the week together",
 * "Make lunch" and "Cook dinner", so those don't mean anyone has set the app up yet.
 */
export const userRoutines = (household: Household, routines: Routine[]) =>
  routines.filter((r) => r.id !== household.planning_routine_id && !mealSlotOf(household, r.id));

/** A starter routine: which suggestion it comes from, and a short label for its chip. */
export type StarterPick = { template: string; routine: string; label: string };

/** Common family routines offered right after setup. All shared; every one can be changed later. */
export const STARTER_PICKS: StarterPick[] = [
  { template: 'house', routine: 'Wash dishes', label: '🍽️ Dishes' },
  { template: 'house', routine: 'Take out the trash', label: '🗑️ Trash' },
  { template: 'laundry', routine: 'Run a load of laundry', label: '🧺 Laundry' },
  { template: 'house', routine: 'Vacuum living room', label: '🧹 Vacuum' },
  { template: 'house', routine: 'Clean bathrooms', label: '🚿 Bathrooms' },
  { template: 'meals', routine: 'Grocery shopping', label: '🛒 Groceries' },
  { template: 'kids', routine: 'Drop off at school / daycare', label: '🏫 School drop-off' },
  { template: 'kids', routine: 'Bedtime story', label: '📖 Bedtime story' },
  { template: 'pets', routine: 'Feed the pets', label: '🐶 Feed the pets' },
  { template: 'pets', routine: 'Walk the dog', label: '🦮 Walk the dog' },
  { template: 'together', routine: 'Family dinner together', label: '❤️ Family dinner' },
];

/** Ticked to begin with: things almost every household shares. */
export const STARTER_DEFAULTS = ['Wash dishes', 'Take out the trash', 'Run a load of laundry'];

export type StarterGroup = {
  template: CategoryTemplate;
  /** The family's matching category to add into, or null to create it. */
  categoryId: string | null;
  routines: RoutineTemplate[];
};

/**
 * What to create for the picked routines: grouped by category, reusing a category the family
 * already has (e.g. the "Meals" one every family starts with) instead of making a second one.
 */
export function starterGroups(picked: string[], categories: RoutineCategory[]): StarterGroup[] {
  const groups = new Map<string, StarterGroup>();
  for (const pick of STARTER_PICKS.filter((p) => picked.includes(p.routine))) {
    const template = getTemplate(pick.template);
    const routine = template?.routines.find((r) => r.name === pick.routine);
    if (!template || !routine) continue;
    let group = groups.get(template.key);
    if (!group) {
      const existing = categories.find((c) => c.visibility === 'family' && templateFor(c)?.key === template.key);
      groups.set(template.key, (group = { template, categoryId: existing?.id ?? null, routines: [] }));
    }
    group.routines.push(routine);
  }
  return [...groups.values()];
}
