"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MatchDetail } from "@/lib/types";
import { fmtSigned } from "@/lib/format";
import { C, axisProps, tooltipStyle } from "./chart-utils";
import { Card } from "./ui";
import { DmaLines } from "./charts-home";

export default function MatchCharts({ d }: { d: MatchDetail }) {
  const blocs = d.blocs.map((b) => ({ ...b, pour: b.pour ?? 0, contre: b.contre ?? 0, ecart: b.ecart ?? (b.pour ?? 0) - (b.contre ?? 0) }));
  return (
    <>
      <div className="grid g2 section">
        <Card title="Buts par bloc de temps" sub="Buts marqués et encaissés par période de jeu">
          <div style={{ height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={blocs} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid stroke={C.grid} vertical={false} />
                <XAxis dataKey="bloc" {...axisProps} />
                <YAxis {...axisProps} allowDecimals={false} />
                <Tooltip {...tooltipStyle} labelFormatter={(l) => `${l} min`} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="pour" name="Marqués" fill={C.brand} radius={[6, 6, 0, 0]} />
                <Bar dataKey="contre" name="Encaissés" fill={C.accent} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Écart par bloc de temps" sub="Buts marqués − buts encaissés">
          <div style={{ height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={blocs} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid stroke={C.grid} vertical={false} />
                <XAxis dataKey="bloc" {...axisProps} />
                <YAxis {...axisProps} allowDecimals={false} tickFormatter={(v) => fmtSigned(v)} />
                <ReferenceLine y={0} stroke="#9aa8bd" />
                <Tooltip {...tooltipStyle} formatter={((v: any) => [fmtSigned(v), "Écart"]) as any} labelFormatter={(l) => `${l} min`} />
                <Bar dataKey="ecart" radius={[6, 6, 0, 0]}>
                  {blocs.map((r, i) => <Cell key={i} fill={r.ecart >= 0 ? C.good : C.bad} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
      <div className="grid g2 section">
        <Card title="Évolution de l'écart" sub="Écart au score à chaque minute (positif = BHB devant)">
          <div style={{ height: 280 }}>
            <ResponsiveContainer>
              <AreaChart data={d.score} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                <CartesianGrid stroke={C.grid} vertical={false} />
                <XAxis dataKey="minute" {...axisProps} ticks={[0, 10, 20, 30, 40, 50, 60]} />
                <YAxis {...axisProps} allowDecimals={false} tickFormatter={(v) => fmtSigned(v)} />
                <ReferenceLine y={0} stroke="#9aa8bd" />
                <ReferenceLine x={30} stroke="#9aa8bd" strokeDasharray="4 4" />
                <Tooltip {...tooltipStyle} formatter={((v: any, n: any, item: any) => [`${fmtSigned(v)}  (${item.payload.bhb}-${item.payload.adv})`, "Écart"]) as any} labelFormatter={(l) => `${l}e minute`} />
                <Area type="stepAfter" dataKey="ecart" stroke={C.brand} fill={C.brand} fillOpacity={0.16} strokeWidth={2.4} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="DMA au cours du match" sub="DMA BHB et DMA adversaire, minute par minute">
          <DmaLines points={d.dma} height={280} />
        </Card>
      </div>
    </>
  );
}
