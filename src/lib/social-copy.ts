// What makes a post fit Facebook, LinkedIn and Instagram when it is words and a
// picture instead of a video. Pure functions, no network. Video captions have
// their own rules in copy-rules.ts.

import { capHashtags, CopyBrief, CopyIssue, hashtagsFor } from "./copy-rules";
import { extractHashtags, graphemeLength, PLATFORM_MAP, truncateGraphemes } from "./platforms";

export const SOCIAL_NETWORKS = ["facebook", "linkedin", "instagram"] as const;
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
};

export function checkSocial(network: SocialNetwork, caption: string): CopyIssue[] {
  const { name, bodyMax } = PLATFORM_MAP[network];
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
  return { caption: truncateGraphemes(tagged, PLATFORM_MAP[network].bodyMax) };
}

/** A plain draft made only of what the user said. */
export function draftSocial(brief: CopyBrief): Required<SocialSet> {
  const words = [brief.topic.trim(), brief.details?.trim()].filter(Boolean).join("\n\n");
  const tagged = (max: number) => [words, hashtagsFor(brief, max).join(" ")].filter(Boolean).join("\n\n");
  return {
    facebook: fitSocial("facebook", words),
    linkedin: fitSocial("linkedin", tagged(3)),
    instagram: fitSocial("instagram", tagged(5)),
  };
}
