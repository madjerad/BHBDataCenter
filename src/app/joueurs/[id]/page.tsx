import Link from "next/link";
import { notFound } from "next/navigation";
import { getJoueurDetail, getSaisonContext } from "@/lib/queries";
import { TYPE_LABELS, fmtDateShort, fmtNum, fmtPct, saisonLabel } from "@/lib/format";
import { Card, LieuBadge, Tile } from "@/components/ui";
import PlayerPhoto from "@/components/PlayerPhoto";
import TeamLogo from "@/components/TeamLogo";
import PlayerCharts from "@/components/charts-player";

export const dynamic = "force-dynamic";

export default async function Fiche({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ saison?: string }> }) {
  const { id } = await params;
  const { saison } = await getSaisonContext((await searchParams).saison);
  if (!saison) notFound();
  const d = await getJoueurDetail(saison, decodeURIComponent(id));
  if (!d) notFound();
  const p = d.player;
  const eff = (b: number, t: number) => (t > 0 ? fmtPct((b / t) * 100, 0) : "—");
  const gkPctOf = (type: string) => {
    const s = d.gk?.byType[type];
    const den = s ? s.arrets + s.buts : 0;
    return den > 0 ? (s!.arrets / den) * 100 : null;
  };
  const gkPct = gkPctOf("TOTAL");
  const perMatch = (v: number) => (p.matchs > 0 ? fmtNum(v / p.matchs, 1) : "—");

  return (
    <>
      <Link href={`/joueurs?saison=${saison}`} className="back">← Tous les joueurs</Link>
      <div className="pfiche">
        <div className="ph"><PlayerPhoto numero={p.numero} alt={`${p.prenom} ${p.nom}`} /></div>
        <div>
          <div className="eyebrow">Saison {saisonLabel(saison)}</div>
          {p.numero != null && <div className="big">{p.numero}</div>}
          <h1>{p.prenom} {p.nom}</h1>
          <p style={{ marginTop: 10, display: "flex", gap: 8, alignItems: "center" }}>
            <span className="badge b-dom">{p.poste || "Poste n.c."}</span>
            {p.isGK && <span className="badge b-gk">Gardien</span>}
            <span className="muted">{p.matchs} match{p.matchs > 1 ? "s" : ""} joué{p.matchs > 1 ? "s" : ""}</span>
          </p>
        </div>
      </div>

      <div className="section tiles">
        <Tile value={fmtNum(p.minutes, 0)} unit="min" label="Temps de jeu" />
        <Tile value={perMatch(p.minutes)} unit="min" label="Temps / match" />
        {p.isGK ? (
          <>
            <Tile value={gkPct == null ? "—" : fmtNum(gkPct, 1)} unit={gkPct == null ? undefined : "%"} label="% d'arrêt (tirs cadrés)" />
            {(["JEU_RAPIDE", "JEU_PLACE", "SANS_OPPOSITION", "SEPT_METRES"] as const).map((t) => {
              const v = gkPctOf(t);
              return (
                <Tile
                  key={t}
                  value={v == null ? "—" : fmtNum(v, 1)}
                  unit={v == null ? undefined : "%"}
                  label={`% d'arrêt · ${TYPE_LABELS[t]}`}
                />
              );
            })}
          </>
        ) : (
          <>
            <Tile value={p.buts} unit={p.buts7 ? `dont ${p.buts7} à 7 m` : undefined} label="Buts" />
            <Tile value={perMatch(p.buts)} label="Buts / match" />
            <Tile value={p.tirs} label="Tirs" />
            <Tile value={eff(p.buts, p.tirs)} label="Efficacité au tir" />
            <Tile value={p.tirs7 ? `${p.buts7}/${p.tirs7}` : "—"} label="7 mètres (buts/tirs)" />
            <Tile value={p.pertes} label="Pertes de balle" />
          </>
        )}
        <Tile value={p.exclusions} label="Exclusions 2 min" />
      </div>

      <PlayerCharts rows={d.matchs} isGK={p.isGK} />

      {d.gk && (
        <div className="section">
          <Card title="% d'arrêt par type d'attaque" sub="Arrêts ÷ (arrêts + buts encaissés), gardien sur le terrain.">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Type d&apos;attaque</th><th>Arrêts</th><th>Buts encaissés</th><th>% d&apos;arrêt</th></tr></thead>
                <tbody>
                  {["JEU_RAPIDE", "JEU_PLACE", "SANS_OPPOSITION", "SEPT_METRES", "TOTAL"].map((t) => {
                    const s = d.gk!.byType[t];
                    const den = s ? s.arrets + s.buts : 0;
                    return (
                      <tr key={t} className={t === "TOTAL" ? "tot" : ""}>
                        <td className="k">{t === "TOTAL" ? "Tous types" : TYPE_LABELS[t]}</td>
                        <td>{s?.arrets ?? 0}</td><td>{s?.buts ?? 0}</td><td>{den > 0 ? fmtPct((s!.arrets / den) * 100, 1) : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      <div className="section">
        <Card title="Match par match">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Match</th><th>Temps</th>
                  {p.isGK ? <><th>Arrêts</th><th>Tirs subis</th><th>% d&apos;arrêt</th></> : <><th>Buts</th><th>Tirs</th><th>Eff.</th><th>7 m</th><th>Pertes</th></>}
                  <th>2 min</th>
                </tr>
              </thead>
              <tbody>
                {d.matchs.map((r) => {
                  const gkTotM = r.gkByType?.["TOTAL"];
                  const gkArretsM = gkTotM ? gkTotM.arrets : r.arrets;
                  const gkTirsSubisM = gkTotM ? gkTotM.arrets + gkTotM.buts : r.tirsSubis;
                  const gkPctM = gkTotM && gkTotM.arrets + gkTotM.buts > 0
                    ? (gkTotM.arrets / (gkTotM.arrets + gkTotM.buts)) * 100
                    : null;
                  return (
                    <tr key={r.matchId}>
                      <td className="k">
                        <span className="match-cell">
                          <TeamLogo nom={r.nomFfhb ?? (r.adversaire ? r.adversaire.toUpperCase() : null)} size={28} />
                          <span>
                            <Link href={`/matchs/${r.matchId}?saison=${saison}`}>J{r.journee} · {r.adversaire}</Link>{" "}
                            <span className="muted">{fmtDateShort(r.dateIso)}</span>{" "}
                            <LieuBadge lieu={r.lieu} />
                          </span>
                        </span>
                      </td>
                      <td>{r.minutes ?? "—"}{r.minutes != null ? " min" : ""}</td>
                      {p.isGK ? (
                        <>
                          <td>{gkArretsM ?? "—"}</td>
                          <td>{gkTirsSubisM ?? "—"}</td>
                          <td>{gkPctM != null ? fmtPct(gkPctM, 1) : "—"}</td>
                        </>
                      ) : (
                        <>
                          <td>{r.buts ?? "—"}</td><td>{r.tirs ?? "—"}</td><td>{eff(r.buts ?? 0, r.tirs ?? 0)}</td>
                          <td>{r.tirs7 ? `${r.buts7 ?? 0}/${r.tirs7}` : "—"}</td><td>{r.pertes ?? "—"}</td>
                        </>
                      )}
                      <td>{r.exclusions ?? "—"}</td>
                    </tr>
                  );
                })}
                {d.matchs.length === 0 && <tr><td colSpan={8} className="muted">Aucun match joué pour le moment.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
