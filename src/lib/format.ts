const nf = (d: number) =>
  new Intl.NumberFormat("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });

export function fmtNum(v: number | null | undefined, d = 1): string {
  return v == null || Number.isNaN(v) ? "—" : nf(d).format(v);
}
export function fmtPct(v: number | null | undefined, d = 0): string {
  return v == null || Number.isNaN(v) ? "—" : `${nf(d).format(v)} %`;
}
export function fmtSigned(v: number | null | undefined, d = 0): string {
  if (v == null || Number.isNaN(v)) return "—";
  const s = nf(d).format(Math.abs(v));
  return v > 0 ? `+${s}` : v < 0 ? `−${s}` : s;
}
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(y, m - 1, d)));
}
export function fmtDateShort(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", timeZone: "UTC" })
    .format(new Date(Date.UTC(y, m - 1, d)));
}
/** "2627" -> "2026-2027" */
export function saisonLabel(s: string): string {
  return /^\d{4}$/.test(s) ? `20${s.slice(0, 2)}-20${s.slice(2)}` : s;
}
export const TYPE_LABELS: Record<string, string> = {
  JEU_RAPIDE: "Jeu rapide",
  JEU_PLACE: "Jeu placé",
  SANS_OPPOSITION: "Sans opposition",
  SEPT_METRES: "7 mètres",
};
export function displayName(nom: string, prenom: string): string {
  return `${prenom} ${nom}`.trim();
}
/** "NAUDIN Théo" -> { nom: "NAUDIN", prenom: "Théo" } */
export function splitSourceName(s: string): { nom: string; prenom: string } {
  const t = s.trim().split(/\s+/);
  const i = t.findIndex((x) => x !== x.toUpperCase());
  return i <= 0 ? { nom: s.trim(), prenom: "" } : { nom: t.slice(0, i).join(" "), prenom: t.slice(i).join(" ") };
}
