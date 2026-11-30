import { usualAssigneesOn, usualDueOn } from '@/lib/schedule';
import type { Household, MealPlan, MealSlot, Routine, RoutinePlan } from '@/lib/types';

/**
 * "Make lunch" and "Cook dinner" are real routines every family has, so cooking can be ticked off
 * on Today and counts towards scores. Like any routine they can have default days and owners (set in
 * the Routines tab); a cook picked on Assign or in the meal planner wins for that day. They start
 * with no days, so until a family sets defaults they're on exactly the days that have a cook.
 */

/** Which meal a routine stands for, or null for an ordinary routine. */
export function mealSlotOf(household: Household, routineId: string): MealSlot | null {
  if (routineId === household.lunch_routine_id) return 'lunch';
  if (routineId === household.dinner_routine_id) return 'dinner';
  return null;
}

/** Who cooks by default on a day: the meal routine's usual owner, when its default days include that day. */
export function defaultCookOn(routine: Routine | undefined, day: Date): string | null {
  if (!routine || !usualDueOn(routine, day)) return null;
  return usualAssigneesOn(routine, day)[0] ?? null;
}

/** Meal routines: a picked cook overrides that day; other days follow their defaults. Other routines pass through. */
export function withMealCooks(routines: Routine[], mealPlans: MealPlan[], household: Household): Routine[] {
  return routines.map((r) => {
    const slot = mealSlotOf(household, r.id);
    if (!slot) return r;
    const plans = new Map<string, RoutinePlan>();
    for (const p of mealPlans) {
      if (p.slot !== slot || !p.cook_id) continue;
      plans.set(p.plan_date, {
        id: p.id,
        routine_id: r.id,
        household_id: r.household_id,
        plan_date: p.plan_date,
        planned: true,
        assignee_id: p.cook_id,
      });
    }
    // The meal plan's cooks replace any Assign changes: for these routines, Assign sets the cook.
    return { ...r, plans };
  });
}
