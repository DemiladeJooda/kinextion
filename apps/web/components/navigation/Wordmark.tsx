import Link from "next/link";

/** The mark and name, as a link home. */
export function Wordmark() {
  return (
    <Link href="/" className="group flex items-center gap-1.5" aria-label="Kinextion home">
      <span
        aria-hidden
        className="text-lg font-extrabold leading-none"
        style={{
          backgroundImage: "linear-gradient(135deg, #00C47A 0%, #0ABAB5 100%)",
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
        }}
      >
        K
      </span>
      <span className="text-[15px] font-bold tracking-[-0.01em] text-white transition-opacity group-hover:opacity-80">
        Kinextion
      </span>
    </Link>
  );
}
