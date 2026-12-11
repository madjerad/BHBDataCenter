"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { BlocPoint, DmaPoint, Scope } from "@/lib/types";
import { fmtNum, fmtSigned } from "@/lib/format";
import { C, axisProps, tooltipStyle } from "./chart-utils";
import { Card } from "./ui";
import Seg from "./Seg";

const SCOPE_OPTS: { value: Scope; label: string }[] = [
  { value: "all", label: "Tous" }, { value: "dom", label: "Domicile" }, { value: "ext", label: "Extérieur" },
];

export function BlocsCharts({ blocs, nb }: { blocs: Record<Scope, BlocPoint[]>; nb: Record<Scope, number> }) {
  const [scope, setScope] = useState<Scope>("all");
  const [mode, setMode] = useState<"moy" | "cum">("moy");
  const hasEff = (["all", "dom", "ext"] as Scope[]).some((s) =>
    blocs[s].some((b) => b.effTir !== undefined || b.effDef !== undefined || b.pertesCum !== undefined)
  );
  const data = blocs[scope].map((b) => ({
    bloc: b.bloc,
    pour: mode === "moy" ? b.pourMoy : b.pourCum,
    contre: mode === "moy" ? b.contreMoy : b.contreCum,
    ecart: mode === "moy" ? b.ecartMoy : b.ecartCum,
    effTir: b.effTir ?? null,
    pertes: mode === "moy" ? (b.pertesMoy ?? 0) : (b.pertesCum ?? 0),
    effDef: b.effDef ?? null,
    bhbButs: b.bhbButs ?? 0,
    bhbTirs: b.bhbTirs ?? 0,
    advStops: b.advStops ?? 0,
    advPoss: b.advPoss ?? 0,
  }));
  const d = mode === "moy" ? 1 : 0;
  const controls = (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <Seg options={SCOPE_OPTS} value={scope} onChange={setScope} />
      <Seg options={[{ value: "moy", label: "Moyenne / match" }, { value: "cum", label: "Cumul" }]} value={mode} onChange={setMode} />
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
                <YAxis {...axisProps} tickFormatter={(v) => fmtSigned(v, 0)} />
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
                <YAxis {...axisProps} />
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
            sub={`Buts ÷ tirs (%) et pertes de balle (${mode === "moy" ? "moyenne / match" : "cumul"}) · ${sub}`}
            right={<Seg options={SCOPE_OPTS} value={scope} onChange={setScope} />}
          >
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <BarChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
                  <CartesianGrid stroke={C.grid} vertical={false} />
                  <XAxis dataKey="bloc" {...axisProps} />
                  <YAxis yAxisId="eff" {...axisProps} domain={[0, 100]} unit=" %" />
                  <YAxis yAxisId="pertes" orientation="right" {...axisProps} allowDecimals={mode === "moy"} />
                  <Tooltip
                    {...tooltipStyle}
                    formatter={((v: any, name: any, item: any) => {
                      if (item?.dataKey === "effTir") {
                        const row = item?.payload;
                        return [`${fmtNum(v, 1)} % (${row?.bhbButs ?? 0}/${row?.bhbTirs ?? 0})`, name];
                      }
                      return [fmtNum(v, d), name];
                    }) as any}
                    labelFormatter={(l) => `${l} min`}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <Bar yAxisId="eff" dataKey="effTir" name="Efficacité au tir (%)" fill={C.good} radius={[6, 6, 0, 0]} />
                  <Bar yAxisId="pertes" dataKey="pertes" name="Pertes de balle" fill={C.bad} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card
            title="Efficacité défensive par bloc"
            sub={`Possessions adverses sans but encaissé ÷ possessions adverses · ${sub}`}
          >
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid stroke={C.grid} vertical={false} />
                  <XAxis dataKey="bloc" {...axisProps} />
                  <YAxis {...axisProps} domain={[0, 100]} unit=" %" />
                  <Tooltip
                    {...tooltipStyle}
                    formatter={((v: any, name: any, item: any) => {
                      const row = item?.payload;
                      return [`${fmtNum(v, 1)} % (${row?.advStops ?? 0}/${row?.advPoss ?? 0})`, name];
                    }) as any}
                    labelFormatter={(l) => `${l} min`}
                  />
                  <Bar dataKey="effDef" name="Efficacité défensive" fill={C.brand} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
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
