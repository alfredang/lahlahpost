export type PlanId = "free" | "basic" | "professional" | "advanced" | "business";

export interface Plan {
  id: PlanId;
  name: string;
  monthly: number; // USD per month
  yearly: number; // USD per month billed annually
  profiles: number;
  uploadsPerMonth: number;
  ffmpegMinutes: number;
  team: number; // seats beyond owner
  blurb: string;
  popular?: boolean;
}

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    monthly: 0,
    yearly: 0,
    profiles: 1,
    uploadsPerMonth: 10,
    ffmpegMinutes: 30,
    team: 0,
    blurb: "Try the API with 10 uploads a month.",
  },
  {
    id: "basic",
    name: "Basic",
    monthly: 15,
    yearly: 15, // $15/mo, $180 billed annually
    profiles: 5,
    uploadsPerMonth: 100,
    ffmpegMinutes: 300,
    team: 0,
    blurb: "For individuals who want a simple way to publish to multiple platforms.",
  },
  {
    id: "professional",
    name: "Professional",
    monthly: 30,
    yearly: 30,
    profiles: 25,
    uploadsPerMonth: 500,
    ffmpegMinutes: 1000,
    team: 3,
    blurb: "For creators and freelancers who post regularly and need more flexibility.",
    popular: true,
  },
  {
    id: "advanced",
    name: "Advanced",
    monthly: 118,
    yearly: 118,
    profiles: 75,
    uploadsPerMonth: 2000,
    ffmpegMinutes: 3000,
    team: 10,
    blurb: "For startups and marketing teams managing multiple social accounts.",
  },
  {
    id: "business",
    name: "Business",
    monthly: 350,
    yearly: 350,
    profiles: 225,
    uploadsPerMonth: 10000,
    ffmpegMinutes: 10000,
    team: 25,
    blurb: "Scalable plan for companies with flexible pricing for additional profiles.",
  },
];

export const PLAN_PRICING: Record<PlanId, { monthly: number; annualTotal: number; saveYr: number }> = {
  free: { monthly: 0, annualTotal: 0, saveYr: 0 },
  basic: { monthly: 15, annualTotal: 180, saveYr: 90 },
  professional: { monthly: 30, annualTotal: 360, saveYr: 180 },
  advanced: { monthly: 118, annualTotal: 1411, saveYr: 353 },
  business: { monthly: 350, annualTotal: 4205, saveYr: 1051 },
};

export function getPlan(id: string): Plan {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
}

// ── Free for one year ────────────────────────────────────────────────────────
// Accounts that don't pay get the Professional plan for 12 months: from sign-up,
// or from the day the offer began for accounts that were already here. Nothing
// is stored and no card is involved, so afterwards they are simply on Free.
// `account.plan` stays what Stripe says; ask planFor() what an account may do.
export const FREE_YEAR_PLAN: Plan = getPlan("professional");
const FREE_YEAR_BEGAN = new Date("2026-12-28T00:00:00+08:00");

type PlanHolder = { plan: string; createdAt: Date };

/** When the free year ends, or null when it doesn't apply or is over. */
export function freeYearEnds(account: PlanHolder, now = new Date()): Date | null {
  if (getPlan(account.plan).id !== "free") return null;
  const ends = new Date(Math.max(account.createdAt.getTime(), FREE_YEAR_BEGAN.getTime()));
  ends.setUTCFullYear(ends.getUTCFullYear() + 1);
  return ends > now ? ends : null;
}

/** The plan whose limits apply to this account today. */
export const planFor = (account: PlanHolder, now?: Date): Plan =>
  freeYearEnds(account, now) ? FREE_YEAR_PLAN : getPlan(account.plan);
