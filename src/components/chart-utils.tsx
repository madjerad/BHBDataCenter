export const C = {
  brand: "#2f6bc4", brandDark: "#17407a", accent: "#e08a1e", good: "#1f9d6b", bad: "#d64545",
  grid: "#e8ecf3", axis: "#7b8aa0", violet: "#7a5bd1", teal: "#18a0a0",
};
export const axisProps = { stroke: C.axis, fontSize: 12, tickLine: false, axisLine: false } as const;
export const tooltipStyle = {
  contentStyle: { borderRadius: 12, border: "1px solid #e3e8f0", boxShadow: "0 8px 24px rgba(15,27,45,.12)", fontSize: 13 },
  labelStyle: { fontWeight: 700, color: "#0f1b2d" },
} as const;
export const SERIES_COLORS = [C.brand, C.accent, C.violet, C.teal, C.brandDark];
