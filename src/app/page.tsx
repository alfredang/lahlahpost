import Link from "next/link";
import { ChatMascot } from "@/components/ChatMascot";
import { PublicHeader } from "@/components/PublicHeader";
import { Footer } from "@/components/Footer";
import { Mascot } from "@/components/Mascot";
import { McpConnect } from "@/components/McpConnect";
import { PlatformIcon } from "@/components/PlatformIcon";
import { CONNECTABLE_PLATFORM_SET, PLATFORMS } from "@/lib/platforms";
import { FREE_YEAR_PLAN, PLANS } from "@/lib/plans";
import { SITE_URL } from "@/lib/base-url";
import { getSessionAccountId } from "@/lib/session";
import { LahLahSuite } from "@/components/LahLahSuite";
import { ClipStage } from "./clip-stage";
import { WeekStage } from "./week-stage";
import { CurlTabs } from "./landing-curl-tabs";

const NETWORKS = PLATFORMS.filter((p) => CONNECTABLE_PLATFORM_SET.has(p.id));

export const metadata = {
  title: "LahLah Post: schedule videos and social posts to every channel",
  description:
    "Schedule one video to YouTube, Instagram and TikTok, or a written post to Facebook, LinkedIn and more. Pick a time or take the next free slot. Free for one year, and it works from Claude and ChatGPT.",
};

const PER_CHANNEL = [
  {
    id: "youtube",
    name: "YouTube",
    does: "Gets its own title, up to 100 characters. Your caption becomes the description.",
    choose: "Public, unlisted or private",
  },
  {
    id: "instagram",
    name: "Instagram",
    does: "Goes out as a Reel. Hashtags move to the first comment, so the caption stays clean.",
    choose: "Your own first comment",
  },
  {
    id: "tiktok",
    name: "TikTok",
    does: "Uses your caption and hashtags as written, up to 2,200 characters. TikTok decides which audiences you can pick, and may allow private videos only.",
    choose: "Audience, comments, Duet, Stitch and promotion label",
  },
];

const TIMING = [
  { name: "Pick a time", does: "Choose the day and hour for a launch, a class or a sale." },
  { name: "Next free slot", does: "Set your posting times once. Each new post takes the next opening." },
  { name: "Change it", does: "Move a post, send it early or cancel it from the calendar." },
];

const SOCIAL_EXAMPLE = [
  { id: "facebook", name: "Facebook", text: "Never touched clay before? Our weekend class for beginners starts on 6 February, and there are eight places. Who would you bring?" },
  { id: "linkedin", name: "LinkedIn", text: "New to pottery? Our weekend class for beginners starts on 6 February. We've kept it to eight places. #pottery #weekendclass" },
  { id: "instagram", name: "Instagram", text: "Your first bowl starts here 🏺 Beginners' class, 6 February, eight places. #potteryclass #beginnerpottery" },
];

const SDKS = [
  { name: "Python", dir: "python", does: "SocialPostClient for scripts and back ends" },
  { name: "Node.js", dir: "node", does: "No dependencies, Node 18 or later" },
  { name: "n8n", dir: "n8n", does: "A node, plus ready-made workflows" },
  { name: "VS Code", dir: "vscode", does: "Post a selection or file from the editor" },
];

const H2 = "text-balance text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl";

export default async function LandingPage() {
  const signedIn = Boolean(await getSessionAccountId());
  const start = signedIn ? "/video" : "/login";
  const write = signedIn ? "/social" : "/login?next=/social";

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />

      <main className="flex-1">
        <section className="hero-paper overflow-hidden">
          <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_520px] lg:py-8">
            <div>
              <h1 className="max-w-2xl text-balance text-5xl font-bold leading-[1.04] tracking-[-0.03em] text-slate-950 dark:text-white sm:text-6xl xl:text-7xl">
                Schedule videos and social posts to every channel
              </h1>
              <p className="mt-4 max-w-lg text-lg leading-relaxed text-slate-700 dark:text-slate-300">
                Send one video to YouTube, Instagram and TikTok, or let AI write a post for Facebook,
                LinkedIn and more. Publish now or pick the time, and get the link from each channel.
              </p>
              <p className="mt-5 flex items-center gap-4 text-slate-800 dark:text-slate-200">
                <span className="text-6xl font-bold tracking-tight text-brand-600 dark:text-brand-400">$0</span>
                <span className="max-w-xs leading-snug">
                  <strong className="block text-lg text-slate-950 dark:text-white">Free for one year</strong>
                  The {FREE_YEAR_PLAN.name} plan, normally ${FREE_YEAR_PLAN.monthly} a month. No card needed.
                </span>
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link href={start} className="btn-primary px-7 py-3.5 text-base">{signedIn ? "Post a video" : "Start my free year"}</Link>
                <Link href="/mcp" className="font-semibold text-slate-900 underline decoration-brand-500 decoration-2 underline-offset-4 hover:text-brand-600 dark:text-white dark:hover:text-brand-400">
                  Post from Claude or ChatGPT
                </Link>
              </div>
            </div>
            <ClipStage />
          </div>
        </section>

        <section id="schedule" className="scroll-mt-16 bg-white py-6 dark:bg-slate-950 lg:py-8">
          <div className="rise mx-auto grid max-w-7xl items-center gap-6 px-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
            <div>
              <h2 className={H2}>Line up the week, then get on with your work</h2>
              <p className="mt-3 text-lg text-slate-700 dark:text-slate-300">
                Videos and written posts share one calendar. Everything goes out on time, in your time zone, whether your
                computer is on or not.
              </p>
              <dl className="mt-4 divide-y divide-brand-200 border-y border-brand-200 dark:divide-white/10 dark:border-white/10">
                {TIMING.map((t) => (
                  <div key={t.name} className="grid gap-x-5 py-2.5 sm:grid-cols-[130px_minmax(0,1fr)]">
                    <dt className="font-bold text-slate-950 dark:text-white">{t.name}</dt>
                    <dd className="text-slate-700 dark:text-slate-300">{t.does}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link href={start} className="btn-primary px-7 py-3.5 text-base">Schedule a video</Link>
                <Link href={write} className="font-semibold text-slate-900 underline decoration-brand-500 decoration-2 underline-offset-4 hover:text-brand-600 dark:text-white dark:hover:text-brand-400">Schedule a social post</Link>
              </div>
            </div>
            <WeekStage />
          </div>
        </section>

        <section id="channels" className="scroll-mt-16 bg-background py-6 dark:bg-slate-900 lg:py-8">
          <div className="rise mx-auto grid max-w-7xl gap-6 px-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
            <div className="flex flex-col justify-between gap-5">
              <h2 className={H2}>You write it once. Each channel gets its own version.</h2>
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">Also connects to</p>
                <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3">
                  {NETWORKS.filter((p) => !PER_CHANNEL.some((c) => c.id === p.id)).map((p) => (
                    <li key={p.id} className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <PlatformIcon platform={p.id} size={18} /> {p.name}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="divide-y divide-brand-200 border-y border-brand-200 dark:divide-white/10 dark:border-white/10">
              {PER_CHANNEL.map((c) => (
                <div key={c.id} className="group grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[150px_minmax(0,1fr)]">
                  <h3 className="flex items-center gap-3 text-xl font-bold text-slate-950 dark:text-white">
                    <span className="transition duration-200 group-hover:-rotate-6 group-hover:scale-110"><PlatformIcon platform={c.id} size={26} /></span> {c.name}
                  </h3>
                  <p className="text-slate-700 dark:text-slate-300">
                    {c.does}
                    <span className="mt-1 block">
                      <span className="font-semibold text-slate-900 dark:text-white">You choose: </span>
                      {c.choose.charAt(0).toLowerCase() + c.choose.slice(1)}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="social" className="scroll-mt-16 bg-brand-100 py-6 dark:bg-slate-900 lg:py-8">
          <div className="rise mx-auto grid max-w-7xl items-center gap-6 px-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
            <div>
              <h2 className={H2}>No video? Let AI write the post.</h2>
              <p className="mt-3 text-lg text-slate-700 dark:text-slate-300">
                Say what it&rsquo;s about in a sentence or two. You get a post each for Facebook, LinkedIn and
                Instagram, plus Threads, Bluesky, Mastodon, Telegram and Discord if you connect them. Add an AI
                image, your own or none.
              </p>
              <Link href={write} className="btn-primary mt-5 px-7 py-3.5 text-base">
                Write a social post
              </Link>
            </div>
            <div aria-label="Example">
              <p className="rounded-2xl rounded-bl-sm bg-brand-950 px-5 py-3.5 text-white dark:bg-slate-800">
                <span className="font-semibold">You write: </span>weekend pottery class for beginners, starts 6 February, eight places
              </p>
              <ul className="mt-3 grid gap-3 sm:grid-cols-3">
                {SOCIAL_EXAMPLE.map((e) => (
                  <li key={e.id} className="rounded-2xl bg-white p-4 text-slate-800 transition duration-200 hover:-translate-y-1 dark:bg-slate-950 dark:text-slate-200">
                    <p className="flex items-center gap-2 font-bold text-slate-950 dark:text-white"><PlatformIcon platform={e.id} size={18} /> {e.name}</p>
                    <p className="mt-2 text-sm leading-relaxed">{e.text}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <LahLahSuite start={{ href: start, label: "Open LahLah Post" }} />

        <section id="agents" className="scroll-mt-16 bg-background py-6 dark:bg-slate-950 lg:py-8">
          <div className="rise mx-auto grid max-w-7xl gap-6 px-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-10">
            <div className="min-w-0">
              <h2 className={H2}>Ask your AI app to post it</h2>
              <p className="mb-4 mt-3 max-w-xl text-lg text-slate-700 dark:text-slate-300">
                Connect Claude, ChatGPT, n8n, Muse or any app that supports MCP. It can write and post videos,
                photos and text on every channel you connect. <Link href="/mcp" className="font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300">See what you can ask</Link>
              </p>
              <McpConnect baseUrl={SITE_URL} />
            </div>
            <div className="flex flex-col justify-center gap-3 rounded-2xl bg-brand-950 p-5 text-[15px] dark:bg-slate-900" aria-label="Example conversation">
              <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-brand-600 px-4 py-2.5 font-medium text-white">
                Post launch.mp4 to YouTube, Instagram and TikTok tomorrow at 9am
              </p>
              <div className="w-fit max-w-[88%] rounded-2xl rounded-bl-sm bg-white px-4 py-3 text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                <p>Uploaded. It goes out tomorrow at 9:00 am:</p>
                <ul className="mt-2 space-y-1.5">
                  {PER_CHANNEL.map((c) => (
                    <li key={c.id} className="flex items-center gap-2 font-medium"><PlatformIcon platform={c.id} size={18} /> {c.name}, scheduled</li>
                  ))}
                </ul>
              </div>
              <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-brand-600 px-4 py-2.5 font-medium text-white">Make the TikTok caption shorter</p>
            </div>
          </div>
        </section>

        <section id="api" className="scroll-mt-16 bg-white py-6 dark:bg-slate-950 lg:py-8">
          <div className="rise mx-auto grid max-w-7xl gap-6 px-4 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:gap-10">
            <div className="min-w-0 lg:order-2">
              <h2 className={H2}>Or build it into your own tools</h2>
              <p className="mt-3 text-lg text-slate-700 dark:text-slate-300">
                One request posts everywhere and returns a result for each network.
              </p>
              <ul className="mt-3 divide-y divide-brand-200 border-y border-brand-200 dark:divide-white/10 dark:border-white/10">
                {SDKS.map((s) => (
                  <li key={s.dir}>
                    <a href={`https://github.com/alfredang/lahlahpost/tree/main/sdks/${s.dir}`} target="_blank" rel="noopener noreferrer" className="group grid grid-cols-[90px_minmax(0,1fr)] gap-x-4 py-2.5 transition hover:translate-x-1">
                      <span className="font-bold text-slate-950 group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-400">{s.name}</span>
                      <span className="text-slate-700 dark:text-slate-300">{s.does}</span>
                    </a>
                  </li>
                ))}
              </ul>
              <Link href="/docs" className="btn-secondary mt-4">{signedIn ? "Read the API docs" : "Sign in to read the API docs"}</Link>
            </div>
            <div className="min-w-0"><CurlTabs /></div>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-16 bg-background py-6 dark:bg-slate-900 lg:py-8">
          <div className="rise mx-auto grid max-w-7xl gap-4 px-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="flex flex-col justify-between gap-5 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 p-6 text-white">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-balance text-4xl font-bold tracking-tight sm:text-5xl">Free for one year</h2>
                  <p className="mt-3 text-lg">
                    Every account gets the {FREE_YEAR_PLAN.name} plan free for 12 months: {FREE_YEAR_PLAN.uploadsPerMonth} posts
                    a month, {FREE_YEAR_PLAN.profiles} profiles and {FREE_YEAR_PLAN.team} teammates.
                  </p>
                </div>
                <div className="posty hidden shrink-0 sm:block"><Mascot className="h-32 w-auto" /></div>
              </div>
              <div>
                <Link href={start} className="inline-flex rounded-xl bg-white px-7 py-3.5 font-bold text-brand-800 transition duration-150 hover:bg-brand-100 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  {signedIn ? "Post a video" : "Start my free year"}
                </Link>
                <p className="mt-3 text-sm">
                  No card needed. After 12 months you move to the Free plan, and you only pay if you choose to.
                </p>
              </div>
            </div>
            <dl className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-slate-950">
              {PLANS.map((p) => {
                const offer = p.id === FREE_YEAR_PLAN.id;
                return (
                  <div key={p.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-3.5 sm:grid-cols-[130px_minmax(0,1fr)_auto] ${offer ? "bg-brand-50 dark:bg-brand-900/40" : ""}`}>
                    <dt className="font-bold text-slate-950 dark:text-white">{p.name}</dt>
                    <dd className="col-start-1 row-start-2 text-slate-700 dark:text-slate-300 sm:col-start-2 sm:row-start-1">
                      {p.uploadsPerMonth.toLocaleString("en-US")} posts a month, {p.profiles} {p.profiles === 1 ? "profile" : "profiles"}
                      {p.team ? `, ${p.team} teammates` : ""}
                    </dd>
                    <dd className="row-span-2 text-right text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:row-span-1">
                      {offer ? <><s className="mr-2 text-base font-medium text-slate-600 dark:text-slate-300">${p.monthly}</s>$0</> : `$${p.monthly}`}
                      <span className="block text-sm font-medium tracking-normal text-slate-600 dark:text-slate-400">{offer ? "for your first year" : "a month"}</span>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </section>
      </main>

      <Footer />
      <ChatMascot />
    </div>
  );
}
