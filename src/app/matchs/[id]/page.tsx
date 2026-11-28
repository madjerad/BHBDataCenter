import Link from "next/link";
import { notFound } from "next/navigation";
import { getMatchDetail } from "@/lib/queries";
import { fmtDate, fmtNum, fmtPct, fmtSigned, saisonLabel } from "@/lib/format";
import { Card, LieuBadge, ResultBadge, Tile } from "@/components/ui";
import MatchCharts from "@/components/charts-match";

export const dynamic = "force-dynamic";

const SIGNED = /^(differentiel|ecart_cumule|moyenne_ecart|rapport_de_force)/;
function fmtVal(code: string, v: number | string | null): string {
  if (v == null) return "—";
  if (typeof v === "string") return v;
  if (code.endsWith("_pct")) return fmtPct(v, 1);
  const d = /dma|rapport_de_force/.test(code) ? 3 : code.startsWith("rythme") ? 2 : Number.isInteger(v) ? 0 : 1;
  return SIGNED.test(code) ? fmtSigned(v, d) : fmtNum(v, d);
}
const num = (v: number | null, d = 0) => fmtNum(v, d);

export default async function MatchPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ saison?: string }> }) {
  const { id } = await params;
  await searchParams;
  const d = await getMatchDetail(decodeURIComponent(id));
  if (!d || !d.match.importe) notFound();
  const m = d.match;
  const hasRef = d.indicateurs.some((i) => i.ref != null);
  const sup = d.periodes.filter((p) => p.type === "SUP");
  const inf = d.periodes.filter((p) => p.type === "INF");
  const serOff = d.series.filter((s) => s.categorie === "OFFENSIVE");
  const serDef = d.series.filter((s) => s.categorie === "DEFENSIVE");
  const mt = (x: { bhb: number; adv: number } | null) => (x ? `${x.bhb}-${x.adv}` : "—");

  const periodTable = (title: string, rows: typeof sup) => (
    <Card title={title}>
      {rows.length === 0 ? <p className="muted">Aucune période.</p> : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>#</th><th>Début (poss.)</th><th>Buts BHB</th><th>Buts ADV</th><th>Écart</th><th>Poss. BHB</th><th>Poss. ADV</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={`${p.type}${p.numero}`}>
                  <td className="k">#{p.numero}</td><td>{p.possDebut != null ? `n°${p.possDebut}` : "—"}</td>
                  <td>{num(p.butsBhb)}</td><td>{num(p.butsAdv)}</td>
                  <td className={(p.diff ?? 0) > 0 ? "pos" : (p.diff ?? 0) < 0 ? "neg" : ""}>{fmtSigned(p.diff)}</td>
                  <td>{num(p.possBhb)}</td><td>{num(p.possAdv)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
  const seriesTable = (title: string, rows: typeof serOff) => (
    <Card title={title}>
      {rows.length === 0 ? <p className="muted">Aucune série.</p> : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Série</th><th>Nombre</th><th>Part du total</th></tr></thead>
            <tbody>{rows.map((s) => <tr key={s.libelle}><td className="k">{s.libelle.replace(/^S[ée]rie\s+(Offensive|Défensive|Defensive)\s*:\s*/i, "")}</td><td>{num(s.nombre)}</td><td>{fmtPct(s.partPct, 1)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </Card>
  );

  return (
    <>
      <Link href={`/matchs?saison=${m.saison}`} className="back">← Tous les matchs</Link>
      <div className="scoreboard">
        <div>
          <div className="m">Journée {m.journee} · Saison {saisonLabel(m.saison)}</div>
          <div className="t">Beaune Handball — {m.adversaire}</div>
          <div className="mt"><span>1re mi-temps : {mt(d.scoreMt.mt1)}</span><span>2e mi-temps : {mt(d.scoreMt.mt2)}</span></div>
          <div className="m" style={{ marginTop: 6 }}>{fmtDate(m.dateIso)}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="s">{m.scoreBhb} – {m.scoreAdv}</div>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}><LieuBadge lieu={m.lieu} /><ResultBadge r={m.resultat} /></div>
        </div>
      </div>

      <MatchCharts d={d} />

      <div className="section">
        <Card title="Synthèse du match" sub="Indicateurs par mi-temps et sur l'ensemble du match.">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr><th>Indicateur</th><th>1re MT</th><th>2e MT</th><th>Match</th>{hasRef && <th>Moy. {d.referenceSaison ? saisonLabel(d.referenceSaison) : "réf."}</th>}</tr>
              </thead>
              <tbody>
                {d.indicateurs.map((i) => (
                  <tr key={i.code}>
                    <td className="k">{i.libelle}</td>
                    <td>{fmtVal(i.code, i.mt1)}</td><td>{fmtVal(i.code, i.mt2)}</td>
                    <td style={{ fontWeight: 800 }}>{fmtVal(i.code, i.total)}</td>
                    {hasRef && <td className="muted">{fmtVal(i.code, i.ref)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <div className="section">
        <Card title="Types d'attaque" sub="Attaque BHB (à gauche) et défense face aux attaques adverses (à droite).">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr><th>Type</th><th>Buts</th><th>Poss.</th><th>Efficacité</th><th>Déchets</th><th>Taux déchets</th><th>Buts encaissés</th><th>Poss. ADV</th><th>Eff. défensive</th></tr>
              </thead>
              <tbody>
                {d.types.map((t) => (
                  <tr key={t.code}>
                    <td className="k">{t.label}</td><td>{num(t.bhbButs)}</td><td>{num(t.bhbPoss)}</td><td>{fmtPct(t.bhbEff, 1)}</td>
                    <td>{num(t.bhbDechets)}</td><td>{fmtPct(t.bhbTauxDechets, 1)}</td><td>{num(t.advButs)}</td><td>{num(t.advPoss)}</td><td>{fmtPct(t.advEff, 1)}</td>
                  </tr>
                ))}
                {d.typesTotal && (
                  <tr className="tot">
                    <td>Total</td><td>{num(d.typesTotal.bhb_buts)}</td><td>{num(d.typesTotal.bhb_possessions)}</td><td>{fmtPct(d.typesTotal.bhb_efficacite_pct, 1)}</td>
                    <td>{num(d.typesTotal.bhb_dechets)}</td><td>{fmtPct(d.typesTotal.bhb_taux_dechets_pct, 1)}</td><td>{num(d.typesTotal.adv_buts_encaisses)}</td>
                    <td>{num(d.typesTotal.adv_possessions)}</td><td>{fmtPct(d.typesTotal.adv_efficacite_pct, 1)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <div className="grid g2 section">{periodTable("Périodes de supériorité (SUP)", sup)}{periodTable("Périodes d'infériorité (INF)", inf)}</div>
      <div className="grid g2 section">{seriesTable("Séries offensives (buts d'affilée)", serOff)}{seriesTable("Séries défensives (stops d'affilée)", serDef)}</div>

      {d.brv && (
        <div className="section">
          <div className="tiles">
            <Tile value={num(d.brv.recuperations)} label="Récupérations défensives" />
            <Tile value={num(d.brv.brv)} label="BRV (buts sur récupération)" />
            <Tile value={fmtPct(d.brv.tauxValorisation, 1)} label="Taux de valorisation" />
            <Tile value={d.brv.partNum != null ? `${d.brv.partNum} / ${d.brv.partDen}` : "—"} label="Part des buts issus d'un BRV" />
          </div>
        </div>
      )}

      <div className="section">
        <Card title="Bilan individuel du match" sub="Cliquez sur un joueur pour sa fiche.">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr><th>Joueur</th><th>Poste</th><th>Temps</th><th>Buts</th><th>Tirs</th><th>Eff.</th><th>7 m</th><th>Pertes</th><th>Arrêts</th><th>% arrêt (feuille)</th><th>2 min</th></tr>
              </thead>
              <tbody>
                {d.effectif.map((e) => (
                  <tr key={e.joueurKey}>
                    <td className="k"><Link href={`/joueurs/${encodeURIComponent(e.joueurKey)}?saison=${m.saison}`}>#{e.numero} {e.nom}</Link></td>
                    <td>{e.poste ?? "—"}</td><td>{e.minutes != null ? `${e.minutes} min` : "—"}</td><td>{num(e.buts)}</td><td>{num(e.tirs)}</td>
                    <td>{fmtPct(e.eff, 0)}</td><td>{e.tirs7 ? `${e.buts7 ?? 0}/${e.tirs7}` : "—"}</td><td>{num(e.pertes)}</td>
                    <td>{e.arrets != null ? `${e.arrets}/${e.tirsSubis}` : "—"}</td><td>{e.arretsPct != null ? fmtPct(e.arretsPct, 1) : "—"}</td><td>{num(e.exclusions)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">Pour les gardiens, « Arrêts » indique arrêts/possessions adverses selon la feuille de match.</p>
        </Card>
      </div>
    </>
  );
}
