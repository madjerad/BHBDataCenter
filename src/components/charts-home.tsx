"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AttackTypeCounts, BlocPoint, DmaPoint, Scope } from "@/lib/types";
import { TYPE_LABELS, fmtNum, fmtSigned } from "@/lib/format";
import { C, axisProps, tooltipStyle } from "./chart-utils";
import { Card } from "./ui";
import Seg from "./Seg";

const SCOPE_OPTS: { value: Scope; label: string }[] = [
  { value: "all", label: "Tous" }, { value: "dom", label: "Domicile" }, { value: "ext", label: "Extérieur" },
];
const TYPE_MODE_OPTS: { value: "poss" | "buts"; label: string }[] = [
  { value: "poss", label: "Possessions" }, { value: "buts", label: "Buts" },
];
const ATTACK_TYPES = [
  { code: "JEU_RAPIDE", label: TYPE_LABELS.JEU_RAPIDE, color: C.brand },
  { code: "JEU_PLACE", label: TYPE_LABELS.JEU_PLACE, color: C.accent },
  { code: "SANS_OPPOSITION", label: TYPE_LABELS.SANS_OPPOSITION, color: C.teal },
  { code: "SEPT_METRES", label: TYPE_LABELS.SEPT_METRES, color: C.violet },
] as const;
type AttackCode = (typeof ATTACK_TYPES)[number]["code"];

function buildAttackTypeRows(blocs: BlocPoint[], pick: (b: BlocPoint) => AttackTypeCounts | undefined) {
  return blocs.map((b) => {
    const c = pick(b);
    const total = c ? ATTACK_TYPES.reduce((s, t) => s + c[t.code], 0) : 0;
    const row: Record<string, any> = { bloc: b.bloc, total, counts: c ?? null };
    for (const t of ATTACK_TYPES) {
      row[t.code] = total > 0 && c ? (c[t.code] / total) * 100 : 0;
    }
    return row;
  });
}

function DiamondDot({ cx, cy, active }: { cx?: number; cy?: number; active?: boolean }) {
  if (typeof cx !== "number" || typeof cy !== "number" || Number.isNaN(cx) || Number.isNaN(cy)) return null;
  const r = active ? 7 : 5.5;
  return (
    <polygon
      points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`}
      fill="#eab308"
      stroke="#a16207"
      strokeWidth={1.5}
    />
  );
}

export function BlocsCharts({ blocs, nb }: { blocs: Record<Scope, BlocPoint[]>; nb: Record<Scope, number> }) {
  const [scope, setScope] = useState<Scope>("all");
  const [mode, setMode] = useState<"moy" | "cum">("moy");
  const [typeMode, setTypeMode] = useState<"poss" | "buts">("poss");
  const [selectedType, setSelectedType] = useState<AttackCode | null>(null);
  const visibleTypes = selectedType ? ATTACK_TYPES.filter((t) => t.code === selectedType) : ATTACK_TYPES;
  const hasEff = (["all", "dom", "ext"] as Scope[]).some((s) =>
    blocs[s].some((b) => b.effTir !== undefined || b.effDef !== undefined || b.pertesCum !== undefined)
  );
  const hasAttackTypes = (["all", "dom", "ext"] as Scope[]).some((s) =>
    blocs[s].some((b) => b.bhbPossByType !== undefined || b.advPossByType !== undefined)
  );
  const data = blocs[scope].map((b) => ({
    bloc: b.bloc,
    pour: mode === "moy" ? b.pourMoy : b.pourCum,
    contre: mode === "moy" ? b.contreMoy : b.contreCum,
    ecart: mode === "moy" ? b.ecartMoy : b.ecartCum,
    effTir: b.effTir ?? null,
    pertesCum: b.pertesCum ?? 0,
    effDef: b.effDef ?? null,
    infCum: b.infCum ?? 0,
    bhbButs: b.bhbButs ?? 0,
    bhbTirs: b.bhbTirs ?? 0,
    advStops: b.advStops ?? 0,
    advPoss: b.advPoss ?? 0,
  }));
  const totBhbButs = data.reduce((s, r) => s + r.bhbButs, 0);
  const totBhbTirs = data.reduce((s, r) => s + r.bhbTirs, 0);
  const avgEffTir = totBhbTirs > 0 ? (totBhbButs / totBhbTirs) * 100 : null;
  const totAdvStops = data.reduce((s, r) => s + r.advStops, 0);
  const totAdvPoss = data.reduce((s, r) => s + r.advPoss, 0);
  const avgEffDef = totAdvPoss > 0 ? (totAdvStops / totAdvPoss) * 100 : null;

  const bhbTypeData = buildAttackTypeRows(blocs[scope], (b) => (typeMode === "poss" ? b.bhbPossByType : b.bhbButsByType));
  const advTypeData = buildAttackTypeRows(blocs[scope], (b) => (typeMode === "poss" ? b.advPossByType : b.advButsByType));

  const d = mode === "moy" ? 1 : 0;
  const tickDec = (v: number) =>
    Number.isInteger(v) ? 0 : Math.abs(v * 10 - Math.round(v * 10)) < 1e-6 ? 1 : 2;
  const controls = (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <Seg options={SCOPE_OPTS} value={scope} onChange={setScope} />
      <Seg options={[{ value: "moy", label: "Moyenne / match" }, { value: "cum", label: "Cumul" }]} value={mode} onChange={setMode} />
    </div>
  );
  const typeControls = (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <Seg options={SCOPE_OPTS} value={scope} onChange={setScope} />
      <Seg options={TYPE_MODE_OPTS} value={typeMode} onChange={setTypeMode} />
    </div>
  );
  const sub = `${nb[scope]} match${nb[scope] > 1 ? "s" : ""} · blocs de temps (minutes)`;
  if (!data.length) return <Card title="Analyse par bloc de temps">Aucune donnée.</Card>;
  return (
    <>
      <div className="grid g2">
        <Card title="Écart par bloc de temps" sub={`Buts marqués − buts encaissés · ${sub}`} right={controls}>
          <div style={{ height: 300 }}>
            <ResponsiveContainer>
              <BarChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid stroke={C.grid} vertical={false} />
                <XAxis dataKey="bloc" {...axisProps} />
                <YAxis
                  {...axisProps}
                  allowDecimals={mode === "moy"}
                  tickFormatter={(v) => fmtSigned(v, mode === "moy" ? tickDec(Number(v)) : 0)}
                />
                <ReferenceLine y={0} stroke="#9aa8bd" />
                <Tooltip {...tooltipStyle} formatter={((v: any) => [fmtSigned(v, d), "Écart"]) as any} labelFormatter={(l) => `${l} min`} />
                <Bar dataKey="ecart" radius={[6, 6, 0, 0]}>
                  {data.map((r, i) => <Cell key={i} fill={r.ecart >= 0 ? C.good : C.bad} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Buts marqués et encaissés par bloc" sub={sub}>
          <div style={{ height: 300 }}>
            <ResponsiveContainer>
              <BarChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid stroke={C.grid} vertical={false} />
                <XAxis dataKey="bloc" {...axisProps} />
                <YAxis
                  {...axisProps}
                  allowDecimals={mode === "moy"}
                  tickFormatter={(v) => fmtNum(v, mode === "moy" ? tickDec(Number(v)) : 0)}
                />
                <Tooltip {...tooltipStyle} formatter={((v: any, n: any) => [fmtNum(v, d), n]) as any} labelFormatter={(l) => `${l} min`} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="pour" name="Marqués" fill={C.brand} radius={[6, 6, 0, 0]} />
                <Bar dataKey="contre" name="Encaissés" fill={C.accent} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
      {hasEff && (
        <div className="grid g2" style={{ marginTop: 20 }}>
          <Card
            title="Efficacité au tir et pertes de balle par bloc"
            sub={`Buts ÷ tirs (%) et pertes de balle (cumul) · ${sub}`}
            right={<Seg options={SCOPE_OPTS} value={scope} onChange={setScope} />}
          >
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <ComposedChart data={data} margin={{ top: 12, right: 4, left: -8, bottom: 0 }}>
                  <CartesianGrid stroke={C.grid} vertical={false} />
                  <XAxis dataKey="bloc" {...axisProps} />
                  <YAxis
                    yAxisId="eff"
                    {...axisProps}
                    domain={[30, 80]}
                    ticks={[30, 40, 50, 60, 70, 80]}
                    allowDataOverflow
                    unit=" %"
                  />
                  <YAxis yAxisId="pertes" orientation="right" {...axisProps} allowDecimals={false} />
                  {avgEffTir != null && (
                    <ReferenceLine
                      yAxisId="eff"
                      y={avgEffTir}
                      stroke="#146c49"
                      strokeDasharray="5 5"
                      strokeWidth={1.8}
                      label={{ value: `Moy. ${fmtNum(avgEffTir, 1)} %`, position: "insideTopRight", fill: "#146c49", fontSize: 11, fontWeight: 600 }}
                    />
                  )}
                  <Tooltip
                    {...tooltipStyle}
                    formatter={((v: any, name: any, item: any) => {
                      if (item?.dataKey === "effTir") {
                        const row = item?.payload;
                        return [`${fmtNum(v, 1)} % (${row?.bhbButs ?? 0}/${row?.bhbTirs ?? 0})`, name];
                      }
                      return [fmtNum(v, 0), name];
                    }) as any}
                    labelFormatter={(l) => `${l} min`}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar yAxisId="eff" dataKey="effTir" name="Efficacité au tir (%)" fill={C.good} legendType="circle" radius={[6, 6, 0, 0]} />
                  <Line
                    yAxisId="pertes"
                    type="monotone"
                    dataKey="pertesCum"
                    name="Pertes de balle (cumul)"
                    stroke="#eab308"
                    strokeOpacity={0}
                    strokeWidth={0}
                    legendType="diamond"
                    dot={(p: any) => <DiamondDot key={`dot-${p.index}`} cx={p.cx} cy={p.cy} />}
                    activeDot={(p: any) => <DiamondDot key={`adot-${p.index}`} cx={p.cx} cy={p.cy} active />}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card
            title="Efficacité défensive et infériorités par bloc"
            sub={`Possessions adverses sans but encaissé ÷ possessions adverses et infériorités (cumul) · ${sub}`}
          >
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <ComposedChart data={data} margin={{ top: 12, right: 4, left: -8, bottom: 0 }}>
                  <CartesianGrid stroke={C.grid} vertical={false} />
                  <XAxis dataKey="bloc" {...axisProps} />
                  <YAxis
                    yAxisId="eff"
                    {...axisProps}
                    domain={[30, 70]}
                    ticks={[30, 40, 50, 60, 70]}
                    allowDataOverflow
                    unit=" %"
                  />
                  <YAxis yAxisId="inf" orientation="right" {...axisProps} allowDecimals={false} />
                  {avgEffDef != null && (
                    <ReferenceLine
                      yAxisId="eff"
                      y={avgEffDef}
                      stroke={C.brandDark}
                      strokeDasharray="5 5"
                      strokeWidth={1.8}
                      label={{ value: `Moy. ${fmtNum(avgEffDef, 1)} %`, position: "insideTopRight", fill: C.brandDark, fontSize: 11, fontWeight: 600 }}
                    />
                  )}
                  <Tooltip
                    {...tooltipStyle}
                    formatter={((v: any, name: any, item: any) => {
                      if (item?.dataKey === "effDef") {
                        const row = item?.payload;
                        return [`${fmtNum(v, 1)} % (${row?.advStops ?? 0}/${row?.advPoss ?? 0})`, name];
                      }
                      return [fmtNum(v, 0), name];
                    }) as any}
                    labelFormatter={(l) => `${l} min`}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar yAxisId="eff" dataKey="effDef" name="Efficacité défensive (%)" fill={C.brand} legendType="circle" radius={[6, 6, 0, 0]} />
                  <Line
                    yAxisId="inf"
                    type="monotone"
                    dataKey="infCum"
                    name="Infériorités (cumul)"
                    stroke="#eab308"
                    strokeOpacity={0}
                    strokeWidth={0}
                    legendType="diamond"
                    dot={(p: any) => <DiamondDot key={`inf-dot-${p.index}`} cx={p.cx} cy={p.cy} />}
                    activeDot={(p: any) => <DiamondDot key={`inf-adot-${p.index}`} cx={p.cx} cy={p.cy} active />}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}
      {hasAttackTypes && (
        <div className="grid g2" style={{ marginTop: 20 }}>
          {[
            {
              key: "bhb",
              title: "Types d'attaques BHB par bloc (%)",
              sub: `Répartition des ${typeMode === "poss" ? "possessions offensives" : "buts marqués"} par type d'attaque (cumul) · ${sub}`,
              right: typeControls,
              chartData: bhbTypeData,
            },
            {
              key: "adv",
              title: "Types d'attaques subis par bloc (%)",
              sub: `Répartition des ${typeMode === "poss" ? "possessions adverses" : "buts encaissés"} par type d'attaque (cumul) · ${sub}`,
              right: <Seg options={TYPE_MODE_OPTS} value={typeMode} onChange={setTypeMode} />,
              chartData: advTypeData,
            },
          ].map((cfg) => (
            <Card key={cfg.key} title={cfg.title} sub={cfg.sub} right={cfg.right}>
              <div style={{ height: 275 }}>
                <ResponsiveContainer>
                  <BarChart data={cfg.chartData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid stroke={C.grid} vertical={false} />
                    <XAxis dataKey="bloc" {...axisProps} />
                    {selectedType ? (
                      <YAxis
                        {...axisProps}
                        domain={[0, (max: number) => Math.min(100, Math.max(10, Math.ceil((max || 0) / 10) * 10))]}
                        unit=" %"
                      />
                    ) : (
                      <YAxis {...axisProps} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit=" %" />
                    )}
                    <Tooltip
                      {...tooltipStyle}
                      formatter={((v: any, name: any, item: any) => {
                        const row = item?.payload;
                        const cnt = row?.counts?.[item?.dataKey] ?? 0;
                        const tot = row?.total ?? 0;
                        return [`${fmtNum(v, 1)} % (${cnt}/${tot})`, name];
                      }) as any}
                      labelFormatter={(l) => `${l} min`}
                    />
                    {visibleTypes.map((t, i) => (
                      <Bar
                        key={t.code}
                        dataKey={t.code}
                        name={t.label}
                        stackId="a"
                        fill={t.color}
                        radius={i === visibleTypes.length - 1 ? [6, 6, 0, 0] : 0}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="legend" style={{ justifyContent: "center", gap: 8 }}>
                {ATTACK_TYPES.map((t) => {
                  const isSelected = selectedType === t.code;
                  const isDimmed = selectedType !== null && !isSelected;
                  return (
                    <button
                      key={t.code}
                      type="button"
                      onClick={() => setSelectedType((cur) => (cur === t.code ? null : t.code))}
                      title={isSelected ? "Cliquer pour afficher tous les types" : `Cliquer pour isoler : ${t.label}`}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "4px 10px",
                        borderRadius: 8,
                        border: `1px solid ${isSelected ? t.color : "#d9e2f1"}`,
                        background: isSelected ? "#eef3fc" : "#fff",
                        color: "#202c53",
                        fontSize: 12.5,
                        fontWeight: isSelected ? 700 : 500,
                        opacity: isDimmed ? 0.45 : 1,
                        cursor: "pointer",
                        transition: "0.15s",
                      }}
                    >
                      <i className="dot" style={{ background: t.color, marginRight: 0, borderRadius: "50%" }} />
                      {t.label}
                    </button>
                  );
                })}
                {selectedType !== null && (
                  <button
                    type="button"
                    onClick={() => setSelectedType(null)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 8,
                      border: "1px solid #d9e2f1",
                      background: "#f4f7fc",
                      color: "#4a5a78",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Tout afficher
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

export function DmaLines({ points, height = 320 }: { points: DmaPoint[]; height?: number }) {
  const vals = points.flatMap((p) => [p.bhb, p.adv]).filter((v): v is number => v != null);
  const lo = vals.length ? Math.max(0, Math.floor((Math.min(...vals) - 0.05) * 20) / 20) : 0;
  const hi = vals.length ? Math.min(1, Math.ceil((Math.max(...vals) + 0.05) * 20) / 20) : 1;
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <LineChart data={points} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="minute" {...axisProps} ticks={[1, 10, 20, 30, 40, 50, 60]} />
          <YAxis {...axisProps} domain={[lo, hi]} tickFormatter={(v) => fmtNum(v, 2)} />
          <ReferenceLine x={30} stroke="#9aa8bd" strokeDasharray="4 4" label={{ value: "Mi-temps", fill: "#7b8aa0", fontSize: 11, position: "insideTopRight" }} />
          <Tooltip {...tooltipStyle} formatter={((v: any, n: any) => [fmtNum(v, 3), n]) as any} labelFormatter={(l) => `${l}e minute`} />
          <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="bhb" name="DMA BHB" stroke={C.brand} strokeWidth={2.6} dot={false} connectNulls />
          <Line type="monotone" dataKey="adv" name="DMA Adversaire" stroke={C.accent} strokeWidth={2.6} dot={false} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DmaChart({ dma, nb }: { dma: Record<Scope, DmaPoint[]>; nb: Record<Scope, number> }) {
  const [scope, setScope] = useState<Scope>("all");
  return (
    <Card
      title="DMA moyenne au cours du match"
      sub={`DMA BHB et DMA adversaire, moyenne des matchs minute par minute (dernière valeur connue dans la minute) · ${nb[scope]} match${nb[scope] > 1 ? "s" : ""}`}
      right={<Seg options={SCOPE_OPTS} value={scope} onChange={setScope} />}
    >
      {dma[scope].length ? <DmaLines points={dma[scope]} /> : <p className="muted">Aucune donnée.</p>}
    </Card>
  );
}
