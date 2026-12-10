/**
 * Connect: things in the wider world that help a goal along.
 *
 * Everything here is a link out to the app someone already listens with.
 * Kinextion reads nothing back and plays nothing. Show covers come from Apple's
 * catalogue (the iTunes lookup API, 9 December 2026); Apple's terms want them
 * shown with its "Listen on Apple Podcasts" badge, so add that before public
 * launch (docs/connected-phone-strategy.md has the detail).
 *
 * Shows are real and were checked on Apple Podcasts on 2 December 2026: they
 * exist, aren't marked explicit, and aren't selling a diet. Check again before
 * adding one, and never name a single episode: they move.
 */

/** Where someone listens. Asked once, the first time it matters. */
export const LISTENING_APPS = [
  { id: "spotify", label: "Spotify" },
  { id: "apple", label: "Apple Music" },
  { id: "youtube", label: "YouTube Music" },
] as const;

export type ListeningApp = (typeof LISTENING_APPS)[number]["id"];

export interface ConnectShow {
  readonly name: string;
  /** Apple Podcasts id, for a direct link. Other apps search by name. */
  readonly appleId: number;
  /** One line on why it fits. No statistics, no promises. */
  readonly why: string;
  /** Cover art from Apple's catalogue, 600px square. */
  readonly artwork?: string;
}

export interface ConnectTopic {
  readonly id: string;
  readonly label: string;
  /** Matched against habit names and goals. Whole words, so "brunch" isn't a run. */
  readonly keywords: RegExp;
  readonly shows: readonly ConnectShow[];
  /** What to search playlists for. Spotify's results include ones people made. */
  readonly playlists: string;
}

export const CONNECT_TOPICS: readonly ConnectTopic[] = [
  {
    id: "running",
    label: "Running",
    keywords: /\b(runs?|running|runner|jog(s|ging)?|[0-9]+k|marathon|sprints?)\b/i,
    shows: [
      { name: "The None to Run Podcast", appleId: 593751261, artwork: "https://is1-ssl.mzstatic.com/image/thumb/Podcasts211/v4/f0/d5/2e/f0d52e7d-6e53-b9b7-116c-81e7d9f236e3/mza_1966547757456537822.jpg/600x600bb.jpg", why: "Ordinary people on how they started from nothing." },
      { name: "Marathon Training Academy", appleId: 359208879, artwork: "https://is1-ssl.mzstatic.com/image/thumb/Podcasts211/v4/00/26/a4/0026a45c-2682-891f-e124-d30c7e81e153/mza_3001998641073103250.jpeg/600x600bb.jpg", why: "Company for longer runs, and advice for real weeks." },
    ],
    playlists: "running",
  },
  {
    id: "strength",
    label: "Strength",
    keywords: /\b(gym|lift(s|ing)?|weights?|strength|stronger|biceps|triceps|squats?|push-?ups?|pull-?ups?|workouts?|deadlifts?)\b/i,
    shows: [],
    playlists: "gym workout",
  },
  {
    id: "walking",
    label: "Walking",
    keywords: /\b(walk(s|ing)?|steps|hik(e|es|ing))\b/i,
    shows: [
      { name: "Hidden Brain", appleId: 1028908750, artwork: "https://is1-ssl.mzstatic.com/image/thumb/Podcasts221/v4/e2/18/b8/e218b838-b790-3a33-441f-c3772d9abbbf/mza_6896085647855199484.jpg/600x600bb.jpg", why: "One good story about people, about the length of a walk." },
      { name: "Outside/In", appleId: 1061222770, artwork: "https://is1-ssl.mzstatic.com/image/thumb/Podcasts211/v4/95/f4/83/95f483c7-aabf-7af3-2a2b-a4bcfff0ff07/mza_13150561802849169759.jpg/600x600bb.jpg", why: "Curious stories about the world you're walking through." },
    ],
    playlists: "walking",
  },
  {
    id: "sleep",
    label: "Sleep",
    keywords: /\b(sleep(ing)?|bed(time)?|wind(ing)? down|lights out|wired at night)\b/i,
    shows: [
      { name: "Nothing much happens: bedtime stories to help you sleep", appleId: 1378040733, artwork: "https://is1-ssl.mzstatic.com/image/thumb/Podcasts221/v4/87/f2/26/87f226c9-77ac-d4fe-6b98-4da2345de5c0/mza_5833691041544808336.jpg/600x600bb.jpg", why: "Gentle stories where nothing goes wrong, told twice, slower the second time." },
      { name: "Sleep With Me", appleId: 740675898, artwork: "https://is1-ssl.mzstatic.com/image/thumb/Podcasts112/v4/a6/2d/96/a62d9642-5efe-e042-3673-e242aa1346fd/mza_13039729790115515983.jpg/600x600bb.jpg", why: "Rambling on purpose, so your mind has something to let go of." },
    ],
    playlists: "sleep",
  },
  {
    id: "calm",
    label: "Calm",
    keywords: /\b(meditat(e|es|ing|ion)|breath(e|ing|s)?|calm(er)?|stress(ed)?|anxi(ety|ous)|mindful(ness)?|journal(ing)?|wired)\b/i,
    shows: [{ name: "Tara Brach", appleId: 265264862, artwork: "https://is1-ssl.mzstatic.com/image/thumb/Podcasts221/v4/4a/06/0b/4a060b65-53e5-ba65-9a83-72d7a90ad58b/mza_15280653219550849334.jpg/600x600bb.jpg", why: "Guided meditations and talks, unhurried." }],
    playlists: "calm",
  },
  {
    id: "focus",
    label: "Focus",
    keywords: /\b(focus(ed)?|screen ?time|phone|scroll(ing)?|read(ing)?|study(ing)?|deep work)\b/i,
    shows: [{ name: "Focus on This", appleId: 1478786688, artwork: "https://is1-ssl.mzstatic.com/image/thumb/Podcasts221/v4/c1/b7/d3/c1b7d339-2ba2-da19-6429-6c7af496a3d0/mza_11572029427728435300.jpg/600x600bb.jpg", why: "Short episodes on protecting your attention." }],
    playlists: "deep focus",
  },
];

/** When nothing they're working on matches a topic. */
export const CONNECT_FALLBACK: ConnectTopic = {
  id: "habits",
  label: "Small changes",
  keywords: /(?!)/,
  shows: [
    { name: "The Science of Happiness", appleId: 1340505607, artwork: "https://is1-ssl.mzstatic.com/image/thumb/Podcasts115/v4/0b/ea/af/0beaaf0e-6f94-997a-b595-686844ea208a/mza_714436907127715928.jpg/600x600bb.jpg", why: "People try one small practice for a week and say how it went." },
  ],
  playlists: "good mood",
};

export function connectTopic(id: string): ConnectTopic | undefined {
  return id === CONNECT_FALLBACK.id ? CONNECT_FALLBACK : CONNECT_TOPICS.find((t) => t.id === id);
}

export interface ConnectMatch {
  topic: ConnectTopic;
  /** The habit or goal that matched, so the app can say why it's there. */
  because: string | null;
}

/** Topics for what someone is working on, most matches first. */
export function connectTopicsFor(working: readonly string[], limit = 3): ConnectMatch[] {
  const matches = CONNECT_TOPICS.map((topic) => ({ topic, names: working.filter((w) => topic.keywords.test(w)) }))
    .filter((m) => m.names.length > 0)
    .sort((a, b) => b.names.length - a.names.length)
    .slice(0, limit)
    .map((m) => ({ topic: m.topic, because: m.names[0] }));
  return matches.length ? matches : [{ topic: CONNECT_FALLBACK, because: null }];
}

/**
 * Spotify's mobile site takes the last part of the path as the query, and
 * ignores it with nothing before it. Checked on a phone, December 2026.
 */
const SPOTIFY_SEARCH = "https://open.spotify.com/search/results/";

/** The same search inside the Spotify app, for phones that have it. */
export function spotifyAppLink(url: string): string | null {
  return url.startsWith(SPOTIFY_SEARCH) ? `spotify:search:${url.slice(SPOTIFY_SEARCH.length)}` : null;
}

/** Opens a show: straight to it in Apple Podcasts, by name elsewhere. */
export function showUrl(show: ConnectShow, app: ListeningApp): string {
  const name = encodeURIComponent(show.name);
  if (app === "spotify") return `${SPOTIFY_SEARCH}${name}`;
  if (app === "youtube") return `https://music.youtube.com/search?q=${name}`;
  return `https://podcasts.apple.com/podcast/id${show.appleId}`;
}

/** Opens playlists for a topic. Apple picks the person's own storefront. */
export function playlistsUrl(topic: ConnectTopic, app: ListeningApp): string {
  const q = encodeURIComponent(topic.playlists);
  const asked = encodeURIComponent(`${topic.playlists} playlist`);
  if (app === "spotify") return `${SPOTIFY_SEARCH}${asked}`;
  if (app === "youtube") return `https://music.youtube.com/search?q=${asked}`;
  return `https://music.apple.com/search?term=${q}`;
}

/** Only these, so a pasted link can never open something else. */
const PLAYLIST_LINKS: readonly { host: string; path: RegExp }[] = [
  { host: "open.spotify.com", path: /^\/(intl-[a-z-]+\/)?(playlist|album)\/[A-Za-z0-9]+\/?$/ },
  { host: "music.apple.com", path: /^\/[a-z]{2}\/(playlist|album)\/.+/ },
  { host: "music.youtube.com", path: /^\/playlist$/ },
  { host: "www.youtube.com", path: /^\/playlist$/ },
  { host: "youtube.com", path: /^\/playlist$/ },
];

/**
 * A playlist link someone pasted, cleaned of tracking, or null if it isn't
 * one. Accepts the sentence the share sheet sometimes puts around the link.
 */
export function playlistLink(pasted: string): string | null {
  const raw = pasted.match(/https:\/\/[^\s<>"']+/)?.[0];
  if (!raw) return null;
  // Parsed by hand: React Native's URL is incomplete.
  const m = raw.match(/^https:\/\/([a-z0-9.-]+)(\/[^?#]*)?(\?[^#]*)?/i);
  if (!m) return null;
  const host = m[1].toLowerCase();
  const path = m[2] ?? "/";
  if (!PLAYLIST_LINKS.some((l) => l.host === host && l.path.test(path))) return null;
  if (!host.endsWith("youtube.com")) return `https://${host}${path}`;
  const list = m[3]?.match(/[?&]list=([A-Za-z0-9_-]+)/)?.[1];
  return list ? `https://${host}${path}?list=${list}` : null;
}

export * from "./placements.js";
