import { type CSSProperties, useEffect, useState } from "react";

export const CHART_COLORS = {
  axis: "hsl(var(--chart-axis))",
  grid: "hsl(var(--chart-grid))",
  plan: "hsl(var(--chart-plan))",
  baseline: "hsl(var(--chart-baseline))",
  dotRing: "hsl(var(--chart-dot-ring))",
} as const;

export const CHART_GRID_PROPS = {
  strokeDasharray: "3 3",
  stroke: "hsl(var(--chart-grid))",
  strokeOpacity: 0.85,
};

export const CHART_TICK_SM = {
  fontSize: 11,
  fill: "hsl(var(--chart-axis))",
};

export const CHART_TICK_MD = {
  fontSize: 12,
  fill: "hsl(var(--chart-axis))",
};

export const CHART_AXIS_LINE = {
  stroke: "hsl(var(--chart-grid))",
};

export const CHART_TOOLTIP_CONTENT_STYLE: CSSProperties = {
  backgroundColor: "hsl(var(--card))",
  borderColor: "hsl(var(--border))",
  borderRadius: "0.5rem",
  color: "hsl(var(--card-foreground))",
  boxShadow: "0 8px 24px -4px rgb(0 0 0 / 0.18)",
};

export const CHART_TOOLTIP_LABEL_STYLE: CSSProperties = {
  color: "hsl(var(--foreground))",
  fontWeight: 600,
  marginBottom: 4,
};

export const CHART_TOOLTIP_ITEM_STYLE: CSSProperties = {
  color: "hsl(var(--card-foreground))",
  padding: "1px 0",
};

export const CHART_BAR_CURSOR = {
  fill: "hsl(var(--chart-cursor-fill))",
  fillOpacity: 0.5,
};

export const CHART_LINE_CURSOR = {
  stroke: "hsl(var(--chart-cursor-line))",
  strokeWidth: 1.5,
  strokeDasharray: "4 4",
};

export function makeActiveDot(fill: string, radius = 6) {
  return {
    r: radius,
    fill,
    stroke: "hsl(var(--chart-dot-ring))",
    strokeWidth: 2.5,
  };
}

export const CHART_TOOLTIP_WRAPPER_STYLE: CSSProperties = {
  maxWidth: "calc(100vw - 24px)",
  zIndex: 30,
};

export function useCompactChart(breakpointPx = 640): boolean {
  const [compact, setCompact] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.innerWidth < breakpointPx;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(`(max-width: ${breakpointPx - 1}px)`);
    const update = () => setCompact(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [breakpointPx]);

  return compact;
}

export function makeStaticDot(fill: string, radius = 3.5) {
  return {
    r: radius,
    fill,
    stroke: "hsl(var(--card))",
    strokeWidth: 1.5,
  };
}
