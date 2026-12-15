import type { ReactNode } from "react";
import type { KpiRow } from "@/lib/types";
import { fmtNum, fmtPct } from "@/lib/format";

export function ResultBadge({ r }: { r: "V" | "N" | "D" | null }) {
  if (!r) return null;
  return <span className={`badge b-${r}`}>{r === "V" ? "Victoire" : r === "D" ? "Défaite" : "Nul"}</span>;
}
export function LieuBadge({ lieu }: { lieu: string }) {
  return <span className={`badge ${lieu === "Domicile" ? "b-dom" : "b-ext"}`}>{lieu}</span>;
}
export function Tile({ value, unit, label }: { value: ReactNode; unit?: string; label: string }) {
  return (
    <div className="tile">
      <div className="v">{value}{unit && <small>{unit}</small>}</div>
      <div className="l">{label}</div>
    </div>
  );
}
export function Card({ title, sub, right, children }: { title?: string; sub?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      {(title || right) && (
        <div className="card-h">
          <div>
            {title && <h2>{title}</h2>}
            {sub && <p>{sub}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="card empty">{children}</div>;
}

export function KpiTable({ rows, nb }: { rows: KpiRow[]; nb: { all: number; dom: number; ext: number } }) {
  const f = (r: KpiRow, v: number | null) => (r.format === "pct" ? fmtPct(v, 0) : fmtNum(v, 1));
  return (
    <div className="tbl-wrap">
      <table className="tbl kpi-table">
        <thead>
          <tr>
            <th />
            <th><span className="long">Moyenne </span>générale<br /><span className="muted">{nb.all} match{nb.all > 1 ? "s" : ""}</span></th>
            <th><span className="long">Moyenne </span>domicile<br /><span className="muted">{nb.dom} match{nb.dom > 1 ? "s" : ""}</span></th>
            <th><span className="long">Moyenne </span>extérieur<br /><span className="muted">{nb.ext} match{nb.ext > 1 ? "s" : ""}</span></th>
            <th><span className="long">Moyenne </span>Saison 25-26<br /><span className="muted">référence</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <td className="k"><span title={r.hint}>{r.label}</span></td>
              <td className="col-all">{f(r, r.all)}</td>
              <td>{f(r, r.dom)}</td>
              <td>{f(r, r.ext)}</td>
              <td className="muted">{r.ref2526 == null ? "N/A" : f(r, r.ref2526)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
