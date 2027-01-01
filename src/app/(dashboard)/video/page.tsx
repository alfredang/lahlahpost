import { requireSessionAccount } from "@/lib/session";
import { db } from "@/lib/db";
import { VideoClient } from "./video-client";

export const metadata = { title: "Post a video" };
export const dynamic = "force-dynamic";

// ?on=2027-01-05 comes from the calendar: that day is filled in.
export default async function VideoPage({ searchParams }: { searchParams: Promise<{ on?: string | string[] }> }) {
  const account = await requireSessionAccount();
  const { on } = await searchParams;
  const profiles = await db.profile.findMany({
    where: { accountId: account.id },
    include: { socialAccounts: true },
    orderBy: { createdAt: "asc" },
  });
  return (
    <VideoClient
      day={typeof on === "string" ? on : undefined}
      profiles={profiles.map((p) => ({
        id: p.id,
        name: p.name,
        accounts: p.socialAccounts.map((a) => ({ platform: a.platform, handle: a.handle, status: a.status })),
      }))}
    />
  );
}
