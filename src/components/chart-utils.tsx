export const C = {
  brand: "#003399", brandDark: "#002d72", accent: "#e08a1e", good: "#1f9d6b", bad: "#d64545",
  grid: "#e3eaf5", axis: "#6c7f9e", violet: "#7a5bd1", teal: "#18a0a0",
};
export const axisProps = { stroke: C.axis, fontSize: 12, tickLine: false, axisLine: false } as const;
export const tooltipStyle = {
  contentStyle: { borderRadius: 12, border: "1px solid #d9e2f1", boxShadow: "0 8px 24px rgba(32,44,83,.12)", fontSize: 13 },
  labelStyle: { fontWeight: 700, color: "#202c53" },
} as const;
export const SERIES_COLORS = [C.brand, C.accent, C.violet, C.teal, C.brandDark];
