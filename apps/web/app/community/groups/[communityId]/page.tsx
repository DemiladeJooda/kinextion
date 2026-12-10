/**
 * A community's page.
 *
 * The community is the identity unit, so this is the richer profile: who's in
 * it, what it's discussing, and — the part that lasts — where its rooms have
 * landed over time, including the questions it has come back to.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { CycleResultView } from "@kinextion/shared";
import { AppShell } from "@/components/navigation/AppShell";
import { loadCommunity, loadHistory } from "@/lib/community-api";

export const dynamic = "force-dynamic";

const BACK = { href: "/community", label: "Your week" };

export async function generateMetadata({
  params,
}: {
  params: Promise<{ communityId: string }>;
}): Promise<Metadata> {
  const { communityId } = await params;
  const { data } = await loadCommunity(communityId);
  return { title: data ? `${data.community.name} · Kinextion` : "Community · Kinextion" };
}

function ResultBar({ result }: { result: CycleResultView }) {
  const slices = [
    { pct: result.agreePct, tone: "bg-[#00C47A]", label: "agree" },
    { pct: result.mixedPct, tone: "bg-[#3B82F6]", label: "mixed" },
    { pct: result.disagreePct, tone: "bg-[#A855F7]", label: "disagree" },
  ];
  return (
    <div>
      <div className="flex h-2 overflow-hidden rounded bg-white/10">
        {slices.map((s) => (
          <div key={s.label} className={s.tone} style={{ width: `${s.pct}%` }} title={`${s.pct}% ${s.label}`} />
        ))}
      </div>
      <p className="mt-2 text-sm tabular-nums text-white/55">
        {result.agreePct}% agree · {result.mixedPct}% mixed · {result.disagreePct}% disagree ·{" "}
        {result.voices} {result.voices === 1 ? "voice" : "voices"}
      </p>
    </div>
  );
}

export default async function CommunityPage({ params }: { params: Promise<{ communityId: string }> }) {
  const { communityId } = await params;
  const [detail, history] = await Promise.all([loadCommunity(communityId), loadHistory(communityId)]);

  if (!detail.data) {
    if (detail.unreachable) {
      return (
        <AppShell back={BACK}>
          <p className="py-16 text-center text-white/70">We can&apos;t reach this community right now.</p>
        </AppShell>
      );
    }
    notFound();
  }

  const { community, membership } = detail.data;
  const results = history.data?.results ?? [];
  const recurring = history.data?.recurring ?? [];

  return (
    <AppShell back={BACK}>
        <h1 className="text-3xl font-semibold sm:text-4xl text-white">{community.name}</h1>
        <p className="mt-2 text-white/70">
          {community.memberCount} {community.memberCount === 1 ? "member" : "members"}
          {membership ? ` · you've been here since ${new Date(membership.joinedAt).toLocaleDateString()}` : ""}
          {community.status === "forming" && community.foundersNeeded
            ? ` · ${community.foundersNeeded} more founders needed`
            : ""}
        </p>
        {community.description ? <p className="mt-4 text-white/80">{community.description}</p> : null}

        {recurring.length > 0 ? (
          <section className="mt-10">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-white/55">
              Questions this community came back to
            </h2>
            <div className="mt-4 space-y-6">
              {recurring.map((group) => (
                <div key={group.topicKey} className="rounded-2xl border border-white/10 bg-white/[0.045] p-5">
                  <p className="font-medium text-white">{group.text}</p>
                  <div className="mt-4 space-y-4">
                    {group.results.map((result) => (
                      <div key={result.weekKey}>
                        <p className="text-xs uppercase tracking-widest text-white/50">
                          {new Date(result.closedAt).toLocaleDateString(undefined, {
                            month: "long",
                            year: "numeric",
                          })}
                        </p>
                        <div className="mt-1">
                          <ResultBar result={result} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section className="mt-10">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-white/55">
            Where the rooms landed
          </h2>
          {results.length === 0 ? (
            <p className="mt-3 text-white/70">
              No weeks have closed yet. When one does, what the community thought stays here. The
              recordings don&apos;t.
            </p>
          ) : (
            <ul className="mt-4 space-y-4">
              {results.map((result) => (
                <li key={`${result.weekKey}-${result.topic.topicKey}`} className="rounded-2xl border border-white/10 bg-white/[0.045] p-5">
                  <p className="font-medium text-white">{result.topic.text}</p>
                  <p className="mt-1 text-xs uppercase tracking-widest text-white/50">{result.weekKey}</p>
                  <div className="mt-3">
                    <ResultBar result={result} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
    </AppShell>
  );
}
