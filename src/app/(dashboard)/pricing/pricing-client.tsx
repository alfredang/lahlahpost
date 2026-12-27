"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LocalDate } from "@/components/LocalDate";
import { CONNECTABLE_PLATFORM_SET } from "@/lib/platforms";
import { FREE_YEAR_PLAN, getPlan, PLANS, PLAN_PRICING, PlanId } from "@/lib/plans";
import { redirectToStripe } from "@/lib/stripe-redirect";

type Subscription = {
  status: string | null;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  hasCustomer: boolean;
};

type Usage = { uploadsUsed: number; uploadsQuota: number; ffmpegUsed: number; ffmpegQuota: number };

export function PricingClient({
  currentPlan,
  freeUntil,
  currentInterval,
  checkoutResult,
  billingConfigured,
  subscription,
  usage,
}: {
  currentPlan: string;
  /** End of the free Professional year, when this account has one. */
  freeUntil: string | null;
  currentInterval: string;
  checkoutResult: string | null;
  billingConfigured: boolean;
  subscription: Subscription;
  usage: Usage;
}) {
  const router = useRouter();
  const [interval, setInterval_] = useState<"monthly" | "yearly">(currentInterval === "yearly" ? "yearly" : "monthly");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Paid plans are entitlements Stripe grants after payment — this only opens
  // checkout. The plan itself changes when the webhook confirms the charge.
  async function subscribe(plan: string) {
    setError(null);
    if (!billingConfigured) {
      setError("Billing is not configured on this deployment — STRIPE_SECRET_KEY is not set.");
      return;
    }
    setBusy(plan);
    try {
      const res = await fetch("/api/internal/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan, interval }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setError(data.error || `Could not start checkout (HTTP ${res.status}).`);
        setBusy(null);
        return;
      }
      redirectToStripe(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reach the billing service.");
      setBusy(null);
    }
  }

  async function downgradeToFree() {
    const msg = subscription.status
      ? "Cancel your subscription? You keep your current plan until the end of the paid period, then move to Free."
      : "Switch to the Free plan?";
    if (!window.confirm(msg)) return;
    setError(null);
    setBusy("free");
    try {
      const res = await fetch("/api/internal/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan: "free" }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || `Could not change plan (HTTP ${res.status}).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reach the billing service.");
    }
    setBusy(null);
    router.refresh();
  }

  async function openPortal() {
    setError(null);
    setBusy("portal");
    try {
      const res = await fetch("/api/internal/billing/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setError(data.error || `Could not open the billing portal (HTTP ${res.status}).`);
        setBusy(null);
        return;
      }
      redirectToStripe(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reach the billing service.");
      setBusy(null);
    }
  }

  const free = PLANS[0];
  const paid = PLANS.slice(1);
  const currentPlanName = freeUntil ? `${FREE_YEAR_PLAN.name}, free` : getPlan(currentPlan).name;
  const networks = CONNECTABLE_PLATFORM_SET.size;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">Choose your plan</h1>
          <p className="mt-1 text-slate-600 dark:text-slate-400">
            Every plan posts to all {networks} networks. Stripe takes the payment, with a 15-day money-back guarantee.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
          {(["monthly", "yearly"] as const).map((i) => (
            <button
              key={i}
              onClick={() => setInterval_(i)}
              aria-pressed={interval === i}
              className={`cursor-pointer rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
                interval === i ? "bg-brand-600 text-white" : "text-slate-700 hover:text-brand-600 dark:text-slate-300"
              }`}
            >
              {i === "yearly" ? "Yearly, save 40%" : "Monthly"}
            </button>
          ))}
        </div>
      </div>

      {freeUntil && (
        <div className="mt-4 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 p-5 text-white">
          <h2 className="text-2xl font-bold">Your first year is free</h2>
          <p className="mt-1 max-w-3xl">
            You have the {FREE_YEAR_PLAN.name} plan free until <strong><LocalDate value={freeUntil} /></strong>:{" "}
            {FREE_YEAR_PLAN.uploadsPerMonth} posts a month, {FREE_YEAR_PLAN.profiles} profiles and{" "}
            {FREE_YEAR_PLAN.team} teammates. Then you move to the Free plan. You won&rsquo;t be charged unless you choose a paid plan.
          </p>
        </div>
      )}
      {checkoutResult === "success" && (
        <div className="mt-6 rounded-xl border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950 p-4 text-sm text-green-800 dark:text-green-300">
          Payment received — thank you. Your plan updates as soon as Stripe confirms the subscription, usually within
          a few seconds. Refresh if the tier below still looks stale.
        </div>
      )}
      {checkoutResult === "cancelled" && (
        <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-4 text-sm text-slate-600 dark:text-slate-300">
          Checkout cancelled — you have not been charged and your plan is unchanged.
        </div>
      )}
      {error && (
        <div className="mt-6 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950 p-4 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {!billingConfigured && (
        <div className="mt-6 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 p-4 text-sm text-amber-800 dark:text-amber-300">
          <strong>Billing is not configured on this deployment.</strong> Paid plans cannot be purchased until
          <code className="mx-1 font-mono text-xs">STRIPE_SECRET_KEY</code> and
          <code className="mx-1 font-mono text-xs">STRIPE_WEBHOOK_SECRET</code> are set.
        </div>
      )}

      {/* Usage on the current plan */}
      <div className="card mt-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Your usage this cycle
              <span className="ml-2 text-sm font-bold text-brand-700 dark:text-brand-300">
                {currentPlanName}
              </span>
            </h2>
            {subscription.cancelAtPeriodEnd && subscription.currentPeriodEnd && (
              <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                Cancels on <LocalDate value={subscription.currentPeriodEnd} /> — you keep this plan until then.
              </p>
            )}
            {!subscription.cancelAtPeriodEnd && subscription.status === "past_due" && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                Payment is past due — update your card to restore your plan.
              </p>
            )}
          </div>
          {subscription.hasCustomer && (
            <button onClick={openPortal} disabled={busy !== null} className="btn-secondary text-sm">
              {busy === "portal" ? "Opening…" : "Manage billing"}
            </button>
          )}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {[
            { label: "Uploads", used: usage.uploadsUsed, quota: usage.uploadsQuota, unit: "" },
            { label: "FFmpeg minutes", used: usage.ffmpegUsed, quota: usage.ffmpegQuota, unit: " min" },
          ].map((m) => {
            const pct = m.quota > 0 ? Math.min(100, (m.used / m.quota) * 100) : 0;
            const atLimit = m.used >= m.quota;
            return (
              <div key={m.label}>
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span>{m.label}</span>
                  <span>
                    {m.used.toLocaleString(undefined, { maximumFractionDigits: 1 })} / {m.quota.toLocaleString()}
                    {m.unit}
                  </span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${atLimit ? "bg-red-500" : "bg-brand-500"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Free plan bar */}
      <div className="card mt-4 flex flex-wrap items-center justify-between gap-4 p-5">
        <span className="flex items-center gap-3">
          <span>
                        <span className="text-xl font-extrabold text-slate-900 dark:text-white">Free</span>
          </span>
        </span>
        {[["1", "profile"], [String(free.uploadsPerMonth), "uploads / month"], [String(networks), "platforms"]].map(([v, label]) => (
          <span key={label} className="text-center">
            <span className="block text-2xl font-extrabold text-brand-600 dark:text-brand-400">{v}</span>
            <span className="text-xs text-slate-600 dark:text-slate-400">{label}</span>
          </span>
        ))}
        {currentPlan !== "free" ? (
          <button onClick={downgradeToFree} disabled={busy !== null} className="btn-secondary text-sm">
            {busy === "free" ? "Cancelling…" : subscription.status ? "Cancel subscription" : "Downgrade"}
          </button>
        ) : (
          <span className="text-sm font-semibold text-green-700 dark:text-green-400">{freeUntil ? "After your free year" : "Your plan"}</span>
        )}
      </div>

      <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {paid.map((plan) => {
          const pricing = PLAN_PRICING[plan.id as PlanId];
          const monthly = interval === "yearly" ? Math.round(pricing.annualTotal / 12) : pricing.monthly;
          const included = Boolean(freeUntil) && plan.monthly <= FREE_YEAR_PLAN.monthly;
          const isCurrent = freeUntil ? plan.id === FREE_YEAR_PLAN.id : currentPlan === plan.id;
          return (
            <div
              key={plan.id}
              className={`relative card p-5 ${plan.popular ? "border-2 border-brand-500" : ""}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">{plan.name}</h2>
              </div>
              <p className="mt-2 min-h-[60px] text-sm text-slate-600 dark:text-slate-400">{plan.blurb}</p>
              <p className="mt-4 flex flex-wrap items-baseline justify-between gap-x-2">
                <span>
                <span className="align-top text-lg text-slate-400">$</span>
                <span className="text-5xl font-extrabold text-slate-900 dark:text-white">{monthly}</span>
                <span className="text-sm text-slate-400"> / month</span>
                </span>
                {isCurrent ? (
                  <span className="text-sm font-semibold text-green-700 dark:text-green-400">Your plan</span>
                ) : plan.popular ? (
                  <span className="text-sm font-semibold text-brand-600 dark:text-brand-400">Most popular</span>
                ) : null}
              </p>
              {interval === "yearly" && (
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  ${pricing.annualTotal} billed annually{" "}
                  <span className="font-semibold text-green-600 dark:text-green-400">
                    Save ${pricing.saveYr}/yr
                  </span>
                </p>
              )}
              <button
                onClick={() => subscribe(plan.id)}
                disabled={isCurrent || included || busy !== null || !billingConfigured}
                className={`${plan.popular ? "btn-primary" : "btn-secondary"} mt-5 w-full py-2.5`}
              >
                {included
                  ? isCurrent ? "Free for your first year" : "Covered by your free year"
                  : isCurrent
                  ? "Current plan"
                  : busy === plan.id
                    ? "Opening checkout…"
                    : subscription.status
                      ? "Change plan"
                      : "Subscribe"}
              </button>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                <li><strong className="text-brand-600 dark:text-brand-400 text-lg">{plan.profiles}</strong> profiles</li>
                <li>{plan.uploadsPerMonth.toLocaleString()} uploads / month</li>
                <li>{plan.ffmpegMinutes.toLocaleString()} FFmpeg minutes</li>
                <li>{plan.team > 0 ? `${plan.team} team seats` : "No team seats"}</li>
                <li>All {networks} platforms</li>
                <li>Analytics, scheduling &amp; pipelines</li>
              </ul>
              <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">Each profile links 1 account per platform</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
