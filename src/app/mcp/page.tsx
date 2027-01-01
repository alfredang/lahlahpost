import type { Metadata } from "next";
import Link from "next/link";
import { ChatMascot } from "@/components/ChatMascot";
import { CodeBlock } from "@/components/CodeBlock";
import { Footer } from "@/components/Footer";
import { LahLahSuite } from "@/components/LahLahSuite";
import { McpConnect } from "@/components/McpConnect";
import { PlatformIcon } from "@/components/PlatformIcon";
import { PublicHeader } from "@/components/PublicHeader";
import { SITE_URL } from "@/lib/base-url";
import { PROMPTS } from "@/lib/mcp-prompts";
import { listTools } from "@/lib/mcp-tools";
import { ALL_SCOPES } from "@/lib/oauth";

export const metadata: Metadata = {
  title: "MCP server for scheduling videos and social posts",
  description:
    "One MCP server for Claude, ChatGPT and any MCP app. Schedule videos to YouTube, TikTok and Instagram, and written posts to Facebook, LinkedIn and more.",
  alternates: { canonical: "/mcp" },
};

const H2 = "text-balance text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl";
const EXAMPLE: Record<string, string> = {
  post_video: "~/Movies/launch.mp4",
  write_social_post: "our beginners' pottery class on 6 February, eight places",
  post_from_lahlah_video: "my open project",
  research_topic: "sourdough for beginners",
  study_channel: "@channelname",
  learn_from_results: "comments",
  plan_week: "the five files in ~/Movies/clips",
  schedule_next_slot: "~/Movies/tip-3.mp4",
  review_schedule: "move Friday's post to Monday at 9am",
};

const LINED_UP = [
  { title: "Centre the clay", day: "Mon 11 Jan", time: "9:00 am", on: ["youtube", "tiktok", "instagram"] },
  { title: "Pull the walls", day: "Wed 13 Jan", time: "9:00 am", on: ["youtube", "tiktok", "instagram"] },
  { title: "Your questions, answered", day: "Fri 15 Jan", time: "5:00 pm", on: ["facebook", "linkedin"] },
];

/** A sample request and the schedule it comes back with. */
function Exchange() {
  const ask = "anim-reveal ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-brand-600 px-4 py-2.5 font-medium text-white";
  return (
    <div className="space-y-3 rounded-3xl bg-brand-950 p-4 text-[15px] sm:p-5" aria-label="Example conversation">
      <p className={ask}>Schedule my two pottery clips for Monday and Wednesday at 9, and a question post on Friday</p>
      <div className="anim-land rounded-2xl rounded-bl-sm bg-white p-4 text-slate-800 dark:bg-slate-800 dark:text-slate-100" style={{ animationDelay: "0.5s" }}>
        <p className="font-medium">All three are on your calendar.</p>
        <ul className="mt-3 divide-y divide-brand-200 border-t border-brand-200 dark:divide-white/10 dark:border-white/10">
          {LINED_UP.map((p, i) => (
            <li key={p.title} className="anim-reveal grid grid-cols-[88px_minmax(0,1fr)] gap-x-3 py-2.5" style={{ animationDelay: `${0.9 + i * 0.25}s` }}>
              <span className="text-sm leading-snug"><strong className="block text-slate-950 dark:text-white">{p.day}</strong>{p.time}</span>
              <span className="min-w-0">
                <span className="block truncate font-semibold text-slate-950 dark:text-white">{p.title}</span>
                <span className="mt-1 flex gap-1.5">{p.on.map((n) => <PlatformIcon key={n} platform={n} size={16} />)}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className={ask} style={{ animationDelay: "1.9s" }}>Move Friday&rsquo;s to my next free slot</p>
    </div>
  );
}

export default function McpPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-slate-950">
      <PublicHeader />
      <main className="flex-1">
        <section className="hero-paper">
          <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:py-10">
            <div>
              <h1 className="text-balance text-4xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-5xl xl:text-6xl">
                Schedule your posts from the AI app you already use
              </h1>
              <p className="mt-4 max-w-2xl text-lg text-slate-700 dark:text-slate-300">
                Connect LahLah Post once. Then ask Claude, ChatGPT or any MCP app to schedule a video to YouTube, TikTok
                and Instagram, or to write a social post for Facebook and LinkedIn, picture included. Name the time, or
                let it take your next free slot.
              </p>
            </div>
            <Exchange />
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-8 px-4 py-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
          <div className="min-w-0">
            <h2 className={`${H2} mb-4`}>Connect it</h2>
            <McpConnect baseUrl={SITE_URL} />
          </div>
          <div>
            <h2 className={H2}>You stay in charge</h2>
            <ul className="mt-4 divide-y divide-brand-200 border-y border-brand-200 text-slate-700 dark:divide-white/10 dark:border-white/10 dark:text-slate-300">
              <li className="py-3">You sign in with your own account. The AI app never sees your password or your social logins.</li>
              <li className="py-3">Untick posting when you connect, and the app can look but never publish.</li>
              <li className="py-3">Disconnect any app under Connected Apps. It stops working straight away.</li>
            </ul>
          </div>
        </section>

        <section className="bg-brand-50 dark:bg-slate-900">
          <div className="mx-auto max-w-7xl px-4 py-8">
            <h2 className={H2}>Things to ask</h2>
            <div className="mt-4 grid gap-x-10 gap-y-6 md:grid-cols-2">
              {PROMPTS.map((p) => (
                <div key={p.name} className="min-w-0 md:last:odd:col-span-2">
                  <h3 className="mb-2 font-semibold text-slate-900 dark:text-white">{p.title}</h3>
                  <CodeBlock title="Prompt" code={p.text(EXAMPLE[p.name])} wrap />
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-8 px-4 py-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
          <div>
            <h2 className={H2}>From LahLah Video to every channel</h2>
            <p className="mt-3 text-slate-700 dark:text-slate-300">
              LahLah Video has its own MCP server. Connect both to the same app, such as Claude Code or Codex, and it can
              export your edit and post it in one go.
            </p>
            <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-slate-700 dark:text-slate-300">
              <li>Open your project in LahLah Video.</li>
              <li>Ask your AI app to export it and post it with LahLah Post.</li>
              <li>Check the words it shows you, then say yes.</li>
            </ol>
          </div>
          <div>
            <h2 className={H2}>What it can do</h2>
            <dl className="mt-4 divide-y divide-brand-200 border-y border-brand-200 dark:divide-white/10 dark:border-white/10">
              {listTools(ALL_SCOPES).map((t) => (
                <div key={t.name} className="grid gap-x-6 py-2.5 sm:grid-cols-[210px_minmax(0,1fr)]">
                  <dt><code className="font-mono text-sm text-slate-900 dark:text-white">{t.name}</code></dt>
                  <dd className="text-slate-700 dark:text-slate-300">{t.title}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              YouTube look-ups need a connected YouTube channel and show YouTube&apos;s own numbers.
            </p>
          </div>
        </section>

        <LahLahSuite start={{ href: "/video", label: "Open LahLah Post" }} />

        <section className="bg-brand-100 text-slate-950 dark:bg-slate-900 dark:text-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6">
            <p className="text-2xl font-bold">Connect a channel first, then your AI app.</p>
            <Link href="/login" className="btn-primary px-6 py-3">Start free</Link>
          </div>
        </section>
      </main>
      <Footer />
      <ChatMascot />
    </div>
  );
}
