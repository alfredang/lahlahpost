// How the three LahLah apps hand a video on, each drawn doing its own job.

const MARKETING = "https://github.com/alfredang/LahLahMarketing/releases/latest";
const VIDEO = "https://github.com/alfredang/LahLahVideo/releases/latest";

/** An approved idea turning into a script and scenes. */
function Plan() {
  return (
    <svg viewBox="0 0 320 150" className="w-full" aria-hidden>
      <rect x="10" y="14" width="132" height="122" rx="12" fill="#fbf9f4" />
      <rect x="24" y="30" width="84" height="9" rx="4.5" fill="#b24a18" />
      {[50, 64, 78].map((y, i) => <rect key={y} x="24" y={y} width={[104, 92, 100][i]} height="6" rx="3" fill="#cfc9bb" />)}
      <rect x="24" y="102" width="72" height="22" rx="8" fill="#15803d" />
      <path d="m34 113 5 5 9-10" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="54" y="110" width="34" height="6" rx="3" fill="#fff" />
      <path d="M150 75h18m-6-6 6 6-6 6" stroke="#f3ae86" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${178 + i * 46} ${24 + i * 10})`}>
          <rect width="42" height="74" rx="8" fill={["#ffd23f", "#f3ae86", "#fbe6d9"][i]} />
          <circle cx="21" cy="30" r="10" fill="#7c300e" />
          <path d="M6 74c0-18 6-26 15-26s15 8 15 26Z" fill="#b24a18" />
          <rect x="6" y="6" width="12" height="5" rx="2.5" fill="#1c1b19" opacity=".5" />
        </g>
      ))}
    </svg>
  );
}

/** A timeline with a playhead: clips, captions and sound. */
function Edit() {
  const rows: [number, [number, number, string][]][] = [
    [30, [[10, 78, "#f2935f"], [92, 112, "#ffd23f"], [208, 102, "#f3ae86"]]],
    [66, [[24, 58, "#fbf9f4"], [104, 74, "#fbf9f4"], [220, 62, "#fbf9f4"]]],
  ];
  return (
    <svg viewBox="0 0 320 150" className="w-full" aria-hidden>
      {rows.map(([y, clips]) => clips.map(([x, w, fill]) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height="28" rx="7" fill={fill} />))}
      {[[32, 40], [112, 56], [228, 44]].map(([x, w]) => <rect key={x} x={x} y="77" width={w} height="6" rx="3" fill="#7c300e" />)}
      {Array.from({ length: 50 }, (_, i) => {
        const h = 6 + Math.round(Math.abs(Math.sin(i * 0.9) + Math.sin(i * 0.37)) * 11);
        return <rect key={i} x={10 + i * 6} y={120 - h / 2} width="3" height={h} rx="1.5" fill="#f6cdb4" />;
      })}
      <g className="suite-playhead">
        <path d="M0 16h12v8l-6 7-6-7Z" fill="#e8743b" />
        <rect x="5" y="26" width="2" height="112" fill="#e8743b" />
      </g>
    </svg>
  );
}

/** A month with posts on it, one landing. */
function Schedule() {
  const marked: Record<number, string> = { 2: "#4ade80", 5: "#4ade80", 9: "#4ade80", 12: "#f2935f", 15: "#f2935f", 18: "#f2935f" };
  return (
    <svg viewBox="0 0 320 150" className="w-full" aria-hidden>
      {Array.from({ length: 21 }, (_, i) => {
        const x = 10 + (i % 7) * 43.5;
        const y = 14 + Math.floor(i / 7) * 42;
        return (
          <g key={i}>
            <rect x={x} y={y} width="39" height="37" rx="7" fill="#fbf9f4" opacity={marked[i] ? 1 : 0.16} />
            {marked[i] && <rect x={x + 5} y={y + 20} width="29" height="10" rx="4" fill={marked[i]} />}
            {marked[i] && <rect x={x + 5} y={y + 8} width="14" height="5" rx="2.5" fill="#cfc9bb" />}
          </g>
        );
      })}
    </svg>
  );
}

const APPS = [
  { name: "LahLah Marketing", does: "Plans and makes the video", more: "Finds what is working on your topic, writes the script and the scenes, and has the clips made once you approve.", href: MARKETING, go: "Download LahLah Marketing", Art: Plan },
  { name: "LahLah Video", does: "Edits it", more: "Cut it, caption it and add sound on a timeline, by hand or by asking your AI app.", href: VIDEO, go: "Download LahLah Video", Art: Edit },
  { name: "LahLah Post", does: "Schedules and posts it", more: "Sends it to every channel at the time you picked, and gives you the links.", Art: Schedule },
];

export function LahLahSuite({ start }: { start: { href: string; label: string } }) {
  return (
    <section id="apps" className="scroll-mt-16 bg-brand-950 py-6 text-white lg:py-8">
      <div className="rise mx-auto max-w-7xl px-4">
        <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">From an idea to a scheduled post, in three apps</h2>
        <ol className="mt-5 grid gap-px overflow-hidden rounded-2xl bg-white/15 md:grid-cols-3">
          {APPS.map(({ name, does, more, href, go, Art }, i) => (
            <li key={name} className="relative flex flex-col bg-brand-900 p-5">
              <Art />
              <h3 className="mt-4 text-xl font-bold">{name}</h3>
              <p className="text-lg text-brand-200">{does}</p>
              <p className="mb-4 mt-2 leading-relaxed text-brand-50">{more}</p>
              <a
                href={href ?? start.href}
                {...(href ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="mt-auto font-semibold text-white underline decoration-brand-500 decoration-2 underline-offset-4 hover:text-brand-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500"
              >
                {go ?? start.label}
              </a>
              {i < 2 && (
                <span aria-hidden className="absolute -bottom-4 left-1/2 z-10 flex h-8 w-8 -translate-x-1/2 rotate-90 items-center justify-center rounded-full bg-brand-500 text-slate-950 md:-right-4 md:bottom-auto md:left-auto md:top-20 md:translate-x-0 md:rotate-0">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
                </span>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
