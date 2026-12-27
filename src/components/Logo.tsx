import Link from "next/link";

/** The app icon: an ember paper plane in a ring. Same drawing as app/icon.svg. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="100 100 824 824" className="shrink-0" aria-hidden>
      <circle cx="512" cy="512" r="364" fill="#fff" stroke="#e8743b" strokeWidth="52" />
      <g transform="translate(284 284) scale(19)" fill="none" stroke="#1c1b19" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 2 15 22l-4-9-9-4Z" fill="#e8743b" />
        <path d="M22 2 11 13" />
      </g>
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 shrink-0">
      <LogoMark />
      <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
        LahLah <span className="text-brand-600 dark:text-brand-400">Post</span>
      </span>
    </Link>
  );
}
