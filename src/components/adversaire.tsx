import type { BilanScope, Buteur, EffectifUtilise, FormMatch, Sanctionne } from "@/lib/analyse";
import { fmtDateShort, fmtNum, fmtPct, fmtSigned } from "@/lib/format";
import { Card, LieuBadge, ResultBadge } from "./ui";
import TeamLogo from "./TeamLogo";

const who = (numero: number | null, nom: string) => (
  <>
    {numero != null && <span className="pnum">{numero}</span>}
    {nom}
  </>
);

/* ---------- bilan : un bloc par périmètre (général / domicile / extérieur) ---------- */
export function BilanCard({ title, b }: { title: string; b: BilanScope }) {
  const rows: [string, React.ReactNode][] = [
    ["Victoires – Nuls – Défaites", `${b.v} – ${b.n} – ${b.d}`],
    ["Buts marqués", b.pour],
    ["Buts encaissés", b.contre],
    ["Moyenne marqués / match", fmtNum(b.moyPour, 1)],
    ["Moyenne encaissés / match", fmtNum(b.moyContre, 1)],
    ["Différence de buts", <span key="d" className={b.diff > 0 ? "pos" : b.diff < 0 ? "neg" : ""}>{fmtSigned(b.diff)}</span>],
  ];
  return (
    <Card title={title} sub={b.matchs ? `${b.matchs} match${b.matchs > 1 ? "s" : ""}` : undefined}>
      {b.matchs === 0 ? (
        <p className="muted">Aucun match.</p>
      ) : (
        <div className="kv">
          {rows.map(([k, v]) => (
            <div key={k}><span>{k}</span><b>{v}</b></div>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ---------- dynamique : 3 derniers matchs ---------- */
export function FormCard({ forme }: { forme: FormMatch[] }) {
  const chrono = [...forme].reverse();
  const v = forme.filter((f) => f.resultat === "V").length, n = forme.filter((f) => f.resultat === "N").length, d = forme.filter((f) => f.resultat === "D").length;
  return (
    <Card
      title={`Dynamique sur les ${forme.length} derniers matchs`}
      sub={`${v} victoire${v > 1 ? "s" : ""} · ${n} nul${n > 1 ? "s" : ""} · ${d} défaite${d > 1 ? "s" : ""} (du plus récent au plus ancien)`}
      right={
        <div className="formstrip" title="Du plus ancien (gauche) au plus récent (droite)">
          {chrono.map((f) => <span key={f.matchId} className={`badge b-${f.resultat}`}>{f.resultat}</span>)}
        </div>
      }
    >
      <div className="flush">
        {forme.map((f) => (
          <div key={f.matchId} className="formrow">
            <div className="jn">J{f.journee}</div>
            <div className="match-cell">
              <TeamLogo nom={f.nomFfhb ?? (f.adversaire ? f.adversaire.toUpperCase() : null)} size={32} />
              <div>
                <div className="adv">{f.adversaire}</div>
                <div className="dt">{fmtDateShort(f.dateIso)}</div>
              </div>
            </div>
            <div className="hide-s"><LieuBadge lieu={f.lieu} /></div>
            <div className="hide-s"><ResultBadge r={f.resultat} /></div>
            <div className="score">{f.pour} – {f.contre}</div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ---------- meilleurs buteurs ---------- */
export function ButeursCard({ buteurs }: { buteurs: Buteur[] }) {
  return (
    <Card
      title="Meilleurs buteurs"
      sub="Cumul sur les matchs analysés. Efficacité au tir = buts hors 7 m ÷ tirs hors 7 m (la feuille de match ne recense pas les 7 m manqués)."
    >
      {buteurs.length === 0 ? <p className="muted">Aucun buteur.</p> : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr><th>Joueur</th><th>Matchs</th><th>Buts</th><th>Buts / match</th><th>Dont 7 m</th><th>Tirs (hors 7 m)</th><th>Efficacité au tir</th></tr>
            </thead>
            <tbody>
              {buteurs.map((b) => (
                <tr key={b.licence}>
                  <td className="k">{who(b.numero, b.nom)}</td>
                  <td>{b.matchs}</td>
                  <td><b>{b.buts}</b></td>
                  <td>{fmtNum(b.butsParMatch, 1)}</td>
                  <td>{b.buts7m}</td>
                  <td>{b.tirs}</td>
                  <td>{fmtPct(b.efficacite, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/* ---------- 2 minutes et disqualifications ---------- */
export function SanctionsCards({ deuxMin, dis, totalDeuxMin, nbMatchs }: { deuxMin: Sanctionne[]; dis: Sanctionne[]; totalDeuxMin: number; nbMatchs: number }) {
  return (
    <div className="grid g2">
      <Card
        title="Exclusions de 2 minutes"
        sub={`${totalDeuxMin} exclusion${totalDeuxMin > 1 ? "s" : ""} sur ${nbMatchs} match${nbMatchs > 1 ? "s" : ""} (${fmtNum(nbMatchs ? totalDeuxMin / nbMatchs : null, 1)} / match) · joueurs les plus sanctionnés`}
      >
        {deuxMin.length === 0 ? <p className="muted">Aucune exclusion.</p> : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Joueur</th><th>Matchs</th><th>2 min</th><th>Disq.</th></tr></thead>
              <tbody>
                {deuxMin.map((p) => (
                  <tr key={p.licence}>
                    <td className="k">{who(p.numero, p.nom)}</td>
                    <td>{p.matchs}</td>
                    <td><b>{p.deuxMin}</b></td>
                    <td>{p.dis || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card title="Disqualifications" sub="Joueurs exclus définitivement (3 × 2 min ou faute grave) : colonne « Dis » de la feuille de match.">
        {dis.length === 0 ? <p className="muted">Aucune disqualification sur les matchs analysés.</p> : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Joueur</th><th>Disq.</th><th>Match(s)</th></tr></thead>
              <tbody>
                {dis.map((p) => (
                  <tr key={p.licence}>
                    <td className="k">{who(p.numero, p.nom)}</td>
                    <td><b>{p.dis}</b></td>
                    <td className="muted">{p.disMatchs.map((m) => `J${m.journee} ${m.adversaire}`).join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

/* ---------- effectif utilisé sur les 3 derniers matchs ---------- */
export function EffectifCard({ eff }: { eff: EffectifUtilise }) {
  const n = eff.matchs.length;
  return (
    <Card
      title={`Effectif utilisé sur les ${n} derniers matchs`}
      sub="Joueur compté comme utilisé s'il a au moins une action enregistrée sur la feuille (tir, but, arrêt, exclusion, avertissement) : le temps de jeu n'y figure pas."
    >
      {eff.joueurs.length === 0 ? <p className="muted">Aucune donnée.</p> : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Joueur</th>
                <th>Apparitions</th>
                {eff.matchs.map((m) => <th key={m.matchId} title={m.adversaire}>J{m.journee}</th>)}
              </tr>
            </thead>
            <tbody>
              {eff.joueurs.map((p) => (
                <tr key={p.licence}>
                  <td className="k">{who(p.numero, p.nom)}</td>
                  <td><b>{p.apparitions}</b> / {n}</td>
                  {p.presence.map((on, i) => <td key={i} className={on ? "pos" : "muted"}>{on ? "●" : "–"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
