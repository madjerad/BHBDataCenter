"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { GkTypeStat, PlayerMatchRow } from "@/lib/types";
import { TYPE_LABELS, fmtNum } from "@/lib/format";
import { C, axisProps, tooltipStyle } from "./chart-utils";
import { Card } from "./ui";

const GK_TYPES = [
  { code: "JEU_RAPIDE", color: C.brand },
  { code: "JEU_PLACE", color: C.accent },
  { code: "SANS_OPPOSITION", color: C.teal },
  { code: "SEPT_METRES", color: C.violet },
] as const;

function pctOf(s: GkTypeStat | undefined): number | null {
  if (!s) return null;
  const den = s.arrets + s.buts;
  return den > 0 ? (s.arrets / den) * 100 : null;
}

function GkTip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div style={{ ...tooltipStyle.contentStyle, background: "#fff", padding: "10px 12px" }}>
      <div style={tooltipStyle.labelStyle}>{row?.j} · {row?.adv}</div>
      {payload.map((item: any) => {
        const stat: GkTypeStat | undefined = item.dataKey === "gkPct"
          ? row?.totStat
          : row?.stats?.[item.dataKey];
        const den = stat ? stat.arrets + stat.buts : 0;
        const pct = item.value == null ? null : item.value < 0.1 ? 0 : item.value;
        return (
          <div key={item.dataKey} style={{ color: item.color, marginTop: 2 }}>
            {item.name} : {pct == null ? "—" : `${fmtNum(pct, 1)} %`}
            {den > 0 ? ` (${stat!.arrets}/${den})` : ""}
          </div>
        );
      })}
    </div>
  );
}

export default function PlayerCharts({ rows, isGK }: { rows: PlayerMatchRow[]; isGK: boolean }) {
  const data = rows.map((r) => {
    const totStat = r.gkByType?.["TOTAL"];
    const totPct = pctOf(totStat);
    const byTypePct: Record<string, number | null> = {};
    const stats: Record<string, GkTypeStat | undefined> = {};
    for (const { code } of GK_TYPES) {
      const s = r.gkByType?.[code];
      stats[code] = s;
      const v = pctOf(s);
      byTypePct[code] = v === 0 ? 0.01 : v;
    }
    return {
      j: `J${r.journee}`,
      adv: r.adversaire,
      minutes: r.minutes ?? 0,
      jeu: (r.buts ?? 0) - (r.buts7 ?? 0),
      sept: r.buts7 ?? 0,
      pertes: r.pertes ?? 0,
      gkPct: totPct === 0 ? 0.01 : totPct,
      totStat,
      stats,
      ...byTypePct,
    };
  });
  if (!data.length) return null;

  const chart = (children: React.ReactNode, h = 240) => (
    <div style={{ height: h }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="j" {...axisProps} />
          <YAxis {...axisProps} allowDecimals={false} />
          <Tooltip {...tooltipStyle} labelFormatter={((l: any, p: any) => `${l} · ${p?.[0]?.payload?.adv ?? ""}`) as any} />
          {children}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <>
      <div className="grid g2 section">
        <Card title="Temps de jeu par match" sub="Minutes jouées">
          {chart(<Bar dataKey="minutes" name="Minutes" fill={C.brand} radius={[6, 6, 0, 0]} />)}
        </Card>
        {isGK ? (
          <Card title="% d'arrêt par match" sub="Arrêts ÷ (arrêts + buts encaissés), gardien présent sur le terrain">
            <div style={{ height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={data} margin={{ top: 20, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke={C.grid} vertical={false} />
                  <XAxis dataKey="j" {...axisProps} />
                  <YAxis {...axisProps} domain={[0, 100]} unit=" %" />
                  <Tooltip content={<GkTip />} />
                  <Bar dataKey="gkPct" name="% d'arrêt" fill={C.violet} radius={[6, 6, 0, 0]}>
                    <LabelList
                      dataKey="gkPct"
                      position="top"
                      formatter={((v: any) => (v == null ? "" : `${fmtNum(v < 0.1 ? 0 : v, 0)}%`)) as any}
                      style={{ fontSize: 11, fontWeight: 700, fill: "#202c53" }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        ) : (
          <Card title="Buts par match" sub="Dont buts à 7 m en orange">
            {chart(
              <>
                <Bar dataKey="jeu" name="Buts (jeu)" stackId="b" fill={C.brand} />
                <Bar dataKey="sept" name="Buts à 7 m" stackId="b" fill={C.accent} radius={[6, 6, 0, 0]} />
              </>
            )}
          </Card>
        )}
      </div>

      {isGK && (
        <div className="section">
          <Card
            title="% d'arrêt par match et par type d'attaque"
            sub="Arrêts ÷ (arrêts + buts encaissés) pour chacun des 4 types d'attaque, gardien présent sur le terrain."
          >
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <BarChart data={data} margin={{ top: 18, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke={C.grid} vertical={false} />
                  <XAxis dataKey="j" {...axisProps} />
                  <YAxis {...axisProps} domain={[0, 100]} unit=" %" />
                  <Tooltip content={<GkTip />} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  {GK_TYPES.map(({ code, color }) => (
                    <Bar
                      key={code}
                      dataKey={code}
                      name={TYPE_LABELS[code] ?? code}
                      fill={color}
                      radius={[5, 5, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
