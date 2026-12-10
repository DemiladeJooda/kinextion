/**
 * Featured space in Connect.
 *
 * Two spots: music or a show at the top of "Something to listen to", and
 * featured places on the map. Until they're sold, we choose what goes there
 * (labelled "Featured"). Once someone pays, the label says "Sponsored" and who
 * paid. Neither is ever chosen with anything we know about the person: App
 * Review 5.1.3 forbids using health data for ads, and we go further and target
 * nobody. Everyone sees the same placement.
 *
 * Cover art comes from Apple's catalogue and links back to Apple Music or
 * Apple Podcasts. Add Apple's official "Listen on" badge before public launch.
 */

export type SponsoredMediaKind = "album" | "single" | "podcast" | "playlist";

export interface SponsoredMedia {
  id: string;
  kind: SponsoredMediaKind;
  title: string;
  /** The artist or host. */
  by: string;
  /** Square cover art. Null draws a plain cover. */
  coverUrl: string | null;
  /** Where "Listen" goes: the release on Apple Music, Spotify or a podcast app. */
  url: string;
  /** Who paid, shown as "Sponsored · {sponsor}". Absent means we chose it: "Featured". */
  sponsor?: string;
  /** One line under the title: why it's here. */
  line?: string;
}

export interface FeaturedPlace {
  /** A NearbyGroup id. */
  groupId: string;
  /** Why it's featured, shown in place of its usual note. */
  line: string;
  /** Who paid, when someone has. */
  sponsor?: string;
}

export interface PlacementsView {
  media: SponsoredMedia[];
  places: FeaturedPlace[];
}

export const SPONSORED_KIND_LABEL: Record<SponsoredMediaKind, string> = {
  album: "Album",
  single: "Single",
  podcast: "Podcast",
  playlist: "Playlist",
};
