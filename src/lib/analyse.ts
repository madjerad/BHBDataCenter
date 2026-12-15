/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Analyse d'un adversaire à partir des feuilles de match FFHB importées
 * (collections champ_matchs, champ_joueurs_match, champ_actions, champ_equipes).
 * La jointure avec le calendrier BHB se fait sur matchs.adversaire_cle == champ_equipes.cle.
 */
import { getDb } from "./mongo";
import type { BlocPoint, Lieu, Scope } from "./types";

/** Mettre à true pour ignorer les matchs de l'adversaire contre BHB (feuilles officielles BHB jugées peu fiables). */
const EXCLURE_MATCHS_CONTRE_BHB = false;
const BHB_CLE = "beaune handball";
const BLOCS = ["0-8", "8-15", "15-23", "23-30", "30-37", "37-45", "45-53", "53-60"];
const SCOPES: Scope[] = ["all", "dom", "ext"];

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
const inScope = (s: Scope, lieu: Lieu) => s === "all" || (s === "dom" ? lieu === "Domicile" : lieu === "Extérieur");

/* ------------------------------------------------------------------ types */
export interface UpcomingMatch {
  id: string; journee: number; dateIso: string; lieu: Lieu;
  adversaire: string; adversaireCle: string;
  /** nom officiel FFHB (sert aussi de nom de fichier de logo) ; null si l'équipe n'est pas dans champ_equipes */
  nomFfhb: string | null;
}
export interface BilanScope {
  matchs: number; v: number; n: number; d: number;
  pour: number; contre: number; moyPour: number | null; moyContre: number | null; diff: number;
}
export interface FormMatch {
  matchId: string; journee: number; dateIso: string; adversaire: string; nomFfhb: string | null; lieu: Lieu;
  pour: number; contre: number; resultat: "V" | "N" | "D";
}
export interface Buteur {
  licence: string; numero: number | null; nom: string; matchs: number;
  buts: number; buts7m: number; tirs: number; efficacite: number | null; butsParMatch: number;
}
export interface Sanctionne {
  licence: string; numero: number | null; nom: string; matchs: number; deuxMin: number; dis: number;
  /** matchs où une disqualification a été prononcée */
  disMatchs: { journee: number; adversaire: string }[];
}
export interface EffectifUtilise {
  matchs: { matchId: string; journee: number; adversaire: string }[];
  joueurs: { licence: string; numero: number | null; nom: string; apparitions: number; presence: boolean[] }[];
}
export interface AnalyseAdversaire {
  equipe: { cle: string; nom: string };
  nbMatchs: number;
  nbParScope: Record<Scope, number>;
  bilan: Record<Scope, BilanScope>;
  forme: FormMatch[];
  blocs: Record<Scope, BlocPoint[]>;
  buteurs: Buteur[];
  sanctions: { deuxMin: Sanctionne[]; dis: Sanctionne[]; totalDeuxMin: number };
  effectif: EffectifUtilise;
  exclutMatchsBhb: boolean;
}

/* ------------------------------------------------------------------ matchs à venir */
export async function getUpcomingMatches(saison: string): Promise<UpcomingMatch[]> {
  const db = await getDb();
  const [matchs, equipes] = await Promise.all([
    db.collection("matchs").find({ saison, statut_import: { $ne: "importe" } }).sort({ journee_num: 1 }).toArray(),
    db.collection("champ_equipes").find({ saison }).toArray(),
  ]);
  const nom = new Map(equipes.map((e: any) => [String(e.cle), String(e.nom)]));
  return matchs.map((m: any) => ({
    id: String(m._id), journee: m.journee_num, lieu: m.lieu, adversaire: m.adversaire,
    dateIso: m.date_iso ?? (m.date instanceof Date ? m.date.toISOString().slice(0, 10) : ""),
    adversaireCle: String(m.adversaire_cle), nomFfhb: nom.get(String(m.adversaire_cle)) ?? null,
  }));
}

/* ------------------------------------------------------------------ analyse */
function displayPlayer(j: any): string {
  const nom = String(j.nom ?? j.nom_complet ?? "").trim();
  const prenom = String(j.prenom ?? "").trim();
  return `${prenom} ${nom}`.trim();
}
const actif = (j: any) =>
  num(j.buts) + num(j.tirs) + num(j.sept_m) + num(j.arrets) + num(j.deux_min) + num(j.avertissements) + num(j.disqualifications) > 0;

export async function getAnalyseAdversaire(saison: string, cle: string): Promise<AnalyseAdversaire | null> {
  const db = await getDb();
  const equipe: any = await db.collection("champ_equipes").findOne({ saison, cle });
  if (!equipe) return null;

  const [rawDocs, equipes] = await Promise.all([
    db.collection("champ_matchs")
      .find({ saison, $or: [{ equipe_dom_cle: cle }, { equipe_ext_cle: cle }] })
      .toArray(),
    db.collection("champ_equipes").find({ saison }).toArray(),
  ]);
  let docs: any[] = rawDocs;
  const nomByCle = new Map(equipes.map((e: any) => [String(e.cle), String(e.nom)]));
  if (EXCLURE_MATCHS_CONTRE_BHB) docs = docs.filter((m) => m.equipe_dom_cle !== BHB_CLE && m.equipe_ext_cle !== BHB_CLE);
  docs.sort((a, b) => String(a.date_iso).localeCompare(String(b.date_iso)) || a.journee_num - b.journee_num);

  // point de vue de l'adversaire
  const rows = docs.map((m) => {
    const dom = m.equipe_dom_cle === cle;
    const pour = num(dom ? m.score_dom : m.score_ext), contre = num(dom ? m.score_ext : m.score_dom);
    const adversaire = String(dom ? m.equipe_ext : m.equipe_dom);
    const advCle = String(dom ? m.equipe_ext_cle : m.equipe_dom_cle ?? "");
    const nomFfhb = nomByCle.get(advCle) ?? (adversaire ? adversaire.toUpperCase() : null);
    return {
      id: String(m._id), journee: m.journee_num as number, dateIso: String(m.date_iso ?? ""),
      lieu: (dom ? "Domicile" : "Extérieur") as Lieu,
      adversaire, nomFfhb, pour, contre,
      resultat: (pour > contre ? "V" : pour < contre ? "D" : "N") as "V" | "N" | "D",
    };
  });
  const ids = rows.map((r) => r.id);

  /* bilan */
  const bilan = {} as Record<Scope, BilanScope>;
  const nbParScope = {} as Record<Scope, number>;
  for (const s of SCOPES) {
    const r = rows.filter((x) => inScope(s, x.lieu));
    const pour = sum(r.map((x) => x.pour)), contre = sum(r.map((x) => x.contre));
    nbParScope[s] = r.length;
    bilan[s] = {
      matchs: r.length, v: r.filter((x) => x.resultat === "V").length, n: r.filter((x) => x.resultat === "N").length,
      d: r.filter((x) => x.resultat === "D").length, pour, contre,
      moyPour: r.length ? pour / r.length : null, moyContre: r.length ? contre / r.length : null, diff: pour - contre,
    };
  }

  /* dynamique : 3 derniers matchs, du plus récent au plus ancien */
  const forme: FormMatch[] = rows.slice(-3).reverse().map((x) => ({
    matchId: x.id, journee: x.journee, dateIso: x.dateIso, adversaire: x.adversaire, nomFfhb: x.nomFfhb, lieu: x.lieu,
    pour: x.pour, contre: x.contre, resultat: x.resultat,
  }));

  /* blocs de temps : buts marqués / encaissés par match et par bloc (champ_actions : but + but_7m) */
  const butsBlocs: any[] = ids.length
    ? await db.collection("champ_actions").aggregate([
        { $match: { match_id: { $in: ids }, type: { $in: ["but", "but_7m"] } } },
        { $group: { _id: { m: "$match_id", e: "$equipe_cle", b: "$bloc" }, n: { $sum: 1 } } },
      ]).toArray()
    : [];
  const cell = new Map<string, number>(); // `${match}|pour|bloc`
  for (const g of butsBlocs) {
    if (g._id.e == null) continue;
    cell.set(`${g._id.m}|${g._id.e === cle ? "pour" : "contre"}|${g._id.b}`, g.n);
  }
  const blocs = {} as Record<Scope, BlocPoint[]>;
  for (const s of SCOPES) {
    const sel = rows.filter((x) => inScope(s, x.lieu));
    blocs[s] = sel.length
      ? BLOCS.map((b) => {
          const pour = sel.map((x) => cell.get(`${x.id}|pour|${b}`) ?? 0);
          const contre = sel.map((x) => cell.get(`${x.id}|contre|${b}`) ?? 0);
          const pc = sum(pour), cc = sum(contre);
          return {
            bloc: b, pourMoy: pc / sel.length, contreMoy: cc / sel.length, ecartMoy: (pc - cc) / sel.length,
            pourCum: pc, contreCum: cc, ecartCum: pc - cc,
          };
        })
      : [];
  }

  /* joueurs : une ligne par joueur et par match de l'équipe */
  const jdocs: any[] = ids.length
    ? await db.collection("champ_joueurs_match")
        .find({ match_id: { $in: ids }, equipe_cle: cle })
        .project({ match_id: 1, licence: 1, numero: 1, nom: 1, prenom: 1, nom_complet: 1, buts: 1, sept_m: 1, tirs: 1, arrets: 1, deux_min: 1, avertissements: 1, disqualifications: 1 })
        .toArray()
    : [];
  const order = new Map(rows.map((r, i) => [r.id, i])); // ordre chronologique
  const info = new Map(rows.map((r) => [r.id, r]));
  const byPlayer = new Map<string, any[]>();
  for (const j of jdocs) (byPlayer.get(j.licence) ?? byPlayer.set(j.licence, []).get(j.licence)!).push(j);
  for (const l of byPlayer.values()) l.sort((a, b) => order.get(a.match_id)! - order.get(b.match_id)!);
  const lastOf = (l: any[]) => l[l.length - 1];

  const players = [...byPlayer.entries()].map(([licence, l]) => {
    const last = lastOf(l);
    return {
      licence, numero: (num(last.numero) || null) as number | null, nom: displayPlayer(last),
      matchs: l.filter(actif).length,
      buts: sum(l.map((j) => num(j.buts))), buts7m: sum(l.map((j) => num(j.sept_m))), tirs: sum(l.map((j) => num(j.tirs))),
      deuxMin: sum(l.map((j) => num(j.deux_min))), dis: sum(l.map((j) => num(j.disqualifications))), l,
    };
  });

  const buteurs: Buteur[] = players
    .filter((p) => p.buts > 0)
    .sort((a, b) => b.buts - a.buts || b.tirs - a.tirs)
    .slice(0, 8)
    .map((p) => ({
      licence: p.licence, numero: p.numero, nom: p.nom, matchs: p.matchs, buts: p.buts, buts7m: p.buts7m, tirs: p.tirs,
      // « Tirs » de la feuille = tirs hors 7 m ; les 7 m manqués ne sont pas recensés => efficacité calculée hors 7 m
      efficacite: p.tirs > 0 ? ((p.buts - p.buts7m) / p.tirs) * 100 : null,
      butsParMatch: p.matchs ? p.buts / p.matchs : 0,
    }));

  const toSanc = (p: (typeof players)[number]): Sanctionne => ({
    licence: p.licence, numero: p.numero, nom: p.nom, matchs: p.matchs, deuxMin: p.deuxMin, dis: p.dis,
    disMatchs: p.l.filter((j) => num(j.disqualifications) > 0).map((j) => ({ journee: info.get(j.match_id)!.journee, adversaire: info.get(j.match_id)!.adversaire })),
  });
  const sanctions = {
    deuxMin: players.filter((p) => p.deuxMin > 0).sort((a, b) => b.deuxMin - a.deuxMin || b.dis - a.dis).slice(0, 8).map(toSanc),
    dis: players.filter((p) => p.dis > 0).sort((a, b) => b.dis - a.dis || b.deuxMin - a.deuxMin).map(toSanc),
    totalDeuxMin: sum(players.map((p) => p.deuxMin)),
  };

  /* effectif utilisé sur les 3 derniers matchs (joueur « utilisé » = au moins une action enregistrée sur la feuille) */
  const last3 = rows.slice(-3);
  const effJoueurs = players
    .map((p) => {
      const presence = last3.map((m) => p.l.some((j) => j.match_id === m.id && actif(j)));
      const lastRow = [...p.l].reverse().find((j) => last3.some((m) => m.id === j.match_id));
      return {
        licence: p.licence, numero: (num(lastRow?.numero) || p.numero) as number | null, nom: p.nom,
        apparitions: presence.filter(Boolean).length, presence, buts: sum(p.l.filter((j) => last3.some((m) => m.id === j.match_id)).map((j) => num(j.buts))),
      };
    })
    .filter((p) => p.apparitions > 0)
    .sort((a, b) => b.apparitions - a.apparitions || b.buts - a.buts || (a.numero ?? 0) - (b.numero ?? 0))
    .map(({ buts: _b, ...rest }) => rest);

  return {
    equipe: { cle, nom: String(equipe.nom) }, nbMatchs: rows.length, nbParScope, bilan, forme, blocs, buteurs, sanctions,
    effectif: { matchs: last3.map((m) => ({ matchId: m.id, journee: m.journee, adversaire: m.adversaire })), joueurs: effJoueurs },
    exclutMatchsBhb: EXCLURE_MATCHS_CONTRE_BHB,
  };
}
