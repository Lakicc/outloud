import { oldKey } from "./saved";

/** Local storage key for preferences. Shared by the app and the boot script. */
export const PREFS_KEY = "outloud.prefs.v1";

/**
 * Inline script that sets the app theme before first paint, so dark mode does not flash.
 * The app is light unless dark was picked in the menu; keep in sync with prefs.ts.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem("${PREFS_KEY}")||localStorage.getItem("${oldKey(PREFS_KEY)}")||"{}");document.documentElement.dataset.appTheme=p.theme==="dark"?"dark":"light"}catch(e){}})()`;
