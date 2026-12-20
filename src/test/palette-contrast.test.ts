import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guards the colour tokens in index.css against regressions: every pairing the UI actually uses must keep its WCAG
 * contrast in both themes. If a tweak fails here, adjust lightness until it passes rather than lowering a bar.
 */
// Vitest runs from the project root; import.meta.url is not a file URL under jsdom.
const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");

const tokensIn = (selector: string) => {
  const block = css.match(new RegExp(`\\n\\s*${selector.replace(".", "\\.")} \\{([^}]*)\\}`))?.[1] ?? "";
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([\d.]+ [\d.]+% [\d.]+%);/g)].map((m) => [m[1], m[2]]));
};

type RGB = [number, number, number];

const hslToRgb = (value: string): RGB => {
  const [h, s, l] = value.replace(/%/g, "").split(" ").map(Number);
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
};

const luminance = ([r, g, b]: RGB) => {
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

const contrast = (a: RGB, b: RGB) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const blend = (fg: RGB, bg: RGB, alpha: number): RGB => fg.map((v, i) => alpha * v + (1 - alpha) * bg[i]) as RGB;

describe.each([
  ["light", ":root"],
  ["dark", ".dark"],
])("%s theme", (_name, selector) => {
  const tokens = tokensIn(selector);
  const c = (name: string) => {
    expect(tokens[name], `--${name} missing from ${selector}`).toBeDefined();
    return hslToRgb(tokens[name]);
  };

  it.each(["background", "card", "popover", "secondary"])("body and muted text are readable on %s", (surface) => {
    expect(contrast(c("foreground"), c(surface))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c("muted-foreground"), c(surface))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["primary", "destructive", "success", "warning", "info", "alert", "heat"])("text on a solid %s fill is readable", (fill) => {
    expect(contrast(c(`${fill}-foreground`), c(fill))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["destructive", "success", "warning", "info"])("%s text and its /15 badge are readable on a card", (status) => {
    expect(contrast(c(status), c("card"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c(status), blend(c(status), c("card"), 0.15))).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps sidebar labels and the active item readable", () => {
    expect(contrast(c("sidebar-foreground"), c("sidebar-background"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c("sidebar-accent-foreground"), c("sidebar-accent"))).toBeGreaterThanOrEqual(4.5);
  });

  it("gives fields and focus rings a visible outline", () => {
    expect(contrast(c("input"), c("card"))).toBeGreaterThanOrEqual(3);
    expect(contrast(c("input"), c("secondary"))).toBeGreaterThanOrEqual(3);
    expect(contrast(c("ring"), c("background"))).toBeGreaterThanOrEqual(3);
  });

  it.each([1, 2, 3, 4, 5, 6])("chart series %i stands out from a card", (n) => {
    expect(contrast(c(`chart-${n}`), c("card"))).toBeGreaterThanOrEqual(3);
  });

  it("keeps brand red and danger red distinguishable", () => {
    expect(contrast(c("primary"), c("destructive"))).toBeGreaterThanOrEqual(1.25);
  });
});
