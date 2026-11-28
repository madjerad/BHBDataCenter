import Link from "next/link";
import { getJoueurs, getSaisonContext } from "@/lib/queries";
import { saisonLabel } from "@/lib/format";
import { Empty } from "@/components/ui";
import PlayerPhoto from "@/components/PlayerPhoto";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fiches joueurs" };

export default async function Joueurs({ searchParams }: { searchParams: Promise<{ saison?: string }> }) {
  const { saison } = await getSaisonContext((await searchParams).saison);
  if (!saison) return <Empty>Aucune saison dans la base.</Empty>;
  const players = await getJoueurs(saison);
  return (
    <>
      <div className="hero">
        <div>
          <div className="eyebrow">Saison {saisonLabel(saison)}</div>
          <h1>Fiches joueurs</h1>
          <p>Sélectionnez un joueur pour voir sa fiche individuelle.</p>
        </div>
      </div>
      <div className="pgrid">
        {players.map((p) => (
          <Link key={p.key} href={`/joueurs/${encodeURIComponent(p.key)}?saison=${saison}`} className="pcard">
            <div className="ph">
              <PlayerPhoto numero={p.numero} alt={`${p.prenom} ${p.nom}`} />
              {p.numero != null && <span className="num">{p.numero}</span>}
            </div>
            <div className="bd">
              <div className="nm">{p.prenom}<span>{p.nom}</span></div>
              <div className="st">
                <span>{p.poste || "—"}</span>
                <span>{p.matchs} match{p.matchs > 1 ? "s" : ""}</span>
                <span>{p.isGK ? `${p.arrets} arr.` : `${p.buts} but${p.buts > 1 ? "s" : ""}`}</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
