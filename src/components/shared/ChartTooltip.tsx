type ChartTooltipProps = {
  active?: boolean;
  label?: string | number;
  payload?: { name?: string; value?: number | string; color?: string; payload?: { fill?: string } }[];
};

/**
 * Values in the foreground colour beside a swatch of their series. Writing the text in the series colour
 * failed contrast for some series in the light theme.
 */
export function ChartTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-card px-3 py-2 space-y-1">
      {label !== undefined && <p className="text-xs text-muted-foreground">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2 text-sm text-foreground">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: p.color ?? p.payload?.fill }} aria-hidden />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="font-semibold">{p.value}</span>
        </p>
      ))}
    </div>
  );
}
