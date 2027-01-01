// Every change to when a post goes out. The scheduler, the dashboard, the REST
// API and the MCP tools all race each other for the same rows, so each change is
// one conditional write: it either finds the post still scheduled or does nothing.

import { db } from "./db";
import { nextAvailableSlot } from "./queue";

export class ScheduleError extends Error {}

/** A time from a request, refused unless it is a real one in the future. */
export function futureDate(raw: unknown, { field = "scheduled_date", offset = false, graceMs = 0 } = {}): Date {
  const text = typeof raw === "string" ? raw.trim() : "";
  // Without an offset the time would silently be read in the server's zone.
  if (offset && !/T\d{2}:\d{2}.*(Z|[+-]\d{2}:?\d{2})$/i.test(text)) {
    throw new ScheduleError(`"${field}" needs a date, time and UTC offset, e.g. 2027-01-15T09:00:00+08:00`);
  }
  const at = new Date(text);
  if (!text || isNaN(at.getTime())) throw new ScheduleError(`"${field}" is not a valid date. Use ISO 8601, e.g. 2027-01-15T09:00:00+08:00`);
  if (at.getTime() <= Date.now() - graceMs) throw new ScheduleError(`"${field}" must be in the future`);
  return at;
}

/** Takes a post for publishing. Only one caller ever gets true for it. */
export async function claimPost(id: string, from: string[], data: { scheduledAt?: Date } = {}): Promise<boolean> {
  const { count } = await db.post.updateMany({
    where: { id, status: { in: from } },
    data: { ...data, status: "publishing" },
  });
  return count === 1;
}

/** False when the post is no longer waiting, e.g. it has just gone out. */
export async function reschedulePost(id: string, at: Date): Promise<boolean> {
  const { count } = await db.post.updateMany({ where: { id, status: "scheduled" }, data: { scheduledAt: at } });
  return count === 1;
}

/** Deletes a post that is still waiting. False when it is no longer waiting. */
export async function cancelScheduled(id: string): Promise<boolean> {
  const { count } = await db.post.deleteMany({ where: { id, status: "scheduled" } });
  return count === 1;
}

// On globalThis because Next bundles routes separately: a module variable would
// give each route its own copy.
const shared = globalThis as unknown as { slotLocks?: Map<string, Promise<unknown>> };
const locks = (shared.slotLocks ??= new Map());

/**
 * Saves something into the profile's next free queue slot. One at a time per
 * profile, so an agent that queues five posts at once fills five slots.
 */
export function intoNextSlot<T>(profileId: string, save: (slot: Date) => Promise<T>): Promise<T> {
  const before = locks.get(profileId) ?? Promise.resolve();
  const run = before.then(() => nextAvailableSlot(profileId)).then(save);
  const settled = run.then(() => {}, () => {});
  locks.set(profileId, settled);
  settled.then(() => { if (locks.get(profileId) === settled) locks.delete(profileId); });
  return run;
}
