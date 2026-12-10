import { Burst } from "@/components/aurora/Burst";
import { AuroraRibbons } from "@/components/aurora/AuroraRibbons";
import { SpaceBackground } from "@/components/aurora/SpaceBackground";
import { Wordmark } from "./Wordmark";

/** The sky behind signing in and signing up. */
export function AuthFrame({ children }: { readonly children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center gap-7 overflow-hidden px-4 py-12">
      <SpaceBackground />
      <AuroraRibbons />
      <div className="relative z-10">
        <Wordmark />
      </div>
      <div className="relative z-10">
        <Burst size={900} delay={0.2} className="-z-10" />
        {children}
      </div>
    </main>
  );
}
