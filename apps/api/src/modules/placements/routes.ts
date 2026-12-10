import type { FastifyInstance } from "fastify";
import type { FeaturedPlace, PlacementsView, SponsoredMedia } from "@kinextion/shared";

/**
 * What's featured in Connect right now. See packages/shared/src/connect/placements.ts.
 *
 * Bookings live here, in code, while there are only a handful: adding one is
 * a deploy, with no app release, and the dates switch it on and off. Until a
 * spot is sold we fill it ourselves, with real releases and real places, and
 * it says "Featured". A paid booking sets `sponsor` and says "Sponsored".
 *
 * Every line about a real place is true: it comes from what we verified
 * (jobs/seed-nearby-groups.ts). An offer only goes in once the place makes it.
 *
 * Nothing about the person changes the answer. Everyone signed in gets the
 * same placements.
 */

interface Booking<T> {
  placement: T;
  /** ISO date-time. Shown from this moment... */
  from: string;
  /** ...until this one. */
  until: string;
}

const HOUSE = { from: "2026-12-01T00:00:00Z", until: "2027-03-31T23:59:59Z" };

/** Clean versions, from Apple Music's catalogue. Covers are Apple's, linked back to Apple Music. */
const MEDIA: readonly Booking<SponsoredMedia>[] = [
  {
    ...HOUSE,
    placement: {
      id: "tyla-tyla",
      kind: "album",
      title: "TYLA",
      by: "Tyla",
      coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/6f/e3/09/6fe30938-89fb-e4ae-d67a-648746c26db1/196871668248.jpg/600x600bb.jpg",
      url: "https://music.apple.com/us/album/tyla/1717680174",
      line: "From Grammy winner Tyla. Put it on for your next run.",
    },
  },
  {
    ...HOUSE,
    placement: {
      id: "rema-heis",
      kind: "album",
      title: "HEIS",
      by: "Rema",
      coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/88/5c/bf/885cbfe3-751b-718f-4cc5-83b05e583086/24UMGIM73107.rgb.jpg/600x600bb.jpg",
      url: "https://music.apple.com/us/album/heis/1756305992",
    },
  },
  {
    ...HOUSE,
    placement: {
      id: "dua-lipa-radical-optimism",
      kind: "album",
      title: "Radical Optimism",
      by: "Dua Lipa",
      coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/bd/d3/2c/bdd32c8c-bba7-def3-4e1f-2992550b2d16/5021732379115.jpg/600x600bb.jpg",
      url: "https://music.apple.com/us/album/radical-optimism/1745741774",
    },
  },
  {
    ...HOUSE,
    placement: {
      id: "burna-boy-i-told-them",
      kind: "album",
      title: "I Told Them...",
      by: "Burna Boy",
      coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/01/ee/63/01ee6370-1805-15e4-de8c-293a889a439c/075679676351.jpg/600x600bb.jpg",
      url: "https://music.apple.com/us/album/i-told-them/1704311790",
    },
  },
];

const PLACES: readonly Booking<FeaturedPlace>[] = [
  {
    ...HOUSE,
    placement: { groupId: "cmxcpcfb2000h76umfv1t0que", line: "Pay what you can. Donation-based yoga, every level welcome." },
  },
  {
    ...HOUSE,
    placement: { groupId: "cmuvxjfq10000utzom1ghspv6", line: "Free every Saturday: 8 miles if you're training, 3 to 5 if you're not." },
  },
  {
    ...HOUSE,
    placement: { groupId: "cmuvxjfsg0001utzo1ytdp4h6", line: "Oak Cliff's own run crew. Thursday nights and Sunday mornings, every pace." },
  },
];

const running = <T>(bookings: readonly Booking<T>[], now: Date) =>
  bookings.filter((b) => new Date(b.from) <= now && now < new Date(b.until)).map((b) => b.placement);

export async function placementRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.requireAuth);

  app.get("/", async () => {
    const now = new Date();
    const data: PlacementsView = { media: running(MEDIA, now), places: running(PLACES, now) };
    return { success: true, data };
  });
}
