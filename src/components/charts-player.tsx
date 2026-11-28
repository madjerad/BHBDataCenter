"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PlayerMatchRow } from "@/lib/types";
import { C, axisProps, tooltipStyle } from "./chart-utils";
import { Card } from "./ui";

export default function PlayerCharts({ rows, isGK }: { rows: PlayerMatchRow[]; isGK: boolean }) {
  const data = rows.map((r) => ({
    j: `J${r.journee}`, adv: r.adversaire, minutes: r.minutes ?? 0,
    jeu: (r.buts ?? 0) - (r.buts7 ?? 0), sept: r.buts7 ?? 0, pertes: r.pertes ?? 0, arrets: r.arrets ?? 0,
  }));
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
    <div className="grid g2 section">
      <Card title="Temps de jeu par match" sub="Minutes jouées">
        {chart(<Bar dataKey="minutes" name="Minutes" fill={C.brand} radius={[6, 6, 0, 0]} />)}
      </Card>
      {isGK ? (
        <Card title="Arrêts par match">{chart(<Bar dataKey="arrets" name="Arrêts" fill={C.violet} radius={[6, 6, 0, 0]} />)}</Card>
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
  );
}
