type Props = {
  label: string;
  value: number | null | undefined;
  size?: number;
};

function colorFor(v: number | null | undefined): string {
  if (v == null) return "#94a3b8";
  if (v >= 70) return "#10b981";
  if (v >= 40) return "#f59e0b";
  return "#f43f5e";
}

export function ScoreRadial({ label, value, size = 80 }: Props) {
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = value == null ? 0 : Math.max(0, Math.min(100, value)) / 100;
  const dash = c * pct;
  const color = colorFor(value);
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke="hsl(var(--muted))"
            strokeWidth={stroke}
            fill="none"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c}`}
            fill="none"
            style={{ transition: "stroke-dasharray 400ms ease" }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-sm font-semibold">
          {value ?? "—"}
        </div>
      </div>
      <span className="text-xs text-muted-foreground capitalize">{label.replace(/_/g, " ")}</span>
    </div>
  );
}
