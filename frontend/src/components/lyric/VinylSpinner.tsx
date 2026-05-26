interface VinylSpinnerProps {
  size?: number;
  spinning?: boolean;
}

export default function VinylSpinner({ size = 120, spinning = true }: VinylSpinnerProps) {
  return (
    <div
      className={spinning ? 'vinyl-spin' : ''}
      style={{ width: size, height: size, flexShrink: 0 }}
    >
      <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" width={size} height={size}>
        {/* Outer disc */}
        <circle cx="50" cy="50" r="49" fill="#111113" stroke="#1e1e22" strokeWidth="0.5" />

        {/* Groove rings */}
        {[44, 40, 36, 32, 28, 24, 20, 16].map((r) => (
          <circle
            key={r}
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.04)"
            strokeWidth="0.8"
          />
        ))}

        {/* Subtle label area */}
        <circle cx="50" cy="50" r="14" fill="#1a1a1c" />
        <circle cx="50" cy="50" r="13" fill="none" stroke="rgba(200,146,42,0.15)" strokeWidth="0.5" />

        {/* Gold accent lines on label */}
        <circle cx="50" cy="50" r="10" fill="none" stroke="rgba(200,146,42,0.1)" strokeWidth="0.4" />

        {/* Center spindle hole */}
        <circle cx="50" cy="50" r="2.5" fill="#060608" stroke="rgba(200,146,42,0.3)" strokeWidth="0.5" />

        {/* Highlight sheen */}
        <ellipse
          cx="35"
          cy="30"
          rx="12"
          ry="8"
          fill="url(#sheen)"
          opacity="0.06"
          transform="rotate(-30 35 30)"
        />

        <defs>
          <radialGradient id="sheen" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="white" stopOpacity="1" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>
    </div>
  );
}
