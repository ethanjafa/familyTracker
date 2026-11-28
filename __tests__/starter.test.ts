import { getTemplate } from '@/lib/suggestions';
import { STARTER_DEFAULTS, STARTER_PICKS, starterGroups, userRoutines } from '@/lib/starter';
import { APP_STORE_URL, inviteMessage, PLAY_STORE_URL, rateUrl, storeUrl } from '@/lib/store-links';
import type { Household } from '@/lib/types';

import { category, routine } from './factories';

const household = {
  id: 'h1',
  planning_routine_id: 'r-plan',
  lunch_routine_id: 'r-lunch',
  dinner_routine_id: 'r-dinner',
} as Household;

describe('userRoutines', () => {
  it('leaves out the routines every family starts with', () => {
    const routines = ['r-plan', 'r-lunch', 'r-dinner', 'r-dishes'].map((id) => routine({ id }));
    expect(userRoutines(household, routines).map((r) => r.id)).toEqual(['r-dishes']);
  });
});

describe('starter picks', () => {
  it('each comes from a real suggestion, so it gets sensible days', () => {
    for (const p of STARTER_PICKS) {
      expect(getTemplate(p.template)?.routines.some((r) => r.name === p.routine)).toBe(true);
    }
    expect(STARTER_DEFAULTS.every((d) => STARTER_PICKS.some((p) => p.routine === d))).toBe(true);
  });

  it('groups picks by category and creates the categories the family lacks', () => {
    const groups = starterGroups(['Wash dishes', 'Take out the trash', 'Run a load of laundry'], []);
    expect(groups.map((g) => [g.template.key, g.categoryId, g.routines.map((r) => r.name)])).toEqual([
      ['house', null, ['Wash dishes', 'Take out the trash']],
      ['laundry', null, ['Run a load of laundry']],
    ]);
    expect(groups[0].routines[0].schedule).toEqual({ type: 'daily' });
  });

  it('adds into a matching family category instead of making a second one', () => {
    const meals = category({ id: 'c-meals', name: 'Meals', icon: '🍽️' });
    const mine = category({ id: 'c-mine', name: 'House', visibility: 'personal' });
    const groups = starterGroups(['Grocery shopping', 'Wash dishes'], [meals, mine]);
    expect(groups.map((g) => [g.template.key, g.categoryId])).toEqual([
      ['house', null], // a personal "House" category isn't the family's
      ['meals', 'c-meals'],
    ]);
  });

  it('makes nothing when nothing is picked', () => {
    expect(starterGroups([], [])).toEqual([]);
  });
});

describe('inviteMessage', () => {
  it('has the code and both store links', () => {
    const text = inviteMessage('The Smiths', 'AB12CD');
    expect(text).toContain('"The Smiths"');
    expect(text).toContain('AB12CD');
    expect(text).toContain(APP_STORE_URL);
    expect(text).toContain(PLAY_STORE_URL);
  });
});

describe('rating links', () => {
  it('opens the review sheet on iPhone and the Play Store app on Android', () => {
    expect(rateUrl('ios')).toBe(`${APP_STORE_URL}?action=write-review`);
    expect(rateUrl('android')).toBe('market://details?id=com.ehsanjafarzadeh.whoseturn');
    expect(storeUrl('android')).toBe(PLAY_STORE_URL);
  });
});
