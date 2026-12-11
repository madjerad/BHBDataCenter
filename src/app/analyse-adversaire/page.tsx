import Link from "next/link";
import { getSaisonContext } from "@/lib/queries";
import { getAnalyseAdversaire, getUpcomingMatches } from "@/lib/analyse";
import { fmtDate, fmtDateShort, saisonLabel } from "@/lib/format";
import { Empty, LieuBadge } from "@/components/ui";
import TeamLogo from "@/components/TeamLogo";
import { BlocsCharts } from "@/components/charts-home";
import { BilanCard, ButeursCard, EffectifCard, FormCard, SanctionsCards } from "@/components/adversaire";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analyse adversaire" };

export default async function AnalyseAdversaire({ searchParams }: { searchParams: Promise<{ saison?: string; match?: string }> }) {
  const sp = await searchParams;
  const { saison } = await getSaisonContext(sp.saison);
  if (!saison) return <Empty>Aucune saison dans la base.</Empty>;

  const upcoming = await getUpcomingMatches(saison);
  if (upcoming.length === 0) return <Empty>Aucun match à venir pour la saison {saisonLabel(saison)}.</Empty>;
  const sel = upcoming.find((m) => m.id === sp.match) ?? upcoming[0];
  const a = await getAnalyseAdversaire(saison, sel.adversaireCle);

  return (
    <>
      <div className="hero">
        <div>
          <div className="eyebrow">Saison {saisonLabel(saison)}</div>
          <h1>Analyse adversaire</h1>
          <p>Matchs à venir de Beaune Handball : choisissez un match pour analyser l&apos;adversaire à partir des feuilles de match du championnat.</p>
        </div>
      </div>

      <div className="upc">
        {upcoming.map((m) => (
          <Link key={m.id} href={`/analyse-adversaire?saison=${saison}&match=${m.id}`} className={`upc-item${m.id === sel.id ? " on" : ""}`} scroll={false}>
            <TeamLogo nom={m.nomFfhb} size={44} />
            <div className="upc-t">
              <div className="adv">{m.adversaire}</div>
              <div className="dt">J{m.journee} · {fmtDateShort(m.dateIso)}</div>
            </div>
            <LieuBadge lieu={m.lieu} />
          </Link>
        ))}
      </div>

      <div className="section">
        <div className="scoreboard advhead">
          <div className="advid">
            <TeamLogo nom={sel.nomFfhb} size={72} />
            <div>
              <div className="m">J{sel.journee} · {fmtDate(sel.dateIso)} · {sel.lieu === "Domicile" ? "BHB reçoit" : "BHB se déplace"}</div>
              <div className="t">{sel.nomFfhb ?? sel.adversaire}</div>
            </div>
          </div>
        </div>
      </div>

      {!a ? (
        <div className="section"><Empty>Cette équipe n&apos;est pas encore présente dans les feuilles de match importées (champ_equipes).</Empty></div>
      ) : a.nbMatchs === 0 ? (
        <div className="section"><Empty>Aucune feuille de match importée pour cette équipe sur la saison {saisonLabel(saison)}.</Empty></div>
      ) : (
        <>
          <p className="note">
            Basé sur {a.nbMatchs} match{a.nbMatchs > 1 ? "s" : ""} de championnat de {a.equipe.nom}
            {a.exclutMatchsBhb ? " (hors matchs contre BHB)" : ", y compris contre BHB"}.
          </p>

          <div className="section grid g3">
            <BilanCard title="Bilan général" b={a.bilan.all} />
            <BilanCard title="À domicile" b={a.bilan.dom} />
            <BilanCard title="À l'extérieur" b={a.bilan.ext} />
          </div>

          <div className="section"><FormCard forme={a.forme} /></div>

          <div className="section"><BlocsCharts blocs={a.blocs} nb={a.nbParScope} /></div>

          <div className="section"><ButeursCard buteurs={a.buteurs} /></div>

          <div className="section">
            <SanctionsCards deuxMin={a.sanctions.deuxMin} dis={a.sanctions.dis} totalDeuxMin={a.sanctions.totalDeuxMin} nbMatchs={a.nbMatchs} />
          </div>

          <div className="section"><EffectifCard eff={a.effectif} /></div>
        </>
      )}
    </>
  );
}
