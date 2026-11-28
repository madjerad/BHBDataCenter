import { getHomeData, getSaisonContext } from "@/lib/queries";
import { fmtNum, saisonLabel } from "@/lib/format";
import { Card, Empty, KpiTable, Tile } from "@/components/ui";
import { BlocsCharts, DmaChart } from "@/components/charts-home";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ saison?: string }> }) {
  const { saison } = await getSaisonContext((await searchParams).saison);
  if (!saison) return <Empty>Aucune saison dans la base pour le moment.</Empty>;
  const d = await getHomeData(saison);
  if (d.nbMatchs.all === 0) return <Empty>Aucun match importé pour la saison {saisonLabel(saison)}.</Empty>;
  const diff = d.bilan.pour - d.bilan.contre;

  return (
    <>
      <div className="hero">
        <div>
          <div className="eyebrow">Saison {saisonLabel(saison)}</div>
          <h1>Tableau de bord</h1>
          <p>{d.nbMatchs.all} match{d.nbMatchs.all > 1 ? "s" : ""} analysé{d.nbMatchs.all > 1 ? "s" : ""} · {d.nbMatchs.dom} à domicile, {d.nbMatchs.ext} à l&apos;extérieur</p>
        </div>
      </div>

      <div className="tiles">
        <Tile value={`${d.bilan.v}-${d.bilan.n}-${d.bilan.d}`} label="Victoires – Nuls – Défaites" />
        <Tile value={d.bilan.pour} label="Buts marqués" />
        <Tile value={d.bilan.contre} label="Buts encaissés" />
        <Tile value={<span className={diff >= 0 ? "pos" : "neg"}>{diff > 0 ? "+" : diff < 0 ? "−" : ""}{Math.abs(diff)}</span>} label="Différence de buts" />
        <Tile value={fmtNum(d.bilan.pour / d.nbMatchs.all, 1)} label="Buts / match" />
      </div>

      <div className="section">
        <Card title="Indicateurs généraux consolidés" sub="Moyenne par match, sur l'ensemble des matchs importés, puis à domicile et à l'extérieur. Survolez un libellé pour sa définition.">
          <KpiTable rows={d.kpis} nb={d.nbMatchs} />
          <details className="defs">
            <summary>Méthode de calcul</summary>
            <ul>
              <li>Chaque valeur est la <b>moyenne arithmétique des valeurs du match</b> (les pourcentages sont moyennés tels quels, pas recalculés sur les cumuls).</li>
              <li>« Nb 6 Vs 5 » = possessions jouées en supériorité numérique ; « Discipline » = exclusions de 2 minutes subies par match.</li>
              <li>Les matchs sans possession en supériorité sont exclus de la moyenne de l&apos;efficacité 6 vs 5.</li>
            </ul>
          </details>
        </Card>
      </div>

      <div className="section"><BlocsCharts blocs={d.blocs} nb={d.nbMatchs} /></div>
      <div className="section"><DmaChart dma={d.dma} nb={d.nbMatchs} /></div>
    </>
  );
}
