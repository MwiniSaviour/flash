import type { ReactNode } from "react";

/**
 * The offline illustration: the ScalDive pulse mark becomes a route that
 * breaks into a dashed line at a live signal dot, with a map pin at the far
 * end. Drawn from design tokens so it reads as the same product as the app.
 */
export function OfflineIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 520 460"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <defs>
        <clipPath id="offline-map-clip">
          <rect x="64" y="52" width="400" height="360" rx="34" />
        </clipPath>
      </defs>

      <g transform="rotate(-2 264 232)">
        <g
          style={{
            filter: "drop-shadow(0 26px 42px color-mix(in srgb, var(--color-ink) 14%, transparent))",
          }}
        >
          <rect
            x="64"
            y="52"
            width="400"
            height="360"
            rx="34"
            className="fill-surface stroke-line"
            strokeWidth="1.6"
          />

          <g clipPath="url(#offline-map-clip)">
            <rect x="86" y="132" width="70" height="54" rx="14" className="fill-paper" />
            <rect x="292" y="84" width="86" height="58" rx="16" className="fill-paper" />
            <rect x="232" y="286" width="96" height="64" rx="16" className="fill-paper" />
            <rect x="98" y="254" width="58" height="70" rx="14" className="fill-paper" />

            <path
              d="M 70 205 C 150 188 218 224 300 196 C 352 178 398 150 468 166"
              className="stroke-paper-deep"
              strokeWidth="13"
              strokeLinecap="round"
            />
            <path
              d="M 136 58 C 160 150 118 250 176 420"
              className="stroke-paper-deep"
              strokeWidth="11"
              strokeLinecap="round"
            />
            <path
              d="M 330 58 C 316 146 384 222 338 420"
              className="stroke-paper-deep"
              strokeWidth="11"
              strokeLinecap="round"
            />
            <path
              d="M 64 322 C 170 340 300 320 464 342"
              className="stroke-line"
              strokeWidth="2"
              strokeDasharray="2 9"
              strokeLinecap="round"
            />

            <path
              d="M 150 354 C 166 314 204 314 220 276 C 226 262 230 252 238 244"
              className="stroke-brand"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              className="offline-route-dash stroke-brand"
              d="M 292 206 C 316 196 344 190 368 190 C 380 190 390 190 398 190"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray="1 12"
            />

            <circle cx="150" cy="354" r="11" className="fill-paper stroke-ink" strokeWidth="4" />

            <circle
              className="offline-ping-ring stroke-brand"
              cx="265"
              cy="225"
              r="10"
              strokeWidth="2"
            />
            <circle
              className="offline-ping-ring stroke-brand"
              cx="265"
              cy="225"
              r="10"
              strokeWidth="2"
              style={{ animationDelay: "1.2s" }}
            />
            <circle cx="265" cy="225" r="9.5" className="fill-brand" />
            <circle cx="265" cy="225" r="3.4" className="fill-surface" />

            <path
              d="M 404 190 C 404 190 438 150 438 124 C 438 105 423 92 404 92 C 385 92 370 105 370 124 C 370 150 404 190 404 190 Z"
              className="fill-brand"
            />
            <circle cx="404" cy="124" r="15" className="fill-surface" />
            <circle cx="404" cy="124" r="5.5" className="fill-ink" />

            <PulseBar x="96" y="88" height="12" width="6" opacity={0.82} delay="0s" />
            <PulseBar x="107" y="80" height="28" width="6.4" opacity={0.9} delay="0.16s" />
            <PulseBar x="118.6" y="72" height="44" width="6.8" opacity={1} delay="0.32s" />
            <PulseBar x="130.6" y="80" height="28" width="6.4" opacity={0.9} delay="0.48s" />
            <PulseBar x="142.2" y="88" height="12" width="6" opacity={0.82} delay="0.64s" />

            <rect x="90" y="376" width="76" height="27" rx="13.5" className="fill-ink" />
            <SvgText
              x="128"
              y="393.5"
              anchor="middle"
              className="fill-surface"
              size={10.5}
              spacing={1.2}
            >
              YOU
            </SvgText>
            <SvgText
              x="438"
              y="394"
              anchor="end"
              className="fill-muted-soft"
              size={9.5}
              spacing={1.6}
            >
              WA · UPPER WEST
            </SvgText>
          </g>
        </g>
      </g>
    </svg>
  );
}

function PulseBar({
  x,
  y,
  width,
  height,
  opacity,
  delay,
}: {
  x: string;
  y: string;
  width: string;
  height: string;
  opacity: number;
  delay: string;
}) {
  return (
    <rect
      className="offline-bar fill-brand"
      x={x}
      y={y}
      width={width}
      height={height}
      rx={Number(width) / 2}
      opacity={opacity}
      style={{ animationDelay: delay }}
    />
  );
}

function SvgText({
  x,
  y,
  anchor,
  className,
  size,
  spacing,
  children,
}: {
  x: string;
  y: string;
  anchor: "start" | "middle" | "end";
  className: string;
  size: number;
  spacing: number;
  children: ReactNode;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      className={className}
      fontFamily="Inter, system-ui, sans-serif"
      fontSize={size}
      fontWeight="700"
      letterSpacing={spacing}
    >
      {children}
    </text>
  );
}
