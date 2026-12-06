import { WORLD_DOTS } from "@/components/landing/world-map-dots";

type WorldMapProps = {
  className?: string;
  routeFrom?: readonly [number, number];
  routeTo?: readonly [number, number];
};

export function WorldMap({ className, routeFrom, routeTo }: WorldMapProps) {
  return (
    <svg
      viewBox="0 0 240 120"
      className={className}
      role="presentation"
      aria-hidden="true"
      fill="none"
      preserveAspectRatio="xMidYMid meet"
    >
      <g fill="currentColor">
        {WORLD_DOTS.map(([x, y]) => (
          <circle key={`${x}:${y}`} cx={x} cy={y} r="0.8" />
        ))}
      </g>
      {routeFrom && routeTo ? (
        <path
          d={`M${routeFrom[0]} ${routeFrom[1]} Q ${(routeFrom[0] + routeTo[0]) / 2} ${
            Math.min(routeFrom[1], routeTo[1]) - 16
          } ${routeTo[0]} ${routeTo[1]}`}
          stroke="currentColor"
          className="text-[#f12850]"
          strokeWidth="0.7"
          strokeDasharray="2.4 2.8"
          strokeLinecap="round"
          opacity="0.55"
        />
      ) : null}
    </svg>
  );
}
