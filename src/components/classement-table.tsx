"use client";
import { useState } from "react";
import type { ClassementRow } from "@/lib/classement";
import type { Scope } from "@/lib/types";
import { fmtDateShort, fmtSigned } from "@/lib/format";
import { Card } from "./ui";
import Seg from "./Seg";
import TeamLogo from "./TeamLogo";

const SCOPE_OPTS: { value: Scope; label: string }[] = [
  { value: "all", label: "Général" },
  { value: "dom", label: "Domicile" },
  { value: "ext", label: "Extérieur" },
];

export default function ClassementTable({
  scopes,
  derniereJournee,
}: {
  scopes: Record<Scope, ClassementRow[]>;
  derniereJournee: number | null;
}) {
  const [scope, setScope] = useState<Scope>("all");
  const rows = scopes[scope];

  return (
    <Card
      title={`Classement ${scope === "all" ? "général" : scope === "dom" ? "à domicile" : "à l'extérieur"}`}
      sub={
        derniereJournee != null
          ? `À l'issue de la journée ${derniereJournee} · Barème : V = 3 pts, N = 2 pts, D = 1 pt`
          : "Barème : V = 3 pts, N = 2 pts, D = 1 pt"
      }
      right={<Seg options={SCOPE_OPTS} value={scope} onChange={setScope} />}
    >
      <div className="tbl-wrap">
        <table className="tbl cls-table">
          <thead>
            <tr>
              <th className="cls-pos">#</th>
              <th className="cls-club">Club</th>
              <th className="cls-pts" title="Points">Pts</th>
              <th title="Matchs joués">J</th>
              <th title="Matchs gagnés">G</th>
              <th title="Matchs nuls">N</th>
              <th title="Matchs perdus">P</th>
              <th title="Buts marqués">B+</th>
              <th title="Buts encaissés">B-</th>
              <th title="Différence de buts">Diff.</th>
              <th className="cls-forme" title="5 derniers résultats (du plus ancien au plus récent)">Forme</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.cle} className={r.isBhb ? "cls-bhb" : undefined}>
                <td className="cls-pos">
                  <span className={`cls-rank${r.rang === 1 ? " top1" : r.rang <= 3 ? " top3" : ""}`}>{r.rang}</span>
                </td>
                <td className="k cls-club">
                  <span className="match-cell">
                    <TeamLogo nom={r.nom} size={28} />
                    <span className="cls-name">{r.nom}</span>
                  </span>
                </td>
                <td className="cls-pts">{r.pts}</td>
                <td>{r.j}</td>
                <td>{r.g}</td>
                <td>{r.n}</td>
                <td>{r.p}</td>
                <td>{r.bp}</td>
                <td>{r.bc}</td>
                <td className={r.diff > 0 ? "pos" : r.diff < 0 ? "neg" : ""}>{fmtSigned(r.diff)}</td>
                <td className="cls-forme">
                  <div className="cls-fstrip" aria-label="5 derniers matchs">
                    {r.forme.length === 0 ? (
                      <span className="muted">—</span>
                    ) : (
                      r.forme.map((f, idx) => (
                        <span
                          key={f.matchId}
                          className={`cls-fpill f-${f.resultat}${idx === r.forme.length - 1 ? " last" : ""}`}
                          title={`J${f.journee} (${fmtDateShort(f.dateIso)}) · ${f.lieu === "Domicile" ? "Dom." : "Ext."} vs ${f.adversaire} : ${f.pour}–${f.contre}`}
                        >
                          {f.resultat}
                        </span>
                      ))
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="cls-legend">
        <span><i className="cls-fpill f-V">V</i> Victoire</span>
        <span><i className="cls-fpill f-N">N</i> Nul</span>
        <span><i className="cls-fpill f-D">D</i> Défaite</span>
        <span className="muted">· De gauche (plus ancien) à droite (dernier match joué). Survolez un badge pour le détail.</span>
      </div>
      <details className="defs">
        <summary>Règles de départage en cas d&apos;égalité</summary>
        <ul>
          <li><b>2 équipes à égalité :</b> confrontations directes (points, différence de buts, attaque), puis différence de buts générale, puis meilleure attaque.</li>
          <li><b>3 équipes ou plus à égalité :</b> mini-championnat entre les équipes concernées (points pris dans les confrontations directes, différence de buts puis meilleure attaque du mini-championnat), puis différence de buts et meilleure attaque générales.</li>
        </ul>
      </details>
    </Card>
  );
}
