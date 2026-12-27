// What makes a post fit Facebook, LinkedIn and the other feeds when it is words and a
// picture instead of a video. Pure functions, no network. Video captions have
// their own rules in copy-rules.ts.

import { capHashtags, CopyBrief, CopyIssue, hashtagsFor } from "./copy-rules";
import { extractHashtags, graphemeLength, PLATFORM_MAP, truncateGraphemes } from "./platforms";

/** Always offered, and what the phone apps get. */
export const MAIN_SOCIAL = ["facebook", "linkedin", "instagram"] as const;
/** Every network a written post can go to. The rest appear once they're connected. */
export const SOCIAL_NETWORKS = [...MAIN_SOCIAL, "threads", "bluesky", "mastodon", "telegram", "discord"] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];
export type SocialSet = Partial<Record<SocialNetwork, { caption: string }>>;

export const SOCIAL_RULES: Record<SocialNetwork, string[]> = {
  facebook: [
    "Conversational, as if talking to people who already follow the page. 40 to 90 words.",
    "Say the point in the first sentence, because long posts are folded behind \"See more\".",
    "End with one question or one next step. No more than 2 hashtags.",
  ],
  linkedin: [
    "The first two lines must earn the click on \"see more\": a specific point, not a greeting.",
    "Short paragraphs of one or two sentences with a blank line between them. 80 to 180 words.",
    "Professional and concrete. End with one question or next step, then 3 specific hashtags.",
  ],
  instagram: [
    "The caption goes with a picture. Make the first line work alone: about 125 characters show before \"more\".",
    "Then 1 to 3 short lines and one clear question or next step.",
    "End with 3 to 5 specific hashtags. Instagram allows 5 at most.",
  ],
  threads: [
    "One thought, as if starting a conversation. Under 400 characters; Threads stops at 500.",
    "At most one hashtag.",
  ],
  bluesky: [
    "One or two sentences, under 260 characters in total. Bluesky stops at 300.",
    "At most one hashtag, only if people would search for it.",
  ],
  mastodon: [
    "Two or three plain sentences, under 400 characters. Mastodon stops at 500. No marketing tone.",
    "End with 1 to 3 hashtags with each word capitalised, so screen readers can read them.",
  ],
  telegram: [
    "A short announcement to people who follow the channel. 30 to 80 words, the key fact first.",
    "Break it into short lines. No hashtags.",
  ],
  discord: [
    "A message to a community that knows you. 20 to 70 words, friendly and direct.",
    "End with a question people can answer in the channel. No hashtags.",
  ],
};

/** The longest post a network takes. Telegram cuts words beside a picture at 1,024. */
export const socialMax = (network: SocialNetwork) => (network === "telegram" ? 1024 : PLATFORM_MAP[network].bodyMax);

export function checkSocial(network: SocialNetwork, caption: string): CopyIssue[] {
  const { name } = PLATFORM_MAP[network];
  const bodyMax = socialMax(network);
  const length = graphemeLength(caption);
  const tags = extractHashtags(caption).length;
  const issues: CopyIssue[] = [];
  if (!caption.trim()) issues.push({ level: "fix", message: `${name} needs some words.` });
  if (length > bodyMax) issues.push({ level: "fix", message: `The post is ${length} characters; ${name} allows ${bodyMax}.` });
  if (network === "instagram" && tags > 5) issues.push({ level: "fix", message: `${tags} hashtags; Instagram allows 5.` });
  return issues;
}

/** Makes a post safe to send: within the network's length and hashtag limits. */
export function fitSocial(network: SocialNetwork, caption: string): { caption: string } {
  const tagged = capHashtags(caption, network === "instagram" ? 5 : 30);
  return { caption: truncateGraphemes(tagged, socialMax(network)) };
}

/** A plain draft made only of what the user said. */
export function draftSocial(brief: CopyBrief): Required<SocialSet> {
  const words = [brief.topic.trim(), brief.details?.trim()].filter(Boolean).join("\n\n");
  const tagged = (max: number) => [words, hashtagsFor(brief, max).join(" ")].filter(Boolean).join("\n\n");
  const tags: Partial<Record<SocialNetwork, number>> = { linkedin: 3, instagram: 5, mastodon: 2 };
  return Object.fromEntries(
    SOCIAL_NETWORKS.map((n) => [n, fitSocial(n, tags[n] ? tagged(tags[n]) : words)])
  ) as Required<SocialSet>;
}
