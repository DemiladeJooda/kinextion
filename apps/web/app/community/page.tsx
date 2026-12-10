/**
 * Your week.
 *
 * Which community you're sitting with, what stage it's at, and the one thing
 * to do next.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import type { BallotView, CycleView, WeekView } from "@kinextion/shared";
import { loadBallot, loadMyWeek } from "@/lib/community-api";
import { AppShell } from "@/components/navigation/AppShell";
import { WeekActions } from "@/components/community/WeekActions";

export const metadata: Metadata = { title: "Your week · Kinextion" };
export const dynamic = "force-dynamic";

const STAGE_COPY: Record<CycleView["stage"], string> = {
  scheduled: "Opens soon",
  gathering: "Collecting what's on people's minds",
  voting: "Choosing the question",
  open: "The room is open",
  closed: "Closed, results coming",
  settled: "Where the room landed",
};

function localTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
  });
}

function CycleCard({ cycle }: { cycle: CycleView }) {
  const spoken = cycle.you.response === "submitted";
  return (
    <li className="rounded-2xl border border-white/10 bg-white/[0.045] p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-semibold text-white">{cycle.community.name}</p>
          <p className="text-sm text-white/55">{STAGE_COPY[cycle.stage]}</p>
        </div>
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs tabular-nums text-white/70">
          {cycle.weekKey}
        </span>
      </div>

      {cycle.topic ? (
        <p className="mt-4 text-lg font-medium leading-snug text-white">{cycle.topic.text}</p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {cycle.topic ? (
          <Link
            href={`/community/rooms/${cycle.topic.id}`}
            className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-[#05070F]"
          >
            {spoken ? "Open the room" : "See the question"}
          </Link>
        ) : null}
        <Link
          href={`/community/groups/${cycle.community.id}`}
          className="text-sm text-white/70 underline-offset-4 hover:underline"
        >
          About {cycle.community.name}
        </Link>
      </div>

      {cycle.stage === "open" ? (
        <p className="mt-3 text-sm text-white/55">
          {spoken
            ? `You've spoken. The room closes ${localTime(cycle.closesAt)}.`
            : `Share your own response to open the room. It closes ${localTime(cycle.closesAt)}.`}
        </p>
      ) : null}
    </li>
  );
}

function Actions() {
  return (
    <>
      <Link href="/dashboard" className="text-sm text-white/70 transition-colors hover:text-white">
        Today
      </Link>
      <Link href="/discover" className="text-sm text-white/70 transition-colors hover:text-white">
        Discover
      </Link>
      <UserButton />
    </>
  );
}

async function ballotsFor(week: WeekView): Promise<Record<string, BallotView>> {
  const ids = week.cycles.map((c) => c.ballotId).filter((id): id is string => !!id);
  const loaded = await Promise.all(ids.map((id) => loadBallot(id)));
  return Object.fromEntries(
    loaded.flatMap((result) => (result.data ? [[result.data.id, result.data] as const] : []))
  );
}

export default async function CommunityWeekPage() {
  const { data, unreachable } = await loadMyWeek();

  if (!data) {
    return (
      <AppShell actions={<Actions />}>
        <div className="py-16 text-center">
          <h1 className="text-2xl font-semibold text-white">Your week</h1>
          <p className="mt-3 text-white/70">
            {unreachable ? "We can't reach your communities right now." : "Nothing to show yet."}
          </p>
        </div>
      </AppShell>
    );
  }

  const [currentBallots, nextBallots] = await Promise.all([ballotsFor(data.current), ballotsFor(data.next)]);
  const hasAny = data.current.cycles.length > 0 || data.next.cycles.length > 0;

  return (
    <AppShell actions={<Actions />}>
        <h1 className="text-3xl font-semibold sm:text-4xl text-white">Your week</h1>
        <p className="mt-2 text-white/70">
          One community a week, one question, one response. Recording happens in the app.
        </p>

        {!hasAny ? (
          <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.045] p-8">
            <p className="font-medium text-white">You&apos;re not in a community yet.</p>
            <p className="mt-2 text-sm text-white/70">
              Communities start with people who already know each other. Six of them have to agree
              it&apos;s real before it exists. You can start one, or ask to join one, in the app.
            </p>
            <Link href="/discover" className="mt-4 inline-block text-sm text-white underline underline-offset-4">
              Listen to some public conversations first
            </Link>
          </div>
        ) : (
          <div className="mt-8 space-y-10">
            {/* Only when there's actually a choice to make. A community founded
                mid-week has no room until next week, and an empty chooser with
                nothing but "sit this out" reads as something being broken. */}
            {data.current.cycles.length > 0 ? (
              <section className="rounded-2xl border border-white/10 bg-white/[0.045] p-5">
                <WeekActions
                  weekKey={data.current.weekKey}
                  weekLabel="This week"
                  cycles={data.current.cycles}
                  chosenCommunityId={data.current.choice?.communityId ?? null}
                  locked={data.current.choice?.locked ?? false}
                  ballots={currentBallots}
                />
              </section>
            ) : (
              <section className="rounded-2xl border border-white/10 bg-white/[0.045] p-5">
                <p className="text-sm text-white/70">
                  No room this week: your community joined after this week&apos;s question was
                  chosen. Next week&apos;s is below.
                </p>
              </section>
            )}

            {data.current.cycles.length > 0 ? (
              <section>
                <h2 className="text-sm font-semibold uppercase tracking-widest text-white/55">This week</h2>
                <ul className="mt-3 space-y-3">
                  {data.current.cycles.map((cycle) => (
                    <CycleCard key={cycle.id} cycle={cycle} />
                  ))}
                </ul>
              </section>
            ) : null}

            {data.next.cycles.length > 0 ? (
              <section>
                <h2 className="text-sm font-semibold uppercase tracking-widest text-white/55">Next week</h2>
                <ul className="mt-3 space-y-3">
                  {data.next.cycles.map((cycle) => (
                    <CycleCard key={cycle.id} cycle={cycle} />
                  ))}
                </ul>
                <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.045] p-5">
                  <WeekActions
                    weekKey={data.next.weekKey}
                    weekLabel="Next week"
                    cycles={data.next.cycles}
                    chosenCommunityId={data.next.choice?.communityId ?? null}
                    locked={data.next.choice?.locked ?? false}
                    ballots={nextBallots}
                  />
                </div>
              </section>
            ) : null}
          </div>
        )}
    </AppShell>
  );
}
