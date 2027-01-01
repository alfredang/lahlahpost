import { db } from "./db";
import { inFlight, publishPipelineItem, publishPost } from "./publish";
import { computeSlots } from "./queue";
import { syncAllAnalytics } from "./analytics-sync";

// One scheduler tick: publish due posts and run due pipeline slots. A video can
// take minutes, so ticks overlap; whatever a tick publishes it claims first.
export async function schedulerTick() {
  const now = new Date();

  // 1. Due scheduled posts, including any that fell due while the site was down.
  const due = await db.post.findMany({
    where: { status: "scheduled", scheduledAt: { lte: now } },
    orderBy: { scheduledAt: "asc" },
    select: { id: true },
  });
  for (const p of due) {
    try {
      // Checks the time again: the post may have been moved since the query.
      const { count } = await db.post.updateMany({
        where: { id: p.id, status: "scheduled", scheduledAt: { lte: new Date() } },
        data: { status: "publishing" },
      });
      if (count === 1) await publishPost(p.id);
    } catch (e) {
      console.error("[scheduler] publish failed", e);
    }
  }

  // 2. Active pipelines — publish next pending item when a slot has passed since lastRun
  const pipelines = await db.pipeline.findMany({
    where: { status: "active" },
    include: { items: { where: { status: "pending" }, orderBy: { order: "asc" }, take: 1 } },
  });
  for (const pipe of pipelines) {
    if (pipe.items.length === 0) {
      if (pipe.loop) {
        await db.pipelineItem.updateMany({
          where: { pipelineId: pipe.id },
          data: { status: "pending", publishedAt: null },
        });
      }
      continue;
    }
    const config = {
      timezone: pipe.timezone,
      activeDays: JSON.parse(pipe.activeDays) as string[],
      slotTimes: JSON.parse(pipe.slotTimes) as string[],
      maxPerSlot: 1,
    };
    const since = pipe.lastRunAt ?? pipe.createdAt;
    const [nextSlot] = computeSlots(config, since, 1);
    if (!nextSlot || nextSlot > now) continue;

    // The slot goes to whichever tick moves lastRunAt first.
    const slot = await db.pipeline.updateMany({
      where: { id: pipe.id, status: "active", lastRunAt: pipe.lastRunAt },
      data: { lastRunAt: now },
    });
    if (slot.count === 0) continue;
    await publishPipelineItem(pipe, pipe.items[0]).catch((e) => console.error("[scheduler] pipeline publish failed", e));
  }

  // 3. Posts an earlier run of the site never finished. A new version starts
  // before the old one stops, so give the old one time to end its own work.
  if (process.uptime() * 1000 > HANDOVER_MS) await recoverInterrupted();
}

const HANDOVER_MS = 2 * 60_000;
// Older than this, and nobody expects the post to appear any more.
const RESUME_WITHIN_MS = 24 * 60 * 60_000;

let suspects = new Set<string>();
let recovering = false;

/**
 * Finishes posts that a restart cut off. Networks not yet reached are sent now.
 * One that was mid-send might be live already, so it is never sent again on its
 * own: it is marked failed with the reason, and a person decides.
 */
export async function recoverInterrupted() {
  if (recovering) return;
  recovering = true;
  try {
    const open = await db.post.findMany({ where: { status: "publishing" }, select: { id: true, scheduledAt: true, createdAt: true } });
    const idle = open.filter((p) => !inFlight.has(p.id));
    // Idle twice running, because a new post is idle for a moment before it starts.
    const stuck = idle.filter((p) => suspects.has(p.id));
    suspects = new Set(idle.map((p) => p.id));
    for (const p of stuck) {
      if (inFlight.has(p.id)) continue;
      await db.postTarget.updateMany({
        where: { postId: p.id, status: "publishing" },
        data: { status: "failed", error: "The site restarted while this was being sent, so it may already be live. Check the channel before you retry." },
      });
      if (Date.now() - (p.scheduledAt ?? p.createdAt).getTime() > RESUME_WITHIN_MS) {
        await db.postTarget.updateMany({
          where: { postId: p.id, status: "pending" },
          data: { status: "failed", error: "The site restarted before this was sent. Retry it if you still want it to go out." },
        });
      }
      await publishPost(p.id).catch((e) => console.error("[scheduler] resume failed", e));
    }
  } finally {
    recovering = false;
  }
}

// Analytics is polled on its own, much slower cadence — platform insight
// endpoints are heavily rate-limited and the numbers only move daily.
const ANALYTICS_INTERVAL_MS = 6 * 60 * 60 * 1000;

let lastAnalyticsRun = 0;

export async function analyticsTick(force = false) {
  if (!force && Date.now() - lastAnalyticsRun < ANALYTICS_INTERVAL_MS) return;
  lastAnalyticsRun = Date.now();
  const report = await syncAllAnalytics();
  if (report.accountsChecked > 0) {
    console.log(
      `[analytics] checked ${report.accountsChecked} account(s), ` +
        `${report.snapshotsWritten} snapshot(s), ${report.postMetricsWritten} post metric(s)`
    );
  }
}

let started = false;

export function startScheduler() {
  if (started) return;
  started = true;
  console.log("[scheduler] started (30s publish interval, 6h analytics interval)");
  setInterval(() => {
    schedulerTick().catch((e) => console.error("[scheduler] tick error", e));
    analyticsTick().catch((e) => console.error("[analytics] tick error", e));
  }, 30000);
  schedulerTick().catch(() => {});
  analyticsTick().catch((e) => console.error("[analytics] initial sync error", e));
}
