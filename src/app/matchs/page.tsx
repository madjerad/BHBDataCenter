import Link from "next/link";
import { getMatchs, getSaisonContext } from "@/lib/queries";
import { fmtDate, saisonLabel } from "@/lib/format";
import { Card, Empty, LieuBadge, ResultBadge } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Matchs" };

export default async function Matchs({ searchParams }: { searchParams: Promise<{ saison?: string }> }) {
  const { saison } = await getSaisonContext((await searchParams).saison);
  if (!saison) return <Empty>Aucune saison dans la base.</Empty>;
  const matchs = await getMatchs(saison);
  return (
    <>
      <div className="hero">
        <div>
          <div className="eyebrow">Saison {saisonLabel(saison)}</div>
          <h1>Matchs</h1>
          <p>Cliquez sur un match pour accéder à sa synthèse complète.</p>
        </div>
      </div>
      <Card>
        <div className="flush">
          {matchs.map((m) => {
            const inner = (
              <>
                <div className="jn">J{m.journee}</div>
                <div>
                  <div className="adv">{m.adversaire}</div>
                  <div className="dt">{fmtDate(m.dateIso)}</div>
                </div>
                <div className="hide-s"><LieuBadge lieu={m.lieu} /></div>
                <div className="hide-s">{m.importe ? <ResultBadge r={m.resultat} /> : <span className="badge b-N">À jouer / non importé</span>}</div>
                <div className="score">{m.importe ? `${m.scoreBhb} – ${m.scoreAdv}` : "—"}</div>
              </>
            );
            return m.importe ? (
              <Link key={m.id} href={`/matchs/${m.id}?saison=${saison}`} className="rowlink">{inner}</Link>
            ) : (
              <div key={m.id} className="rowlink off">{inner}</div>
            );
          })}
        </div>
      </Card>
    </>
  );
}
