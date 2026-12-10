/**
 * Usage against cost, from the real database. Read-only.
 *
 *   pnpm --filter @kinextion/api usage:report          # last 28 days
 *   pnpm --filter @kinextion/api usage:report -- 7     # last 7 days
 *   pnpm --filter @kinextion/api usage:report -- 28 --json
 *
 * The same numbers as GET /api/admin/scaling. Costs are list-price
 * estimates: check the Anthropic, OpenAI and ElevenLabs dashboards for the
 * bill itself.
 */

import { prisma } from "@kinextion/database";
import { loadScalingMetrics } from "../src/lib/scaling-metrics.js";

const days = Math.min(365, Math.max(1, Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 28)));
const m = await loadScalingMetrics(days);

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(m, null, 2));
} else {
  const $ = (x: number | null) => (x === null ? "—" : `$${x < 1 ? x.toFixed(4) : x.toFixed(2)}`);
  const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 1000) / 10}%`);
  const n = (x: number | null) => (x === null ? "—" : x.toLocaleString("en-US"));
  const u = m.usage;
  const a = m.activity;
  console.log(`
Usage and cost — last ${m.window.days} days

People
  Active this window              ${n(u.monthlyActive)}   (last 7 days ${n(u.weeklyActive)}, average day ${n(u.averageDailyActive)})
  Stickiness (daily / window)     ${pct(u.stickiness)}
  Signed up                       ${n(u.signups)}   came back next day ${pct(u.cameBackNextDay)}, after a week ${pct(u.cameBackAfterAWeek)}
  Sessions                        ${n(u.sessions)}   ${n(u.sessionsPerActiveDay)} per person on a day they open it
  Median session                  ${u.medianSessionMinutes ?? "—"} min, ${u.avgScreensPerSession ?? "—"} screens
  Platforms                       ${u.platforms.map((p) => `${p.platform} ${p.people}`).join(", ") || "—"}
  Top screens                     ${u.topScreens.slice(0, 6).map((s) => `${s.screen} ${s.views}`).join(", ") || "—"}

What they did                     total   per person
  Messages to a guide             ${String(a.guideMessages).padStart(6)}   ${a.perActivePerson?.guideMessages ?? "—"}
  Habit logs                      ${String(a.habitLogs).padStart(6)}   ${a.perActivePerson?.habitLogs ?? "—"}
  Check-ins                       ${String(a.checkIns).padStart(6)}   ${a.perActivePerson?.checkIns ?? "—"}
  Workouts                        ${String(a.workouts).padStart(6)}   ${a.perActivePerson?.workouts ?? "—"}

API
  Requests                        ${n(m.api.requests)}   ${n(m.api.requestsPerActivePersonPerDay)} per person a day
  Average response                ${m.api.averageMs ?? "—"} ms   over 1s ${pct(m.api.slowShare)}
  Server errors                   ${pct(m.api.serverErrorRate)}   client errors ${pct(m.api.clientErrorRate)}
  Busiest hour                    ${m.api.busiestHour ? `${n(m.api.busiestHour.requests)} requests at ${m.api.busiestHour.hour}` : "—"}
  Where the time goes
${m.api.byTime.slice(0, 8).map((r) => `    ${`${r.method} ${r.route}`.padEnd(44)} ${String(r.requests).padStart(7)}  avg ${String(r.averageMs).padStart(5)} ms  max ${r.maxMs} ms`).join("\n") || "    —"}

Cost
  Spent                           ${$(m.costs.totalUsd)}   (Claude ${$(m.costs.aiUsd)}, voice and images ${$(m.costs.servicesUsd)})
  A month at this rate            ${$(m.costs.projectedMonthlyUsd)}
  Per active person, a month      ${$(m.costs.perActivePersonMonthlyUsd)}
  Per session                     ${$(m.costs.perSessionUsd)}   per guide message ${$(m.costs.perGuideMessageUsd)}
  Claude tokens per person a day  ${n(m.costs.aiTokensPerActivePersonPerDay)}
${m.costs.services.map((s) => `    ${`${s.service} ${s.task}`.padEnd(24)} ${$(s.usd).padStart(10)}  ${s.calls} calls, ${n(s.units)} ${s.unit}`).join("\n")}

If it grows like this (a straight line, so a first guess)
  people a month    a month       people a day   requests a day   busiest hour, per second
${m.projections.map((p) => `  ${n(p.monthlyActive).padStart(14)}    ${$(p.monthlyCostUsd).padStart(10)}    ${n(p.dailyActive).padStart(12)}   ${n(p.requestsPerDay).padStart(14)}   ${p.busiestHourPerSecond ?? "—"}`).join("\n")}
`);
}
await prisma.$disconnect();
