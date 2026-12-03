import { oldKey } from "./saved";

/** Local storage key for preferences. Shared by the app and the boot script. */
export const PREFS_KEY = "outloud.prefs.v1";

/** The app starts light. Dark, or following the system, is a choice in the menu. */
export const DEFAULT_THEME = "light";

/**
 * Inline script that sets the app theme before first paint, so dark mode does not flash.
 * Keep the logic in sync with `resolveTheme` in prefs.ts.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem("${PREFS_KEY}")||localStorage.getItem("${oldKey(PREFS_KEY)}")||"{}");var t=p.theme;if(!t||(t==="system"&&!p.themeChosen))t="${DEFAULT_THEME}";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.appTheme=d?"dark":"light"}catch(e){}})()`;
