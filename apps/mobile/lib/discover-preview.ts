/**
 * What "Around the world" looks like before anyone has made an answer public.
 *
 * Shown only while Discover is empty, and always labelled "Preview" so nobody
 * takes these for real people. They have no recordings: the feed shows the
 * question and the cover, and says real answers will play there. The first
 * real public answer replaces all of them.
 */

import type { DiscoverRow } from "@kinextion/shared";

export const PREVIEW_PREFIX = "preview-";
export const isPreview = (id: string) => id.startsWith(PREVIEW_PREFIX);

const at = "2026-12-07T20:00:00.000Z";
const item = (n: string, name: string, kind: "video" | "audio", durationSec: number) => ({
  id: `${PREVIEW_PREFIX}${n}`,
  speaker: { displayName: name },
  kind,
  durationSec,
  publishedAt: at,
});

export const PREVIEW_ROWS: DiscoverRow[] = [
  {
    topic: { text: "What's one habit that quietly changed your year?", topicKey: "preview-habit" },
    community: { name: "Morning Movers", slug: "preview-habit" },
    weekKey: "preview",
    responses: [item("1", "Ada", "video", 164), item("2", "Tunde", "audio", 131), item("3", "Kemi", "video", 208)],
  },
  {
    topic: { text: "What does love look like on a hard week?", topicKey: "preview-love-hard-week" },
    community: { name: "Sunday Circle", slug: "preview-love-hard-week" },
    weekKey: "preview",
    responses: [item("4", "Layla", "video", 171), item("5", "Omar", "video", 146), item("6", "Nadia", "audio", 133), item("7", "Ben", "video", 190)],
  },
  {
    topic: { text: "Is rest something you have to learn?", topicKey: "preview-rest" },
    community: { name: "Run Club Collective", slug: "preview-rest" },
    weekKey: "preview",
    responses: [item("8", "Priya", "video", 142), item("9", "Tom", "video", 187), item("10", "Grace", "audio", 125)],
  },
  {
    topic: { text: "Did running teach you to love your body?", topicKey: "preview-love-running" },
    community: { name: "Desert Striders", slug: "preview-love-running" },
    weekKey: "preview",
    responses: [item("11", "Faisal", "video", 158), item("12", "Reem", "video", 176), item("13", "Hana", "audio", 122)],
  },
  {
    topic: { text: "What would you tell yourself on day one?", topicKey: "preview-day-one" },
    community: { name: "Sunday Long Run", slug: "preview-day-one" },
    weekKey: "preview",
    responses: [item("14", "Marcus", "video", 176), item("15", "Elena", "video", 153)],
  },
  {
    topic: { text: "Do you train better alone or with people?", topicKey: "preview-alone" },
    community: { name: "Studio Six", slug: "preview-alone" },
    weekKey: "preview",
    responses: [item("16", "Jordan", "audio", 138), item("17", "Mei", "video", 199), item("18", "Sam", "video", 121)],
  },
  {
    topic: { text: "What are you afraid to start?", topicKey: "preview-afraid" },
    community: { name: "Night Owls", slug: "preview-afraid" },
    weekKey: "preview",
    responses: [item("19", "Chidi", "video", 149), item("20", "Sofia", "video", 162), item("21", "Arjun", "audio", 127)],
  },
  {
    topic: { text: "How do you make time when you have none?", topicKey: "preview-time" },
    community: { name: "Parents Who Lift", slug: "preview-time" },
    weekKey: "preview",
    responses: [item("22", "Dana", "video", 184), item("23", "Luis", "video", 139)],
  },
];
