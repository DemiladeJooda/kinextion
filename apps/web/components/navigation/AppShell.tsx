/**
 * The frame around every page that isn't the marketing site: Today, your week,
 * a community, a room, Discover. The same night sky and the same bar, so
 * signing in doesn't feel like leaving for another product.
 */

import Link from "next/link";
import { SpaceBackground } from "@/components/aurora/SpaceBackground";
import { Wordmark } from "./Wordmark";

const WIDTHS = { narrow: "max-w-3xl", reading: "max-w-4xl", wide: "max-w-6xl" } as const;

export function AppShell({
  children,
  width = "narrow",
  back,
  actions,
}: {
  readonly children: React.ReactNode;
  readonly width?: keyof typeof WIDTHS;
  /** Where the page came from. Replaces the wordmark. */
  readonly back?: { readonly href: string; readonly label: string };
  readonly actions?: React.ReactNode;
}) {
  return (
    <div className="min-h-screen overflow-x-clip text-white">
      <SpaceBackground />
      <header className="sticky top-0 z-40 bg-[#070B14]/75 backdrop-blur-xl">
        <div className={`mx-auto flex h-14 items-center justify-between gap-4 px-6 ${WIDTHS[width]}`}>
          {back ? (
            <Link href={back.href} className="text-sm text-white/70 transition-colors hover:text-white">
              ← {back.label}
            </Link>
          ) : (
            <Wordmark />
          )}
          {actions ? <div className="flex items-center gap-5">{actions}</div> : null}
        </div>
        <div className="kx-aurora-line" aria-hidden />
      </header>
      <main className={`kx-arrive relative mx-auto px-6 py-10 sm:py-14 ${WIDTHS[width]}`}>{children}</main>
    </div>
  );
}

/** A surface on the night sky. */
export const PANEL = "rounded-2xl border border-white/10 bg-white/[0.045]";
export const LABEL = "text-xs font-semibold uppercase tracking-[0.14em] text-white/50";
