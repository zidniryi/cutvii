/** Android's WebView and file system behave differently from the desktop ones in a few places. */
export const IS_ANDROID = navigator.userAgent.includes("Android");

/** A phone held either way (the `phone:` class variant in index.css is the same). */
export const PHONE_QUERY = "(max-width: 639px), ((max-height: 500px) and (max-width: 1023px))";
