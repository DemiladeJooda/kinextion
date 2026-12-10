import Link from "next/link";
import { AppShell } from "@/components/navigation/AppShell";

export default function NotFound() {
  return (
    <AppShell>
      <div className="py-24 text-center">
        <h1 className="text-3xl font-semibold sm:text-4xl">There&apos;s nothing here.</h1>
        <p className="mx-auto mt-4 max-w-md text-white/65">
          The page may have moved, or the conversation may have ended. Recordings don&apos;t stay forever.
        </p>
        <Link href="/" className="mt-8 inline-block rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#05070F]">
          Back to Kinextion
        </Link>
      </div>
    </AppShell>
  );
}
