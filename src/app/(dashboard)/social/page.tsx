import { requireSessionAccount } from "@/lib/session";
import { db } from "@/lib/db";
import { imagesReady } from "@/lib/image-maker";
import { SocialClient } from "./social-client";

export const metadata = { title: "Social marketing" };
export const dynamic = "force-dynamic";

// ?on=2027-01-05 comes from the calendar: that day is filled in.
export default async function SocialPage({ searchParams }: { searchParams: Promise<{ on?: string | string[] }> }) {
  const account = await requireSessionAccount();
  const { on } = await searchParams;
  const [profiles, aiImages] = await Promise.all([
    db.profile.findMany({
      where: { accountId: account.id },
      include: { socialAccounts: true },
      orderBy: { createdAt: "asc" },
    }),
    imagesReady(),
  ]);
  return (
    <SocialClient
      day={typeof on === "string" ? on : undefined}
      aiImages={aiImages}
      isAdmin={account.role === "admin"}
      profiles={profiles.map((p) => ({
        id: p.id,
        name: p.name,
        accounts: p.socialAccounts.map((a) => ({ platform: a.platform, handle: a.handle, status: a.status })),
      }))}
    />
  );
}
