import Link from "next/link";
import { getMatchs, getSaisonContext } from "@/lib/queries";
import { fmtDateShort, saisonLabel } from "@/lib/format";
import { Empty, LieuBadge, ResultBadge } from "@/components/ui";
import TeamLogo from "@/components/TeamLogo";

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
          <p>Cliquez sur un match importé pour accéder à sa synthèse complète.</p>
        </div>
      </div>

      <div className="upc">
        {matchs.map((m) => {
          const content = (
            <>
              <div className="mcard-top">
                <TeamLogo nom={m.nomFfhb ?? m.adversaire.toUpperCase()} size={44} />
                <div className="upc-t">
                  <div className="adv">{m.adversaire}</div>
                  <div className="dt">J{m.journee} · {fmtDateShort(m.dateIso)}</div>
                </div>
              </div>
              <div className="mcard-foot">
                <div className="mcard-badges">
                  <LieuBadge lieu={m.lieu} />
                  {m.importe ? <ResultBadge r={m.resultat} /> : <span className="badge b-N">À jouer</span>}
                </div>
                <div className="mcard-score">{m.importe ? `${m.scoreBhb} – ${m.scoreAdv}` : "—"}</div>
              </div>
            </>
          );

          return m.importe ? (
            <Link key={m.id} href={`/matchs/${m.id}?saison=${saison}`} className="upc-item mcard">
              {content}
            </Link>
          ) : (
            <div key={m.id} className="upc-item mcard off">
              {content}
            </div>
          );
        })}
      </div>
    </>
  );
}
