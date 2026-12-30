import { cn } from "@/lib/utils";

const HEIGHTS = [92, 80, 68, 56, 46, 38, 30];
const PLATE = 13;
const GAP = 4;

/**
 * The week as a loaded barbell: one pair of plates per planned workout,
 * solid once it is done.
 */
export function Barbell({ planned, done, className }: { planned: number; done: number; className?: string }) {
  const plates = HEIGHTS.slice(0, planned);
  return (
    <svg
      viewBox="0 0 320 100"
      className={cn("w-full", className)}
      role="img"
      aria-label={planned ? `${done} of ${planned} planned workouts done this week` : "No workouts planned this week"}
    >
      <rect x="6" y="47" width="308" height="6" rx="3" className="fill-line-strong" />
      {[1, -1].map((side) => (
        <g key={side} transform={side === 1 ? undefined : "translate(320) scale(-1 1)"}>
          <rect x="212" y="40" width="6" height="20" rx="2" className="fill-line-strong" />
          {plates.map((height, i) => {
            const loaded = i < done;
            return (
              <rect
                key={i} x={222 + i * (PLATE - 1 + GAP) + 1} y={50 - height / 2} width={PLATE - 2} height={height} rx="4"
                className={loaded ? "fill-lime" : "fill-bg stroke-line-strong"}
                strokeWidth={loaded ? 0 : 1.5} strokeDasharray={loaded ? undefined : "4 3"}
              />
            );
          })}
        </g>
      ))}
    </svg>
  );
}
