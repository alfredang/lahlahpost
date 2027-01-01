"use client";

import { useEffect, useRef } from "react";

/**
 * A modal panel: down the right-hand side, or a small one in the middle. Built on
 * <dialog>, so the browser traps focus, closes it on Escape and returns focus.
 */
export function Sheet({ label, side = false, onClose, children }: { label: string; side?: boolean; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      className={`anim-reveal bg-white text-slate-900 shadow-2xl backdrop:bg-slate-950/45 dark:bg-slate-900 dark:text-white ${
        side ? "my-0 ml-auto mr-0 h-dvh max-h-none w-full max-w-md" : "m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl"
      }`}
    >
      <div className={`relative p-5 sm:p-6 ${side ? "flex min-h-full flex-col" : ""}`}>
        <button
          type="button"
          aria-label="Close"
          onClick={() => ref.current?.close()}
          className="absolute right-4 top-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        {children}
      </div>
    </dialog>
  );
}
