// Light, dark or system. Light until the visitor picks something else.
// The key is versioned so choices saved while dark was the default don't carry over.

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

const KEY = "sp-theme-v2";
const CHANGED = "sp-theme";

/** Runs in <head> before the first paint, then follows the device and other tabs. */
export const THEME_SCRIPT = `(function(){var m=matchMedia("(prefers-color-scheme: dark)");function a(){var t=null;try{t=localStorage.getItem("${KEY}")}catch(e){}document.documentElement.classList.toggle("dark",t==="dark"||(t==="system"&&m.matches))}a();m.addEventListener("change",a);addEventListener("storage",a);addEventListener("${CHANGED}",a)})();`;

export function savedTheme(): Theme {
  try {
    const t = localStorage.getItem(KEY);
    return THEMES.find((x) => x === t) ?? "light";
  } catch {
    return "light";
  }
}

export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* storage is blocked: the page stays light */
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function onThemeChange(run: () => void): () => void {
  window.addEventListener(CHANGED, run);
  window.addEventListener("storage", run);
  return () => {
    window.removeEventListener(CHANGED, run);
    window.removeEventListener("storage", run);
  };
}
