/**
 * Places on the Community map that aren't groups: free public courts, trails
 * and parks. The run clubs and studios come from the hand-verified list in
 * apps/api/src/jobs/seed-nearby-groups.ts.
 *
 * Nothing here claims a partnership. Each links to its own page: the city's
 * where there is one. Courts are the ones listed as free, first come, first
 * served. Coordinates from a one-time OpenStreetMap geocode (2026-12-06).
 */

export interface PublicPlace {
  readonly id: string;
  readonly name: string;
  readonly kind: "Courts" | "Open space";
  readonly note: string;
  readonly lat: number;
  readonly lng: number;
  readonly href: string;
}

export const PUBLIC_PLACES: readonly PublicPlace[] = [
  { id: "cole-courts", name: "Cole Park courts", kind: "Courts", note: "Free public pickleball", lat: 32.8228, lng: -96.7905, href: "https://www.dallasparks.org/facilities/facility/details/Cole-Park-446" },
  { id: "katy", name: "The Katy Trail", kind: "Open space", note: "Three and a half miles through Uptown", lat: 32.8025, lng: -96.8095, href: "https://katytraildallas.org/" },
  { id: "white-rock", name: "White Rock Lake", kind: "Open space", note: "A nine-mile loop the whole city shares", lat: 32.8295, lng: -96.7228, href: "https://www.dallasparks.org/235/White-Rock-Lake" },
  { id: "klyde", name: "Klyde Warren Park", kind: "Open space", note: "Free classes on the lawn", lat: 32.7893, lng: -96.8016, href: "https://www.klydewarrenpark.org/" },
  { id: "bishop", name: "Bishop Arts, Oak Cliff", kind: "Open space", note: "Walkable neighbourhood meeting point", lat: 32.7478, lng: -96.8279, href: "https://bishopartsdistrict.com/" },

  // Dallas
  { id: "bachman", name: "Bachman Lake", kind: "Open space", note: "A three-and-a-half-mile loop by Love Field", lat: 32.853976, lng: -96.866786, href: "https://dallasparks.org/250/Bachman-Lake" },
  { id: "kiest", name: "Kiest Park", kind: "Open space", note: "A 2.8-mile loop through 264 acres in Oak Cliff", lat: 32.707836, lng: -96.852816, href: "https://dallasparks.org/408/Loop-Trails" },
  { id: "northaven", name: "Northaven Trail", kind: "Open space", note: "About eight miles of trail across north Dallas", lat: 32.903061, lng: -96.819743, href: "https://en.wikipedia.org/wiki/Northaven_Trail" },
  { id: "lake-highlands-courts", name: "Lake Highlands North Park courts", kind: "Courts", note: "Free pickleball, permanent nets", lat: 32.883616, lng: -96.730023, href: "https://www.bounce.game/pickleball/city/dallas-texas-us/courts/tag/free" },
  { id: "kidd-springs-courts", name: "Kidd Springs courts", kind: "Courts", note: "Free public pickleball in Oak Cliff", lat: 32.752456, lng: -96.833587, href: "https://www.bounce.game/pickleball/city/dallas-texas-us/courts/tag/free" },

  // Addison and Richardson
  { id: "addison-circle", name: "Addison Circle Park", kind: "Open space", note: "Ten acres of open lawn in the middle of Addison", lat: 32.960811, lng: -96.827947, href: "https://parks.addisontx.gov/Parks-Trails-Art/Parks-Amenities-Map" },
  { id: "breckinridge", name: "Breckinridge Park", kind: "Open space", note: "Paved and dirt trails on Richardson's north side", lat: 32.991705, lng: -96.628963, href: "https://cor.net/departments/parks-recreation/parks-trails/trail-system" },
  { id: "spring-creek", name: "Spring Creek Nature Area", kind: "Open space", note: "Shaded woods and trail in the middle of Richardson", lat: 32.992492, lng: -96.702424, href: "https://cor.net/departments/parks-recreation/parks-trails/trail-system" },
  { id: "huffhines-courts", name: "Huffhines Rec Center courts", kind: "Courts", note: "Free public pickleball", lat: 32.948217, lng: -96.699628, href: "https://www.bounce.game/pickleball/city/richardson-texas-us/courts/tag/free" },

  // Plano and Frisco
  { id: "arbor-hills", name: "Arbor Hills Nature Preserve", kind: "Open space", note: "A paved loop with a real hill, and dirt trails off it", lat: 33.04857, lng: -96.852023, href: "https://plano.gov/1397/Arbor-Hills-Nature-Preserve" },
  { id: "oak-point", name: "Oak Point Park", kind: "Open space", note: "800 acres of paved and soft trail along Rowlett Creek", lat: 33.058146, lng: -96.671732, href: "https://www.visitplano.com/sports-facilities/oak-point-park-and-nature-preserve" },
  { id: "carpenter-courts", name: "Carpenter Park courts", kind: "Courts", note: "Free pickleball, first come, first served", lat: 33.06311, lng: -96.774557, href: "https://goldenracketacademy.com/free-public-pickleball-courts-plano/" },
  { id: "frisco-commons", name: "Frisco Commons Park", kind: "Open space", note: "63 acres with a paved trail round the lake", lat: 33.154061, lng: -96.814276, href: "https://www.friscotexas.gov/Facilities/Facility/Details/Frisco-Commons-Park-104" },
];
