import { getClassement } from "@/lib/classement";
import { getSaisonContext } from "@/lib/queries";
import { fmtDate, saisonLabel } from "@/lib/format";
import { Empty } from "@/components/ui";
import ClassementTable from "@/components/classement-table";

export const dynamic = "force-dynamic";
export const metadata = { title: "Classement" };

export default async function Classement({ searchParams }: { searchParams: Promise<{ saison?: string }> }) {
  const { saison } = await getSaisonContext((await searchParams).saison);
  if (!saison) return <Empty>Aucune saison dans la base.</Empty>;

  const d = await getClassement(saison);
  if (d.nbMatchs === 0) {
    return <Empty>Aucune feuille de match de championnat importée pour la saison {saisonLabel(saison)}.</Empty>;
  }

  return (
    <>
      <div className="hero">
        <div>
          <div className="eyebrow">Saison {saisonLabel(saison)}</div>
          <h1>Classement</h1>
          <p>
            Calculé à partir des feuilles de match importées
            {d.derniereJournee != null && ` · dernière journée connue : J${d.derniereJournee}`}
            {d.derniereDateIso && ` (${fmtDate(d.derniereDateIso)})`}.
          </p>
        </div>
      </div>

      <ClassementTable scopes={d.scopes} derniereJournee={d.derniereJournee} />
    </>
  );
}
