"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { onThemeChange, savedTheme, saveTheme, Theme, THEMES } from "@/lib/theme";

const LOOK: Record<Theme, { label: string; icon: string }> = {
  light: { label: "Light", icon: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" },
  dark: { label: "Dark", icon: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" },
  system: { label: "System", icon: "M4 4h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM8 20h8M12 16v4" },
};

function Icon({ theme }: { theme: Theme }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={LOOK[theme].icon} />
    </svg>
  );
}

/** Light, dark or the device's own setting. `up` opens the menu above the button. */
export function ThemeToggle({ up = false }: { up?: boolean }) {
  const theme = useSyncExternalStore<Theme>(onThemeChange, savedTheme, () => "light");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={`Theme: ${LOOK[theme].label}`}
        aria-expanded={open}
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
      >
        <Icon theme={theme} />
      </button>
      {open && (
        <div
          role="radiogroup"
          aria-label="Theme"
          className={`absolute right-0 z-50 w-36 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-white/10 dark:bg-slate-900 ${up ? "bottom-11" : "top-11"}`}
        >
          {THEMES.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={theme === t}
              onClick={() => { saveTheme(t); setOpen(false); }}
              className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                theme === t
                  ? "bg-brand-500/10 text-brand-700 dark:text-brand-300"
                  : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/5"
              }`}
            >
              <Icon theme={t} /> {LOOK[t].label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
