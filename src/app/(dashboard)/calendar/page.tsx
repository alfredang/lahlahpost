import { requireSessionAccount } from "@/lib/session";
import { db } from "@/lib/db";
import { CalendarClient } from "./calendar-client";

export const metadata = { title: "Calendar" };
export const dynamic = "force-dynamic";

// ?post=<request id> opens that post, e.g. straight after scheduling it.
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ post?: string | string[] }> }) {
  const account = await requireSessionAccount();
  const { post: opened } = await searchParams;
  const posts = await db.post.findMany({
    where: {
      profile: { accountId: account.id },
      status: { in: ["scheduled", "publishing", "published", "partial", "failed"] },
    },
    include: { targets: true, profile: true },
    orderBy: { createdAt: "desc" },
    take: 400,
  });

  return (
    <CalendarClient
      weekStart={account.calendarWeekStart}
      opened={posts.find((p) => p.requestId === opened)?.requestId ?? null}
      events={posts.map((p) => ({
        id: p.requestId,
        title: p.title || p.description.slice(0, 40) || "(untitled)",
        // When it really went out, once it has.
        date: (p.targets.find((t) => t.publishedAt)?.publishedAt ?? p.scheduledAt ?? p.createdAt).toISOString(),
        status: p.status,
        profile: p.profile.name,
        platforms: p.targets.map((t) => t.platform),
      }))}
      profiles={[...new Set(posts.map((p) => p.profile.name))]}
    />
  );
}
