"use client";

import { useHydrated } from "@/lib/use-hydrated";

/** A date in the visitor's own format and time zone, month in words so 3/4 is never a guess. */
export function LocalDate({ value }: { value: string }) {
  const hydrated = useHydrated();
  return <time dateTime={value}>{hydrated ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : ""}</time>;
}
