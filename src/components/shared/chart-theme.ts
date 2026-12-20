/**
 * Recharts styling from the theme tokens, so charts follow light/dark like everything else. These used to be
 * hard-coded dark-theme hsl() values, and brand red doubled as a data colour.
 */
export const chartSeries = (n: 1 | 2 | 3 | 4 | 5 | 6) => `hsl(var(--chart-${n}))`;

export const chartGrid = "hsl(var(--border))";

export const axisTick = { fill: "hsl(var(--muted-foreground))", fontSize: 12 };
