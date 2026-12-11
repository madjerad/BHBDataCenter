/* eslint-disable @typescript-eslint/no-explicit-any */
import { getDb } from "./mongo";
import type { Lieu, Scope } from "./types";

export interface FormeItem {
  matchId: string;
  journee: number;
  dateIso: string;
  lieu: Lieu;
  adversaire: string;
  pour: number;
  contre: number;
  resultat: "V" | "N" | "D";
}

export interface ClassementRow {
  rang: number;
  cle: string;
  nom: string;
  isBhb: boolean;
  pts: number;
  j: number;
  g: number;
  n: number;
  p: number;
  bp: number;
  bc: number;
  diff: number;
  forme: FormeItem[];
}

export interface ClassementData {
  saison: string;
  derniereJournee: number | null;
  derniereDateIso: string | null;
  nbMatchs: number;
  scopes: Record<Scope, ClassementRow[]>;
}

interface PlayedMatch {
  id: string;
  journee: number;
  dateIso: string;
  domCle: string;
  extCle: string;
  domNom: string;
  extNom: string;
  scoreDom: number;
  scoreExt: number;
}

const BHB_CLE = "beaune handball";
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

function computeMiniStats(keys: Set<string>, matchs: PlayedMatch[]) {
  const stats = new Map<string, { pts: number; diff: number; bp: number }>();
  for (const k of keys) stats.set(k, { pts: 0, diff: 0, bp: 0 });
  for (const m of matchs) {
    if (!keys.has(m.domCle) || !keys.has(m.extCle)) continue;
    const d = stats.get(m.domCle)!;
    const e = stats.get(m.extCle)!;
    d.bp += m.scoreDom;
    d.diff += m.scoreDom - m.scoreExt;
    e.bp += m.scoreExt;
    e.diff += m.scoreExt - m.scoreDom;
    if (m.scoreDom > m.scoreExt) {
      d.pts += 3;
      e.pts += 1;
    } else if (m.scoreDom < m.scoreExt) {
      e.pts += 3;
      d.pts += 1;
    } else {
      d.pts += 2;
      e.pts += 2;
    }
  }
  return stats;
}

function resolveTiedGroup(group: ClassementRow[], allMatchs: PlayedMatch[]): ClassementRow[] {
  if (group.length <= 1) return group;

  const keys = new Set(group.map((r) => r.cle));
  const mini = computeMiniStats(keys, allMatchs);

  const byMini = group.slice().sort((a, b) => {
    const ma = mini.get(a.cle)!;
    const mb = mini.get(b.cle)!;
    if (mb.pts !== ma.pts) return mb.pts - ma.pts;
    if (mb.diff !== ma.diff) return mb.diff - ma.diff;
    if (mb.bp !== ma.bp) return mb.bp - ma.bp;
    return 0;
  });

  // Regrouper les équipes restant à égalité après le mini-championnat
  const out: ClassementRow[] = [];
  let i = 0;
  while (i < byMini.length) {
    const ref = mini.get(byMini[i].cle)!;
    let j = i + 1;
    while (j < byMini.length) {
      const cur = mini.get(byMini[j].cle)!;
      if (cur.pts === ref.pts && cur.diff === ref.diff && cur.bp === ref.bp) j++;
      else break;
    }
    const sub = byMini.slice(i, j);
    if (sub.length > 1 && sub.length < group.length) {
      out.push(...resolveTiedGroup(sub, allMatchs));
    } else if (sub.length > 1) {
      // Départage final : différence de buts globale puis meilleure attaque
      sub.sort((a, b) => {
        if (b.diff !== a.diff) return b.diff - a.diff;
        if (b.bp !== a.bp) return b.bp - a.bp;
        return a.nom.localeCompare(b.nom, "fr");
      });
      out.push(...sub);
    } else {
      out.push(sub[0]);
    }
    i = j;
  }
  return out;
}

function buildScopeStandings(
  teams: Map<string, string>,
  played: PlayedMatch[],
  scope: Scope
): ClassementRow[] {
  const rows = new Map<string, ClassementRow>();
  for (const [cle, nom] of teams.entries()) {
    rows.set(cle, {
      rang: 0,
      cle,
      nom,
      isBhb: cle === BHB_CLE || nom.toUpperCase().includes("BEAUNE"),
      pts: 0,
      j: 0,
      g: 0,
      n: 0,
      p: 0,
      bp: 0,
      bc: 0,
      diff: 0,
      forme: [],
    });
  }

  for (const m of played) {
    if (scope === "all" || scope === "dom") {
      const r = rows.get(m.domCle);
      if (r) {
        const res: "V" | "N" | "D" = m.scoreDom > m.scoreExt ? "V" : m.scoreDom < m.scoreExt ? "D" : "N";
        r.j += 1;
        if (res === "V") { r.g += 1; r.pts += 3; }
        else if (res === "N") { r.n += 1; r.pts += 2; }
        else { r.p += 1; r.pts += 1; }
        r.bp += m.scoreDom;
        r.bc += m.scoreExt;
        r.diff = r.bp - r.bc;
        r.forme.push({
          matchId: m.id, journee: m.journee, dateIso: m.dateIso, lieu: "Domicile",
          adversaire: m.extNom, pour: m.scoreDom, contre: m.scoreExt, resultat: res,
        });
      }
    }
    if (scope === "all" || scope === "ext") {
      const r = rows.get(m.extCle);
      if (r) {
        const res: "V" | "N" | "D" = m.scoreExt > m.scoreDom ? "V" : m.scoreExt < m.scoreDom ? "D" : "N";
        r.j += 1;
        if (res === "V") { r.g += 1; r.pts += 3; }
        else if (res === "N") { r.n += 1; r.pts += 2; }
        else { r.p += 1; r.pts += 1; }
        r.bp += m.scoreExt;
        r.bc += m.scoreDom;
        r.diff = r.bp - r.bc;
        r.forme.push({
          matchId: m.id, journee: m.journee, dateIso: m.dateIso, lieu: "Extérieur",
          adversaire: m.domNom, pour: m.scoreExt, contre: m.scoreDom, resultat: res,
        });
      }
    }
  }

  // Conserver les 5 derniers résultats (du plus ancien au plus récent)
  for (const r of rows.values()) {
    r.forme = r.forme.slice(-5);
  }

  // Tri initial par points décroissants, puis résolution des égalités
  const byPts = [...rows.values()].sort((a, b) => b.pts - a.pts);
  const sorted: ClassementRow[] = [];
  let i = 0;
  while (i < byPts.length) {
    let j = i + 1;
    while (j < byPts.length && byPts[j].pts === byPts[i].pts) j++;
    const group = byPts.slice(i, j);
    sorted.push(...resolveTiedGroup(group, played));
    i = j;
  }

  sorted.forEach((r, idx) => {
    r.rang = idx + 1;
  });
  return sorted;
}

export async function getClassement(saison: string): Promise<ClassementData> {
  const db = await getDb();
  const [equipesDocs, matchsDocs] = await Promise.all([
    db.collection("champ_equipes").find({ saison }).toArray(),
    db.collection("champ_matchs").find({ saison }).toArray(),
  ]);

  const teams = new Map<string, string>();
  for (const e of equipesDocs as any[]) {
    if (e.cle) teams.set(String(e.cle), String(e.nom ?? e.cle));
  }

  const played: PlayedMatch[] = [];
  for (const m of matchsDocs as any[]) {
    const sd = num(m.score_dom);
    const se = num(m.score_ext);
    if (sd == null || se == null) continue;
    const domCle = String(m.equipe_dom_cle ?? "");
    const extCle = String(m.equipe_ext_cle ?? "");
    if (!domCle || !extCle) continue;
    const domNom = teams.get(domCle) ?? String(m.equipe_dom ?? domCle);
    const extNom = teams.get(extCle) ?? String(m.equipe_ext ?? extCle);
    if (!teams.has(domCle)) teams.set(domCle, domNom);
    if (!teams.has(extCle)) teams.set(extCle, extNom);
    played.push({
      id: String(m._id),
      journee: Number(m.journee_num ?? 0),
      dateIso: String(m.date_iso ?? ""),
      domCle,
      extCle,
      domNom,
      extNom,
      scoreDom: sd,
      scoreExt: se,
    });
  }

  played.sort((a, b) => a.journee - b.journee || a.dateIso.localeCompare(b.dateIso));

  const derniereJournee = played.length ? Math.max(...played.map((m) => m.journee)) : null;
  const derniereDateIso = played.length ? played[played.length - 1].dateIso || null : null;

  return {
    saison,
    derniereJournee,
    derniereDateIso,
    nbMatchs: played.length,
    scopes: {
      all: buildScopeStandings(teams, played, "all"),
      dom: buildScopeStandings(teams, played, "dom"),
      ext: buildScopeStandings(teams, played, "ext"),
    },
  };
}
