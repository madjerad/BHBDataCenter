import { getEffectifData, getSaisonContext } from "@/lib/queries";
import { saisonLabel } from "@/lib/format";
import { Empty } from "@/components/ui";
import EffectifCharts from "@/components/charts-effectif";

export const dynamic = "force-dynamic";
export const metadata = { title: "Effectif" };

export default async function Effectif({ searchParams }: { searchParams: Promise<{ saison?: string }> }) {
  const { saison } = await getSaisonContext((await searchParams).saison);
  if (!saison) return <Empty>Aucune saison dans la base.</Empty>;
  const d = await getEffectifData(saison);
  if (d.nbMatchs === 0) return <Empty>Aucun match importé pour la saison {saisonLabel(saison)}.</Empty>;
  return (
    <>
      <div className="hero">
        <div>
          <div className="eyebrow">Saison {saisonLabel(saison)}</div>
          <h1>Effectif</h1>
          <p>Cumuls individuels sur {d.nbMatchs} match{d.nbMatchs > 1 ? "s" : ""}.</p>
        </div>
      </div>
      <EffectifCharts players={d.players} gks={d.gks} nbMatchs={d.nbMatchs} />
    </>
  );
}
