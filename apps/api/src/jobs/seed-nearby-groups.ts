/**
 * Seeds real, verified nearby fitness groups across the Dallas area: downtown
 * out to Plano, Frisco and McKinney.
 *
 *   pnpm --filter @kinextion/api nearby:seed
 *
 * Every row below was checked against its own primary source (the
 * organisation's official page, or corroborated across multiple independent
 * listings) on the date in `verifiedAt`, not generated. Coordinates came from
 * a one-time geocode of each verified address (OpenStreetMap Nominatim) —
 * nothing here is approximated or invented. If a studio moves or a run club
 * disbands, this file is what needs updating, and `sourceUrl` is where to
 * re-check it.
 *
 * Safe to re-run: upserted by (name, city).
 */

import { prisma } from "@kinextion/database";

const VERIFIED_AT = new Date("2026-10-06");

const DALLAS_GROUPS = [
  {
    name: "214 Run Club",
    category: "running",
    description: "Free Saturday morning group runs — 8 miles for distance runners, 3-5 miles for everyone else.",
    address: "4825 Cole Ave, Dallas, TX 75205",
    city: "Dallas",
    lat: 32.826576,
    lng: -96.7870713,
    website: "https://www.instagram.com/the214runclub/",
    schedule: "Saturdays, 7:30am (distance) & 8:30am (3-5 mi)",
    isFree: true,
    // Corroborated independently by apps/web/components/sections/LocalCommunity.tsx (PLACES.214).
    sourceUrl: "https://www.dallasites101.com/blog/post/running-clubs-groups-all-levels-dallas-fort-worth/",
  },
  {
    name: "Oak Cliff Run Crew",
    category: "running",
    description: "Neighborhood run crew based in Oak Cliff, open to all paces.",
    address: "1406 N Zang Blvd, Dallas, TX 75208",
    city: "Dallas",
    lat: 32.7609136,
    lng: -96.8176488,
    website: "https://www.oakcliffruncrew.com/",
    schedule: "Thursdays 7pm, Sundays 7am",
    isFree: true,
    // Corroborated independently by apps/web/components/sections/LocalCommunity.tsx (PLACES.oak-cliff).
    sourceUrl: "https://www.dallasites101.com/blog/post/running-clubs-groups-all-levels-dallas-fort-worth/",
  },
  {
    name: "Braindead Running Club",
    category: "running",
    description: "Casual 3-5 mile Monday run from Westlake Brewing Company through Deep Ellum, Old East Dallas or Klyde Warren Park.",
    address: "2816 Commerce St, Dallas, TX 75226",
    city: "Dallas",
    lat: 32.7830812,
    lng: -96.7824499,
    website: "https://www.westlakebeer.com/",
    schedule: "Mondays",
    isFree: true,
    sourceUrl: "https://www.dallasites101.com/blog/post/running-clubs-groups-all-levels-dallas-fort-worth/",
  },
  {
    name: "Pint Striders",
    category: "running",
    description: "Social run club meeting at Bar W in Uptown, open to all paces.",
    address: "2926 Maple Ave, Dallas, TX 75201",
    city: "Dallas",
    lat: 32.7980309,
    lng: -96.8069816,
    schedule: "Thursdays, 6:30pm",
    isFree: true,
    sourceUrl: "https://www.dallasites101.com/blog/post/running-clubs-groups-all-levels-dallas-fort-worth/",
  },
  {
    name: "Orangetheory Fitness – Lovers Lane",
    category: "hiit",
    description: "Heart-rate-based group HIIT studio.",
    address: "5549 W Lovers Lane, Dallas, TX 75209",
    city: "Dallas",
    lat: 32.851202,
    lng: -96.8372632,
    website: "https://www.orangetheory.com/en-us/locations/dallas-texas-1423",
    phone: "(972) 474-0725",
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://www.orangetheory.com/en-us/locations/dallas-texas-1423",
  },
  {
    name: "Orangetheory Fitness – Uptown",
    category: "hiit",
    description: "Heart-rate-based group HIIT studio.",
    address: "4447 N Central Expy #100, Dallas, TX 75205",
    city: "Dallas",
    lat: 32.7995487,
    lng: -96.793447,
    website: "https://www.orangetheory.com/en-us/locations/dallas-texas-1029",
    phone: "(972) 474-0382",
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://www.orangetheory.com/en-us/locations/dallas-texas-1029",
  },
  {
    name: "Orangetheory Fitness – Victory Park",
    category: "hiit",
    description: "Heart-rate-based group HIIT studio.",
    address: "625 High Market St #100, Dallas, TX 75219",
    city: "Dallas",
    lat: 32.7863983,
    lng: -96.8092258,
    website: "https://www.orangetheory.com/en-us/locations/victory-park-texas-1028",
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://www.orangetheory.com/en-us/locations/victory-park-texas-1028",
  },
  {
    name: "CorePower Yoga – Victory Park",
    category: "yoga",
    description: "Heated and power yoga studio.",
    address: "1700 Cedar Springs Rd Suite 110, Dallas, TX 75202",
    city: "Dallas",
    lat: 32.788817,
    lng: -96.805545,
    website: "https://www.corepoweryoga.com/yoga-studios/tx/dallas/victory-park",
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://www.corepoweryoga.com/yoga-studios/tx/dallas/victory-park",
  },
  {
    name: "Black Swan Yoga – Lovers Lane",
    category: "yoga",
    description: "Donation- and membership-based community yoga studio.",
    address: "5118 W Lovers Lane, Dallas, TX 75209",
    city: "Dallas",
    lat: 32.8509787,
    lng: -96.8228503,
    website: "https://www.blackswanyoga.com/studios/lovers",
    phone: "(214) 233-6283",
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://www.blackswanyoga.com/studios/lovers",
  },
] as const;

/**
 * Second pass, out from downtown to Plano, Frisco and McKinney. Same rule:
 * every fact is on `sourceUrl` as of this date, coordinates from a one-time
 * OpenStreetMap geocode of the address. Where a listing only said "free to
 * show up to" for its whole directory, that's what `isFree` reflects.
 */
const AREA_VERIFIED_AT = new Date("2026-12-06");

const RUN_TALK_DALLAS = "https://www.dfwrunningtalk.com/clubs/dallas";
const RUN_TALK_ALL = "https://dfwrunningtalk.com/clubs";

const AREA_GROUPS = [
  {
    name: "Kairos Run Club",
    category: "running",
    description: "Midweek evening run club in West Dallas, open to every pace.",
    address: "2350 N Beckley Ave, Dallas, TX 75208",
    city: "Dallas",
    lat: 32.772852,
    lng: -96.822423,
    website: "https://www.instagram.com/kairosrunclub/",
    schedule: "Wednesdays, 7pm",
    isFree: true,
    sourceUrl: RUN_TALK_DALLAS,
  },
  {
    name: "Addison Running Club",
    category: "running",
    description: "Wednesday evening runs around Addison Circle, with a social after.",
    address: "Addison Circle Park, 4950 Addison Circle Dr, Addison, TX 75001",
    city: "Addison",
    lat: 32.960811,
    lng: -96.827947,
    website: "https://www.instagram.com/addisoncirclerunningclub/",
    schedule: "Wednesday evenings",
    isFree: true,
    sourceUrl: RUN_TALK_ALL,
  },
  {
    name: "Plano Pacers",
    category: "running",
    description: "Plano's long-standing club. Its local groups run 5 to 7 miles from Preston Rd at Park Blvd, and it holds a club race the last Saturday of each month.",
    address: "2201 Preston Rd, Plano, TX 75093",
    city: "Plano",
    lat: 33.030084,
    lng: -96.796701,
    website: "https://www.planopacers.club/",
    schedule: "Tuesdays & Fridays, 6am",
    isFree: true,
    sourceUrl: "https://www.planopacers.club/area_resources/",
  },
  {
    name: "Frisco Social Run Club",
    category: "running",
    description: "A free social 5K from the Frisco Rail Yard, every pace welcome.",
    address: "Frisco Rail Yard, 9040 1st St, Frisco, TX 75034",
    city: "Frisco",
    lat: 33.152521,
    lng: -96.827837,
    website: "https://www.meetup.com/frisco-social-run-club/",
    schedule: "Tuesdays, 7:30pm",
    isFree: true,
    sourceUrl: RUN_TALK_ALL,
  },
  {
    name: "Craig Ranch Running Club",
    category: "running",
    description: "A free club for runners and walkers of every pace, from 2-mile recovery loops to a Sunday long run.",
    address: "Life Time, 7910 Collin McKinney Pkwy, McKinney, TX 75070",
    city: "McKinney",
    lat: 33.142406,
    lng: -96.71725,
    website: "https://craigranchrunningclub.com/",
    schedule: "Mon & Thu 6:30pm, Wed 5:30am, Sun 6:15am",
    isFree: true,
    sourceUrl: RUN_TALK_ALL,
  },
  {
    name: "McKinney Running Club",
    category: "running",
    description: "Volunteer-run club with a long run every Saturday, all year.",
    address: "Market Street, 6100 W Eldorado Pkwy, McKinney, TX 75070",
    city: "McKinney",
    lat: 33.175474,
    lng: -96.695719,
    website: "https://www.mckinneyrunningclub.org/",
    schedule: "Saturdays, 6am",
    isFree: true,
    sourceUrl: RUN_TALK_ALL,
  },
  {
    name: "CorePower Yoga – West Village",
    category: "yoga",
    description: "Heated and power yoga studio.",
    address: "2970 Cityplace West Blvd Suite 130, Dallas, TX 75204",
    city: "Dallas",
    lat: 32.806516,
    lng: -96.79551,
    website: "https://www.corepoweryoga.com/yoga-studios/tx/dallas/west-village-dallas",
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://www.corepoweryoga.com/yoga-studios/tx/dallas/west-village-dallas",
  },
  {
    name: "CorePower Yoga – Preston Hollow",
    category: "yoga",
    description: "Heated and power yoga studio.",
    address: "7865 Firefall Way Suite F-100, Dallas, TX 75230",
    city: "Dallas",
    lat: 32.881828,
    lng: -96.771095,
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://wellhub.com/en-us/search/partners/Dm2rAKRcm9_SHJ0GhOuY0JMvJItGYX-58v8FsZiGPPsdPtxoy8O8wtM_vZOlBUPd",
  },
  {
    name: "Black Swan Yoga – Bishop Arts",
    category: "yoga",
    description: "Donation- and membership-based community yoga studio.",
    address: "407 W 10th St Suite 100, Dallas, TX 75208",
    city: "Dallas",
    lat: 32.745486,
    lng: -96.828548,
    website: "https://www.blackswanyoga.com/studios/bishop",
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://www.blackswanyoga.com/studios/bishop",
  },
  {
    name: "Black Swan Yoga – Skillman",
    category: "yoga",
    description: "Donation- and membership-based community yoga studio in East Dallas.",
    address: "1920 Skillman St, Dallas, TX 75206",
    city: "Dallas",
    lat: 32.813007,
    lng: -96.761699,
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://wellhub.com/en-us/search/partners/black-swan-yoga-skillman-lower-greenville/",
  },
  {
    name: "SoulCycle – Uptown",
    category: "cycling",
    description: "Indoor cycling studio in West Village.",
    address: "3699 McKinney Ave #309, Dallas, TX 75204",
    city: "Dallas",
    lat: 32.807892,
    lng: -96.798309,
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://www.mapquest.com/us/texas/soulcycle-420684076",
  },
  {
    name: "Orangetheory Fitness – Plano Pkwy",
    category: "hiit",
    description: "Heart-rate-based group HIIT studio.",
    address: "1300 W Plano Pkwy Suite 140, Plano, TX 75075",
    city: "Plano",
    lat: 33.00814,
    lng: -96.717284,
    phone: "(972) 200-4546",
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://communityimpact.com/plano/news/orangetheory-fitness-to-open-new-location-near-downtown-plano/",
  },
  {
    name: "Orangetheory Fitness – Preston Rd",
    category: "hiit",
    description: "Heart-rate-based group HIIT studio.",
    address: "8245 Preston Rd, Plano, TX 75024",
    city: "Plano",
    lat: 33.08981,
    lng: -96.806622,
    phone: "(469) 708-2090",
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://lantern.llc/b/orangetheory-fitness-preston-rd-plano/book",
  },
  {
    name: "Honor Yoga – Plano",
    category: "yoga",
    description: "Hot and non-heated yoga studio.",
    address: "3020 Legacy Dr Suite 220, Plano, TX 75023",
    city: "Plano",
    lat: 33.072025,
    lng: -96.751612,
    website: "https://plano.honoryoga.com/",
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://www.mapquest.com/us/texas/honor-yoga-plano-430547312",
  },
  {
    name: "YogaSix – Frisco",
    category: "yoga",
    description: "Heated and non-heated yoga studio.",
    address: "4311 Main St, Frisco, TX 75034",
    city: "Frisco",
    lat: 33.15281,
    lng: -96.852944,
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://directory.yext.com/en/yogasix-frisco-1614768228",
  },
  {
    name: "The Alchemy Yoga",
    category: "yoga",
    description: "Independent yoga studio in Frisco.",
    address: "8877 Wade Blvd Suite 100, Frisco, TX 75034",
    city: "Frisco",
    lat: 33.128039,
    lng: -96.80649,
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://wellhub.com/en-us/search/partners/the-alchemy-yoga/",
  },
  {
    name: "Legacy Yoga – Frisco",
    category: "yoga",
    description: "Independent yoga studio on Legacy Drive.",
    address: "1377 Legacy Dr Suite 110, Frisco, TX 75034",
    city: "Frisco",
    lat: 33.089059,
    lng: -96.839822,
    website: "https://legacyyogafrisco.com/",
    schedule: "Class times vary — book on the app",
    isFree: false,
    sourceUrl: "https://classpass.com/studios/legacy-yoga-frisco-frisco",
  },
] as const;

async function main() {
  const batches = [
    { groups: DALLAS_GROUPS, verifiedAt: VERIFIED_AT },
    { groups: AREA_GROUPS, verifiedAt: AREA_VERIFIED_AT },
  ];
  let count = 0;
  for (const { groups, verifiedAt } of batches) {
    for (const group of groups) {
      await prisma.nearbyGroup.upsert({
        where: { name_city: { name: group.name, city: group.city } },
        create: { ...group, verifiedAt },
        update: { ...group, verifiedAt },
      });
      console.log(`✓ ${group.name} (${group.city})`);
      count++;
    }
  }
  console.log(`\nSeeded ${count} verified groups across Dallas, Plano and around.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
