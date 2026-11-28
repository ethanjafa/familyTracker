/** Where to get the app. The ids match app.json (Android package) and App Store Connect. */
export const APP_STORE_URL = 'https://apps.apple.com/app/id6827813321';
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.ehsanjafarzadeh.whoseturn';

/** The text sent with an invite: what to do, the code, and where to download the app. */
export const inviteMessage = (householdName: string, code: string) =>
  [
    `Join "${householdName}" on WhoseTurn: open the app, sign in, choose "Join with code" and enter ${code} (valid for 7 days).`,
    '',
    "Don't have the app yet?",
    `iPhone: ${APP_STORE_URL}`,
    `Android: ${PLAY_STORE_URL}`,
  ].join('\n');
