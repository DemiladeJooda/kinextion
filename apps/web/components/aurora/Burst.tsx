/**
 * A burst of Kinextion's colours: two rings and a spray of light, once.
 *
 * Plain SVG and CSS so it costs nothing on a server-rendered page, and so the
 * stylesheet can drop it whole for anyone who asked for less motion. It marks
 * moments that mean something (the name landing, a new step, joining), never
 * decoration that loops.
 */

const AURORA_COLORS = ["#00C47A", "#0ABAB5", "#A855F7", "#3B82F6"] as const;
const SPARKS = 44;

/** Uneven but fixed, so server and browser draw the same spray. */
const spread = (i: number) => ((i * 47) % 29) / 29;

export function Burst({
  size = 520,
  colors = AURORA_COLORS,
  delay = 0,
  className = "",
}: {
  readonly size?: number | string;
  readonly colors?: readonly string[];
  /** Seconds before it goes off. */
  readonly delay?: number;
  readonly className?: string;
}) {
  return (
    <svg
      aria-hidden
      className={`kx-burst pointer-events-none absolute left-1/2 top-1/2 ${className}`}
      style={{ width: size, height: size, "--kx-delay": `${delay}s` } as React.CSSProperties}
      viewBox="-100 -100 200 200"
    >
      <circle className="kx-burst-ring" r={70} fill={colors[0]} style={{ filter: "blur(16px)", animationDelay: "var(--kx-delay)", "--kx-glow": 0.4 } as React.CSSProperties} />
      {[0, 1].map((i) => (
        <circle
          key={i}
          className="kx-burst-ring"
          r={92}
          fill="none"
          stroke={colors[i % colors.length]}
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
          style={{ animationDelay: `calc(var(--kx-delay) + ${i * 0.12}s)` }}
        />
      ))}
      {Array.from({ length: SPARKS }, (_, i) => (
        <g key={i} transform={`rotate(${((i * 360) / SPARKS + spread(i) * 9).toFixed(2)})`}>
          <line
            className="kx-burst-spark"
            x1={0}
            x2={(4 + spread(i + 5) * 9).toFixed(2)}
            stroke={colors[i % colors.length]}
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
            style={
              {
                "--kx-reach": `${(48 + spread(i + 11) * 38).toFixed(2)}px`,
                animationDelay: `calc(var(--kx-delay) + ${(spread(i + 3) * 0.08).toFixed(3)}s)`,
              } as React.CSSProperties
            }
          />
        </g>
      ))}
    </svg>
  );
}
