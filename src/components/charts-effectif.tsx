"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { GkStat, PlayerStat } from "@/lib/types";
import { TYPE_LABELS, fmtNum } from "@/lib/format";
import { C, SERIES_COLORS, axisProps, tooltipStyle } from "./chart-utils";
import { Card } from "./ui";
import Seg from "./Seg";

type Mode = "cum" | "moy";
const MODE_OPTS: { value: Mode; label: string }[] = [{ value: "cum", label: "Cumul" }, { value: "moy", label: "Moyenne / match" }];
const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? "s" : ""}`;
const AVG_NOTE = " Moyenne par match joué : total ÷ nombre de matchs joués.";

const pname = (p: PlayerStat) => `${p.numero != null ? `#${p.numero} ` : ""}${p.prenom} ${p.nom}`.trim();

type HRow = { name: string; label: string; [k: string]: string | number };
const END = "__end";
function HTip({ active, payload, label, unit, decimals }: any) {
  if (!active || !payload?.length) return null;
  const items = payload.filter((p: any) => p.dataKey !== END);
  return (
    <div style={{ ...tooltipStyle.contentStyle, background: "#fff", padding: "10px 12px" }}>
      <div style={tooltipStyle.labelStyle}>{label}</div>
      {items.map((p: any) => (
        <div key={p.dataKey} style={{ color: p.color }}>{p.name} : {fmtNum(p.value, decimals ?? 0)}{unit ?? ""}</div>
      ))}
    </div>
  );
}
function HBars({ rows, series, unit, decimals = 0 }: { rows: HRow[]; series: { key: string; name: string; color: string }[]; unit?: string; decimals?: number }) {
  if (!rows.length) return <p className="muted">Aucune donnée.</p>;
  const last = series.length - 1;
  const max = Math.max(1, ...rows.map((r) => series.reduce((s, x) => s + (Number(r[x.key]) || 0), 0)));
  const data = rows.map((r) => ({ ...r, [END]: max * 0.004 })); // segment quasi nul : permet d'afficher l'étiquette même à 0
  return (
    <>
      <div className="hscroll">
        <div style={{ height: rows.length * 36 + 24, minWidth: 640 }}>
          <ResponsiveContainer>
            <BarChart layout="vertical" data={data} margin={{ top: 2, right: 135, left: 4, bottom: 2 }} barCategoryGap="24%">
              <CartesianGrid stroke={C.grid} horizontal={false} />
              <XAxis type="number" {...axisProps} allowDecimals={decimals > 0} tickFormatter={(v: number) => fmtNum(v, decimals > 0 ? 1 : 0)} />
              <YAxis type="category" dataKey="name" width={200} {...axisProps} tick={{ fill: "#0f1b2d", fontSize: 13 }} interval={0} />
              <Tooltip cursor={{ fill: "rgba(47,107,196,.06)" }} content={(<HTip unit={unit} decimals={decimals} />) as any} />
              {series.map((s, i) => (
                <Bar key={s.key} dataKey={s.key} name={s.name} stackId="a" fill={s.color} radius={i === last ? [0, 6, 6, 0] : 0} />
              ))}
              <Bar dataKey={END} stackId="a" fill="transparent" isAnimationActive={false}>
                <LabelList
                  dataKey={END}
                  content={((p: any) => (
                    <text x={p.x + 8} y={p.y + p.height / 2} dy={4} fontSize={12.5} fontWeight={700} fill="#0f1b2d">
                      {rows[p.index]?.label}
                    </text>
                  )) as any}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      {series.length > 1 && (
        <div className="legend">
          {series.map((s) => <span key={s.key}><i className="dot" style={{ background: s.color }} />{s.name}</span>)}
        </div>
      )}
    </>
  );
}

export default function EffectifCharts({ players, gks, nbMatchs }: { players: PlayerStat[]; gks: GkStat[]; nbMatchs: number }) {
  const [tirMode, setTirMode] = useState<"all" | "no7" | "only7">("all");
  const [gkBase, setGkBase] = useState<"tirs" | "poss">("tirs");
  const [modeMin, setModeMin] = useState<Mode>("cum");
  const [modeButs, setModeButs] = useState<Mode>("cum");
  const [modePertes, setModePertes] = useState<Mode>("cum");
  const [modeDisc, setModeDisc] = useState<Mode>("cum");
  const [modeArr, setModeArr] = useState<Mode>("cum");

  const played = players.filter((p) => p.minutes > 0 || p.matchs > 0);
  const field = played.filter((p) => !p.isGK);

  const minutes = modeMin === "cum"
    ? [...played].sort((a, b) => b.minutes - a.minutes)
        .map((p) => ({ name: pname(p), label: `${fmtNum(p.minutes, 0)} min · ${plural(p.matchs, "match")}`, minutes: p.minutes }))
    : played.filter((p) => p.matchs > 0).map((p) => ({ p, v: p.minutes / p.matchs })).sort((a, b) => b.v - a.v)
        .map(({ p, v }) => ({ name: pname(p), label: `${fmtNum(v, 1)} min / match · ${plural(p.matchs, "match")}`, minutes: v }));

  const buts = modeButs === "cum"
    ? field.filter((p) => p.buts > 0).sort((a, b) => b.buts - a.buts || b.buts7 - a.buts7)
        .map((p) => ({ name: pname(p), label: p.buts7 ? `${p.buts} (dont ${p.buts7} à 7 m)` : `${p.buts}`, jeu: p.buts - p.buts7, sept: p.buts7 }))
    : field.filter((p) => p.buts > 0).map((p) => { const d = Math.max(1, p.matchs); return { p, tot: p.buts / d, sept: p.buts7 / d }; })
        .sort((a, b) => b.tot - a.tot)
        .map(({ p, tot, sept }) => ({ name: pname(p), label: sept > 0 ? `${fmtNum(tot, 1)} (dont ${fmtNum(sept, 1)} à 7 m)` : `${fmtNum(tot, 1)}`, jeu: tot - sept, sept }));

  const effRows = field
    .map((p) => {
      const b = tirMode === "all" ? p.buts : tirMode === "no7" ? p.buts - p.buts7 : p.buts7;
      const t = tirMode === "all" ? p.tirs : tirMode === "no7" ? p.tirs - p.tirs7 : p.tirs7;
      return { p, b, t, pct: t > 0 ? (b / t) * 100 : null };
    })
    .filter((r) => r.t > 0)
    .sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0) || b.t - a.t)
    .map((r) => ({ name: pname(r.p), label: `${fmtNum(r.pct, 0)} %  (${r.b}/${r.t})`, pct: r.pct ?? 0 }));

  const pertes = modePertes === "cum"
    ? field.filter((p) => p.matchs > 0).sort((a, b) => b.pertes - a.pertes)
        .map((p) => ({ name: pname(p), label: `${p.pertes}`, pertes: p.pertes }))
    : field.filter((p) => p.matchs > 0).map((p) => ({ p, v: p.pertes / p.matchs })).sort((a, b) => b.v - a.v)
        .map(({ p, v }) => ({ name: pname(p), label: `${fmtNum(v, 1)} · ${plural(p.matchs, "match")}`, pertes: v }));

  const discipline = modeDisc === "cum"
    ? players.filter((p) => p.matchs > 0 || p.minutes > 0 || p.exclusions > 0).sort((a, b) => b.exclusions - a.exclusions)
        .map((p) => ({ name: pname(p), label: `${p.exclusions}`, exclusions: p.exclusions }))
    : players.filter((p) => p.matchs > 0).map((p) => ({ p, v: p.exclusions / p.matchs })).sort((a, b) => b.v - a.v)
        .map(({ p, v }) => ({ name: pname(p), label: `${fmtNum(v, 2)} · ${plural(p.matchs, "match")}`, exclusions: v }));

  // ---- gardiens
  const gkPlayers = gks.map((g) => ({ g, p: players.find((x) => x.key === g.key)! })).filter((x) => x.p);
  const arrets = modeArr === "cum"
    ? [...gkPlayers].sort((a, b) => b.p.arrets - a.p.arrets)
        .map(({ p }) => ({ name: pname(p), label: `${p.arrets} arrêt${p.arrets > 1 ? "s" : ""}`, arrets: p.arrets }))
    : gkPlayers.filter(({ p }) => p.matchs > 0).map(({ p }) => ({ p, v: p.arrets / p.matchs })).sort((a, b) => b.v - a.v)
        .map(({ p, v }) => ({ name: pname(p), label: `${fmtNum(v, 1)} arrêts / match · ${plural(p.matchs, "match")}`, arrets: v }));
  const typeKeys = ["JEU_RAPIDE", "JEU_PLACE", "SANS_OPPOSITION", "SEPT_METRES", "TOTAL"];
  const pctOf = (s: { arrets: number; buts: number; possAdv: number } | undefined) => {
    if (!s) return null;
    const den = gkBase === "tirs" ? s.arrets + s.buts : s.possAdv;
    return den > 0 ? (s.arrets / den) * 100 : null;
  };
  const gkChart = typeKeys.map((t) => {
    const row: Record<string, any> = { type: t === "TOTAL" ? "Tous types" : TYPE_LABELS[t] ?? t };
    for (const { g } of gkPlayers) { const v = pctOf(g.byType[t]); row[g.key] = v === 0 ? 0.01 : v; }
    return row;
  });

  return (
    <div className="grid" style={{ gap: 20 }}>
      <Card
        title={modeMin === "cum" ? "Temps de jeu cumulé" : "Temps de jeu moyen par match"}
        sub={`Minutes jouées sur ${nbMatchs} match${nbMatchs > 1 ? "s" : ""} importé${nbMatchs > 1 ? "s" : ""}.${modeMin === "moy" ? AVG_NOTE : ""}`}
        right={<Seg options={MODE_OPTS} value={modeMin} onChange={setModeMin} />}
      >
        <HBars rows={minutes} series={[{ key: "minutes", name: "Minutes", color: C.brand }]} unit={modeMin === "cum" ? " min" : " min / match"} decimals={modeMin === "cum" ? 0 : 1} />
      </Card>

      <Card
        title={modeButs === "cum" ? "Buts cumulés" : "Buts moyens par match"}
        sub={`Buts marqués par joueur de champ ; la part des buts à 7 mètres est isolée.${modeButs === "moy" ? AVG_NOTE : ""}`}
        right={<Seg options={MODE_OPTS} value={modeButs} onChange={setModeButs} />}
      >
        <HBars rows={buts} series={[{ key: "jeu", name: "Buts (jeu)", color: C.brand }, { key: "sept", name: "Buts à 7 m", color: C.accent }]} decimals={modeButs === "cum" ? 0 : 1} />
      </Card>

      <Card
        title="Efficacité au tir"
        sub="Buts ÷ tirs, cumul de la saison (indicateur de ratio : pas de moyenne par match). Le détail (buts/tirs) figure à droite de chaque barre."
        right={<Seg options={[{ value: "all", label: "Tous tirs" }, { value: "no7", label: "Hors 7 m" }, { value: "only7", label: "7 m seuls" }]} value={tirMode} onChange={setTirMode} />}
      >
        <HBars rows={effRows} series={[{ key: "pct", name: "Efficacité", color: C.good }]} unit=" %" />
      </Card>

      <Card
        title={modePertes === "cum" ? "Pertes de balle cumulées" : "Pertes de balle moyennes par match"}
        sub={`Pertes de balle imputées à chaque joueur de champ.${modePertes === "moy" ? AVG_NOTE : ""}`}
        right={<Seg options={MODE_OPTS} value={modePertes} onChange={setModePertes} />}
      >
        <HBars rows={pertes} series={[{ key: "pertes", name: "Pertes de balle", color: C.bad }]} decimals={modePertes === "cum" ? 0 : 1} />
      </Card>

      <Card
        title={modeDisc === "cum" ? "Discipline" : "Discipline — moyenne par match"}
        sub={`${modeDisc === "cum" ? "Nombre cumulé" : "Nombre"} d'exclusions de 2 minutes subies par joueur.${modeDisc === "moy" ? AVG_NOTE : ""}`}
        right={<Seg options={MODE_OPTS} value={modeDisc} onChange={setModeDisc} />}
      >
        <HBars rows={discipline} series={[{ key: "exclusions", name: "Exclusions 2 min", color: C.accent }]} decimals={modeDisc === "cum" ? 0 : 2} />
      </Card>

      <Card
        title={modeArr === "cum" ? "Gardiens — arrêts cumulés" : "Gardiens — arrêts moyens par match"}
        sub={`Nombre d'arrêts par gardien sur la saison.${modeArr === "moy" ? AVG_NOTE : ""}`}
        right={<Seg options={MODE_OPTS} value={modeArr} onChange={setModeArr} />}
      >
        <HBars rows={arrets} series={[{ key: "arrets", name: "Arrêts", color: C.violet }]} decimals={modeArr === "cum" ? 0 : 1} />
      </Card>

      <Card
        title="Gardiens — % d'arrêt par type d'attaque"
        sub="Calculé depuis les logs de possessions adverses, gardien présent sur le terrain (indicateur de ratio : pas de moyenne par match)."
        right={<Seg options={[{ value: "tirs", label: "Sur tirs cadrés" }, { value: "poss", label: "Sur possessions adverses" }]} value={gkBase} onChange={setGkBase} />}
      >
        {gkPlayers.length === 0 ? <p className="muted">Aucune donnée.</p> : (
          <>
            <div style={{ height: 330 }}>
              <ResponsiveContainer>
                <BarChart data={gkChart} margin={{ top: 22, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke={C.grid} vertical={false} />
                  <XAxis dataKey="type" {...axisProps} />
                  <YAxis {...axisProps} unit=" %" />
                  <Tooltip {...tooltipStyle} formatter={((v: any, n: any) => [v == null ? "—" : `${fmtNum(v < 0.1 ? 0 : v, 1)} %`, n]) as any} />
                  {gkPlayers.map(({ g, p }, i) => (
                    <Bar key={g.key} dataKey={g.key} name={`${p.prenom} ${p.nom}`} fill={SERIES_COLORS[(i + 2) % SERIES_COLORS.length]} radius={[6, 6, 0, 0]}>
                      <LabelList dataKey={g.key} position="top" formatter={((v: any) => (v == null ? "" : `${fmtNum(v < 0.1 ? 0 : v, 0)}%`)) as any} style={{ fontSize: 11, fontWeight: 700, fill: "#0f1b2d" }} />
                    </Bar>
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="legend">
              {gkPlayers.map(({ g, p }, i) => <span key={g.key}><i className="dot" style={{ background: SERIES_COLORS[(i + 2) % SERIES_COLORS.length] }} />{p.prenom} {p.nom}</span>)}
            </div>
            <div className="tbl-wrap" style={{ marginTop: 14 }}>
              <table className="tbl">
                <thead>
                  <tr><th>Gardien · type</th><th>Arrêts</th><th>Buts encaissés</th><th>Possessions adverses</th><th>% d&apos;arrêt</th></tr>
                </thead>
                <tbody>
                  {gkPlayers.flatMap(({ g, p }) =>
                    typeKeys.map((t) => {
                      const s = g.byType[t];
                      return (
                        <tr key={`${g.key}-${t}`} className={t === "TOTAL" ? "tot" : ""}>
                          <td className="k">{t === "TOTAL" ? `${p.prenom} ${p.nom} — total` : `\u00A0\u00A0\u00A0${TYPE_LABELS[t] ?? t}`}</td>
                          <td>{s?.arrets ?? 0}</td><td>{s?.buts ?? 0}</td><td>{s?.possAdv ?? 0}</td><td>{pctOf(s) == null ? "—" : `${fmtNum(pctOf(s), 1)} %`}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <details className="defs" open>
              <summary>Deux bases de calcul</summary>
              <ul>
                <li><b>Sur tirs cadrés</b> : arrêts ÷ (arrêts + buts encaissés). C&apos;est le taux d&apos;arrêt usuel.</li>
                <li><b>Sur possessions adverses</b> : arrêts ÷ toutes les possessions adverses jouées pendant la présence du gardien (y compris ballons perdus ou tirs non cadrés). C&apos;est la base de la colonne « Tirs subis » des feuilles de match.</li>
                <li>Le gardien est identifié comme présent si son numéro figure parmi les 7 joueurs de la possession.</li>
              </ul>
            </details>
          </>
        )}
      </Card>
    </div>
  );
}
