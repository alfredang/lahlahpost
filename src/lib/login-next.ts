// Where to go after signing in. Only the OAuth consent page and the pages named
// here are accepted, so the parameter can't bounce someone to another site.

export const HOME = "/video";
const PAGES = ["/social"];
export const NEXT_COOKIE = "sp_next";

export function safeNext(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  if (PAGES.includes(raw)) return raw;
  return raw.startsWith("/oauth/authorize?") && raw.length < 4000 ? raw : null;
}

/** For sign-in methods that leave the site and come back (Google, the magic link). */
export const nextCookieOptions = { httpOnly: true, sameSite: "lax" as const, path: "/", maxAge: 15 * 60 };
