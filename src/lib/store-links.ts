/** Where to get the app. The ids match app.json (Android package) and App Store Connect. */
export const APP_STORE_URL = 'https://apps.apple.com/app/id6827813321';
const ANDROID_PACKAGE = 'com.ehsanjafarzadeh.whoseturn';
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;

/** This platform's store page. */
export const storeUrl = (os: string) => (os === 'ios' ? APP_STORE_URL : PLAY_STORE_URL);

/** Straight to writing a review: the App Store's review sheet, or the Play Store app's own page. */
export const rateUrl = (os: string) =>
  os === 'ios' ? `${APP_STORE_URL}?action=write-review` : `market://details?id=${ANDROID_PACKAGE}`;

/** The text sent with an invite: what to do, the code, and where to download the app. */
export const inviteMessage = (householdName: string, code: string) =>
  [
    `Join "${householdName}" on WhoseTurn: open the app, sign in, choose "Join with code" and enter ${code} (valid for 7 days).`,
    '',
    "Don't have the app yet?",
    `iPhone: ${APP_STORE_URL}`,
    `Android: ${PLAY_STORE_URL}`,
  ].join('\n');
