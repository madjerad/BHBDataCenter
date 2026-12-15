/* eslint-disable @typescript-eslint/no-explicit-any */
import { getDb } from "./mongo";
import { splitSourceName } from "./format";
import type {
  AttackTypeCounts, BlocPoint, DmaPoint, EffectifData, GkStat, HomeData, JoueurDetail, KpiRow, MatchDetail, MatchRow,
  PlayerMatchRow, PlayerStat, Scope, ScorePoint,
} from "./types";
import { TYPE_LABELS } from "./format";

const n = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const mean = (a: (number | null)[]): number | null => {
  const x = a.filter((v): v is number => v != null);
  return x.length ? x.reduce((s, v) => s + v, 0) / x.length : null;
};
const sum = (a: (number | null | undefined)[]) => a.reduce<number>((s, v) => s + (v ?? 0), 0);
const SCOPES: Scope[] = ["all", "dom", "ext"];
const inScope = (scope: Scope, lieu: string) =>
  scope === "all" || (scope === "dom" ? lieu === "Domicile" : lieu === "Extérieur");
const isoDate = (m: any): string => m.date_iso ?? (m.date instanceof Date ? m.date.toISOString().slice(0, 10) : "");

function toMatchRow(m: any): MatchRow {
  return {
    id: String(m._id), saison: m.saison, journee: m.journee_num, adversaire: m.adversaire, lieu: m.lieu,
    dateIso: isoDate(m), importe: m.statut_import === "importe",
    scoreBhb: n(m.score_bhb), scoreAdv: n(m.score_adv), resultat: m.resultat ?? null,
  };
}

/* ------------------------------------------------------------------ saisons / matchs */
export async function getSaisonContext(param?: string) {
  const db = await getDb();
  const saisons = ((await db.collection("matchs").distinct("saison")) as string[]).sort().reverse();
  let saison: string | undefined = param && saisons.includes(param) ? param : undefined;
  if (!saison) {
    for (const s of saisons) {
      if ((await db.collection("matchs").countDocuments({ saison: s, statut_import: "importe" })) > 0) { saison = s; break; }
    }
    saison ??= saisons[0];
  }
  return { saison: saison ?? null, saisons };
}

export async function getMatchs(saison: string): Promise<MatchRow[]> {
  const db = await getDb();
  const [docs, equipes] = await Promise.all([
    db.collection("matchs").find({ saison }).sort({ journee_num: 1 }).toArray(),
    db.collection("champ_equipes").find({ saison }).toArray(),
  ]);
  const nom = new Map(equipes.map((e: any) => [String(e.cle), String(e.nom)]));
  return docs.map((m) => ({
    ...toMatchRow(m),
    nomFfhb: nom.get(String(m.adversaire_cle)) ?? (m.adversaire ? String(m.adversaire).toUpperCase() : null),
  }));
}

/* ------------------------------------------------------------------ courbes */
function perMinute(rows: any[], field: string): (number | null)[] {
  const out: (number | null)[] = Array(61).fill(null);
  const sorted = rows.slice().sort((a, b) => a.possession_id - b.possession_id);
  let last: number | null = null;
  let i = 0;
  for (let m = 1; m <= 60; m++) {
    while (i < sorted.length && Math.min(60, sorted[i].minute ?? 0) <= m) {
      const v = n(sorted[i][field]);
      if (v != null) last = v;
      i++;
    }
    out[m] = last;
  }
  return out;
}
function scoreCurve(rows: any[]): ScorePoint[] {
  const sorted = rows.slice().sort((a, b) => a.possession_id - b.possession_id);
  const out: ScorePoint[] = [{ minute: 0, bhb: 0, adv: 0, ecart: 0 }];
  let b = 0, a = 0, i = 0;
  for (let m = 1; m <= 60; m++) {
    while (i < sorted.length && Math.min(60, sorted[i].minute ?? 0) <= m) {
      b = n(sorted[i].score_bhb) ?? b; a = n(sorted[i].score_adv) ?? a; i++;
    }
    out.push({ minute: m, bhb: b, adv: a, ecart: b - a });
  }
  return out;
}
function dmaCurve(possByMatch: Map<string, any[]>, ids: string[]): DmaPoint[] {
  const per = ids.map((id) => {
    const rows = possByMatch.get(id) ?? [];
    return { b: perMinute(rows, "dma_bhb"), a: perMinute(rows, "dma_adv") };
  });
  const out: DmaPoint[] = [];
  for (let m = 1; m <= 60; m++) {
    out.push({ minute: m, bhb: mean(per.map((p) => p.b[m])), adv: mean(per.map((p) => p.a[m])) });
  }
  return out;
}
function groupBy<T>(rows: T[], key: (r: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const r of rows) { const k = key(r); (m.get(k) ?? m.set(k, []).get(k)!).push(r); }
  return m;
}

/* ------------------------------------------------------------------ accueil */
const nRef = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const trimmed = v.trim();
    if (!trimmed || /^n\/?a$/i.test(trimmed)) return null;
    const parsed = Number(trimmed.replace(",", ".").replace("%", "").trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};
const ind = (s: any, code: string) => n(s?.indicateurs?.[code]?.total);
const indRef = (s: any, code: string) => nRef(s?.indicateurs?.[code]?.moy_saison_ref);
const isRefSeason2526 = (v: unknown): boolean => {
  if (typeof v !== "string") return false;
  const digits = v.replace(/[^0-9]/g, "");
  return digits === "2526" || digits === "20252026";
};

const KPI_DEFS: {
  key: string;
  label: string;
  hint: string;
  format: "num" | "pct";
  get: (s: any) => number | null;
  getRef: (s: any) => number | null;
}[] = [
  { key: "buts_pour", label: "Buts Pour", hint: "Buts marqués par match", format: "num", get: (s) => ind(s, "buts_marques"), getRef: (s) => indRef(s, "buts_marques") },
  { key: "buts_contre", label: "Buts Contre", hint: "Buts encaissés par match", format: "num", get: (s) => ind(s, "buts_contre"), getRef: (s) => indRef(s, "buts_contre") },
  { key: "nb_poss", label: "Nb Possessions", hint: "Possessions totales du match (BHB + adversaire)", format: "num", get: (s) => ind(s, "nb_possessions"), getRef: (s) => indRef(s, "nb_possessions") },
  { key: "rythme", label: "Rythme", hint: "Possessions par minute", format: "num", get: (s) => ind(s, "rythme_possessions_par_min"), getRef: (s) => indRef(s, "rythme_possessions_par_min") },
  { key: "ratio_but_poss", label: "Ratio But / Possession", hint: "Buts marqués ÷ possessions BHB", format: "pct", get: (s) => ind(s, "ratio_buts_possession_pct"), getRef: (s) => indRef(s, "ratio_buts_possession_pct") },
  { key: "eff_def", label: "Eff Défensive", hint: "Possessions adverses sans but encaissé ÷ possessions adverses", format: "pct", get: (s) => ind(s, "efficacite_defensive_pct"), getRef: (s) => indRef(s, "efficacite_defensive_pct") },
  { key: "eff_tir", label: "Eff Tir", hint: "Buts ÷ tirs (7 m inclus)", format: "pct", get: (s) => ind(s, "efficacite_tir_pct"), getRef: (s) => indRef(s, "efficacite_tir_pct") },
  { key: "dechet", label: "Déchet technique", hint: "Pertes de balle BHB (possessions Tireur = 0) par match", format: "num", get: (s) => ind(s, "dechet_technique"), getRef: (s) => indRef(s, "dechet_technique") },
  { key: "ratio_perte", label: "Ratio Perte de Balle / Possession", hint: "Pertes de balle ÷ possessions BHB", format: "pct", get: (s) => ind(s, "ratio_perte_possession_pct"), getRef: (s) => indRef(s, "ratio_perte_possession_pct") },
  { key: "nb_65", label: "Nb 6 Vs 5", hint: "Possessions jouées en supériorité numérique (7 contre 6)", format: "num", get: (s) => ind(s, "possessions_6v5"), getRef: (s) => indRef(s, "possessions_6v5") },
  { key: "buts_65", label: "But sur 6 Vs 5", hint: "Buts marqués en supériorité numérique", format: "num", get: (s) => ind(s, "buts_6v5"), getRef: (s) => indRef(s, "buts_6v5") },
  { key: "eff_65", label: "Efficacité 6 vs 5", hint: "Buts ÷ possessions en supériorité (matchs sans supériorité exclus de la moyenne)", format: "pct", get: (s) => ind(s, "efficacite_6v5_pct"), getRef: (s) => indRef(s, "efficacite_6v5_pct") },
  { key: "discipline", label: "Discipline", hint: "Exclusions de 2 minutes subies par match", format: "num", get: (s) => n(s?.totaux?.effectif?.exclusions_2min) ?? ind(s, "nb_inf"), getRef: (s) => indRef(s, "discipline") ?? indRef(s, "exclusions_2min") ?? indRef(s, "nb_inf") },
];

const BLOC_LABELS = ["0-8", "8-15", "15-23", "23-30", "30-37", "37-45", "45-53", "53-60"] as const;

function blocForPossession(p: any): string | null {
  if (typeof p.bloc === "string" && (BLOC_LABELS as readonly string[]).includes(p.bloc)) {
    return p.bloc;
  }
  const min = n(p.minute);
  if (min == null) return null;
  if (min < 7.5) return "0-8";
  if (min < 15) return "8-15";
  if (min < 22.5) return "15-23";
  if (min <= 30) {
    if (p.mi_temps === 2 || p.periode === 2) return "30-37";
    return "23-30";
  }
  if (min < 37.5) return "30-37";
  if (min < 45) return "37-45";
  if (min < 52.5) return "45-53";
  return "53-60";
}

function isBhbTurnover(p: any): boolean {
  if (p.tireur_numero !== undefined) return p.tireur_numero === 0 || p.tireur_numero == null;
  if (p.tireur !== undefined) return p.tireur === 0 || p.tireur === "0" || p.tireur == null;
  if (p.perte_balle !== undefined) return Boolean(p.perte_balle);
  return false;
}

function isTruthyFlag(v: unknown): boolean {
  if (v === true || v === 1) return true;
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    return s === "1" || s === "true" || s === "oui" || s === "yes" || s === "inf_start" || s === "x";
  }
  return false;
}

function isInfStartPossession(p: any): boolean {
  if (isTruthyFlag(p?.INF_Start) || isTruthyFlag(p?.inf_start)) return true;
  const ev = String(p?.evenement ?? p?.event ?? p?.marqueur ?? "").trim().toUpperCase();
  if (ev === "INF_START") return true;
  if (Array.isArray(p?.events) && p.events.some((e: any) => String(e).trim().toUpperCase() === "INF_START")) return true;
  return false;
}

const ATTACK_CODES = ["JEU_RAPIDE", "JEU_PLACE", "SANS_OPPOSITION", "SEPT_METRES"] as const;
type AttackCode = (typeof ATTACK_CODES)[number];
const zeroAttackTypes = (): AttackTypeCounts => ({
  JEU_RAPIDE: 0,
  JEU_PLACE: 0,
  SANS_OPPOSITION: 0,
  SEPT_METRES: 0,
});
function isAttackCode(v: string): v is AttackCode {
  return (ATTACK_CODES as readonly string[]).includes(v);
}

export async function getHomeData(saison: string): Promise<HomeData> {
  const db = await getDb();
  const matchs = await db.collection("matchs").find({ saison, statut_import: "importe" }).sort({ journee_num: 1 }).toArray();
  const lieu = new Map(matchs.map((m) => [String(m._id), String(m.lieu)]));
  const ids = [...lieu.keys()];
  const empty = { all: [], dom: [], ext: [] };
  const [synth, blocs, poss, infPeriodes] = ids.length
    ? await Promise.all([
        db.collection("synthese_match").find({ match_id: { $in: ids } }).toArray(),
        db.collection("blocs_temps").find({ match_id: { $in: ids } }).sort({ ordre: 1 }).toArray(),
        db.collection("possessions")
          .find(
            { match_id: { $in: ids } },
            {
              projection: {
                match_id: 1, possession_id: 1, minute: 1, dma_bhb: 1, dma_adv: 1,
                equipe: 1, issue: 1, bloc: 1, mi_temps: 1, periode: 1,
                tireur: 1, tireur_numero: 1, perte_balle: 1, type_attaque_code: 1,
                INF_Start: 1, inf_start: 1, evenement: 1, event: 1, marqueur: 1, events: 1,
              },
            }
          )
          .toArray(),
        db.collection("periodes_numeriques")
          .find(
            { match_id: { $in: ids }, type: "INF" },
            { projection: { match_id: 1, possession_debut: 1, bloc: 1 } }
          )
          .toArray(),
      ])
    : [[], [], [], []];

  const nbMatchs = Object.fromEntries(
    SCOPES.map((s) => [s, ids.filter((id) => inScope(s, lieu.get(id)!)).length])
  ) as Record<Scope, number>;

  const synthByMatchId = new Map(synth.map((s) => [String(s.match_id ?? s._id), s]));
  let ref2526Doc =
    matchs
      .map((m) => synthByMatchId.get(String(m._id)))
      .find((s) => s && isRefSeason2526(s.reference_saison)) ?? null;
  if (!ref2526Doc) {
    ref2526Doc = await db
      .collection("synthese_match")
      .findOne({ reference_saison: { $in: ["25-26", "2526", "2025-2026"] } });
  }

  const kpis: KpiRow[] = KPI_DEFS.map((k) => {
    const r: any = { key: k.key, label: k.label, hint: k.hint, format: k.format };
    for (const s of SCOPES) r[s] = mean(synth.filter((d) => inScope(s, lieu.get(d.match_id) ?? "")).map(k.get));
    r.ref2526 = ref2526Doc ? k.getRef(ref2526Doc) : null;
    return r as KpiRow;
  });

  const possByMatchAndId = new Map<string, any>();
  const matchesWithPossInfStart = new Set<string>();
  for (const p of poss) {
    const mid = String(p.match_id ?? "");
    if (p.possession_id != null) possByMatchAndId.set(`${mid}:${p.possession_id}`, p);
    if (isInfStartPossession(p)) matchesWithPossInfStart.add(mid);
  }

  const blocsOut: Record<Scope, BlocPoint[]> = { ...empty } as any;
  for (const s of SCOPES) {
    const scopePoss = poss.filter((p) => inScope(s, lieu.get(String(p.match_id)) ?? ""));
    const statsByBloc = new Map<string, {
      bhbButs: number; bhbTirs: number; bhbPertes: number; advStops: number; advPoss: number; infCum: number;
      bhbPossByType: AttackTypeCounts; bhbButsByType: AttackTypeCounts;
      advPossByType: AttackTypeCounts; advButsByType: AttackTypeCounts;
    }>();
    const ensureBloc = (bl: string) => {
      let st = statsByBloc.get(bl);
      if (!st) {
        st = {
          bhbButs: 0, bhbTirs: 0, bhbPertes: 0, advStops: 0, advPoss: 0, infCum: 0,
          bhbPossByType: zeroAttackTypes(), bhbButsByType: zeroAttackTypes(),
          advPossByType: zeroAttackTypes(), advButsByType: zeroAttackTypes(),
        };
        statsByBloc.set(bl, st);
      }
      return st;
    };

    for (const p of scopePoss) {
      const bl = blocForPossession(p);
      if (!bl) continue;
      const st = ensureBloc(bl);
      if (isInfStartPossession(p)) {
        st.infCum += 1;
      }
      const typeCode = String(p.type_attaque_code ?? "");
      if (p.equipe === "BHB") {
        if (isBhbTurnover(p) && p.issue !== 1) {
          st.bhbPertes += 1;
        } else {
          st.bhbTirs += 1;
          if (p.issue === 1) st.bhbButs += 1;
        }
        if (isAttackCode(typeCode)) {
          st.bhbPossByType[typeCode] += 1;
          if (p.issue === 1) st.bhbButsByType[typeCode] += 1;
        }
      } else if (p.equipe === "ADV") {
        st.advPoss += 1;
        if (p.issue !== 1) st.advStops += 1;
        if (isAttackCode(typeCode)) {
          st.advPossByType[typeCode] += 1;
          if (p.issue === 1) st.advButsByType[typeCode] += 1;
        }
      }
    }

    for (const ip of infPeriodes) {
      const mid = String(ip.match_id ?? "");
      if (!inScope(s, lieu.get(mid) ?? "") || matchesWithPossInfStart.has(mid)) continue;
      const startPoss = ip.possession_debut != null ? possByMatchAndId.get(`${mid}:${ip.possession_debut}`) : null;
      const bl = typeof ip.bloc === "string" && (BLOC_LABELS as readonly string[]).includes(ip.bloc)
        ? ip.bloc
        : startPoss ? blocForPossession(startPoss) : null;
      if (bl) ensureBloc(bl).infCum += 1;
    }

    const rows = blocs.filter((b) => inScope(s, lieu.get(b.match_id) ?? ""));
    const byOrdre = groupBy(rows, (b) => String(b.ordre));
    const nMatchs = nbMatchs[s];
    blocsOut[s] = [...byOrdre.entries()]
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([, g]) => {
        const blocLabel = String(g[0].bloc);
        const pour = g.map((b) => n(b.buts_bhb)), contre = g.map((b) => n(b.buts_adv));
        const pm = mean(pour) ?? 0, cm = mean(contre) ?? 0, pc = sum(pour), cc = sum(contre);
        const st = statsByBloc.get(blocLabel) ?? {
          bhbButs: 0, bhbTirs: 0, bhbPertes: 0, advStops: 0, advPoss: 0, infCum: 0,
          bhbPossByType: zeroAttackTypes(), bhbButsByType: zeroAttackTypes(),
          advPossByType: zeroAttackTypes(), advButsByType: zeroAttackTypes(),
        };
        return {
          bloc: blocLabel,
          pourMoy: pm, contreMoy: cm, ecartMoy: pm - cm,
          pourCum: pc, contreCum: cc, ecartCum: pc - cc,
          effTir: st.bhbTirs > 0 ? (st.bhbButs / st.bhbTirs) * 100 : null,
          pertesMoy: nMatchs > 0 ? st.bhbPertes / nMatchs : 0,
          pertesCum: st.bhbPertes,
          effDef: st.advPoss > 0 ? (st.advStops / st.advPoss) * 100 : null,
          infCum: st.infCum,
          bhbButs: st.bhbButs,
          bhbTirs: st.bhbTirs,
          advStops: st.advStops,
          advPoss: st.advPoss,
          bhbPossByType: st.bhbPossByType,
          bhbButsByType: st.bhbButsByType,
          advPossByType: st.advPossByType,
          advButsByType: st.advButsByType,
        };
      });
  }

  const possBy = groupBy(poss, (p) => String(p.match_id));
  const dma: Record<Scope, DmaPoint[]> = { ...empty } as any;
  for (const s of SCOPES) dma[s] = ids.length ? dmaCurve(possBy, ids.filter((id) => inScope(s, lieu.get(id)!))) : [];

  return {
    saison, nbMatchs, kpis, blocs: blocsOut, dma,
    bilan: {
      v: matchs.filter((m) => m.resultat === "V").length,
      n: matchs.filter((m) => m.resultat === "N").length,
      d: matchs.filter((m) => m.resultat === "D").length,
      pour: sum(matchs.map((m) => n(m.score_bhb))),
      contre: sum(matchs.map((m) => n(m.score_adv))),
    },
  };
}

/* ------------------------------------------------------------------ joueurs / effectif */
const zeroPlayer = (key: string, o: Partial<PlayerStat>): PlayerStat => ({
  key, numero: null, nom: key, prenom: "", poste: "", isGK: false, matchs: 0, minutes: 0,
  buts: 0, tirs: 0, buts7: 0, tirs7: 0, pertes: 0, exclusions: 0, arrets: 0, tirsSubisFeuille: 0, ...o,
});

async function buildPlayers(saison: string) {
  const db = await getDb();
  const [effs, joueurs, bilan] = await Promise.all([
    db.collection("effectifs").find({ saison }).toArray(),
    db.collection("joueurs").find({}).toArray(),
    db.collection("bilan_effectif").find({ saison }).toArray(),
  ]);
  const jmap = new Map(joueurs.map((j) => [String(j._id), j]));
  const players = new Map<string, PlayerStat>();
  for (const e of effs) {
    const j = jmap.get(String(e.joueur_id));
    players.set(String(e.joueur_id), zeroPlayer(String(e.joueur_id), {
      numero: n(e.numero), nom: String(j?.nom ?? e.joueur_id).toUpperCase(), prenom: String(j?.prenom ?? ""),
      poste: String(e.poste ?? ""), isGK: e.poste === "GB",
    }));
  }
  for (const b of bilan) {
    const key = b.joueur_id ? String(b.joueur_id) : `num-${b.numero}`;
    let p = players.get(key);
    if (!p) {
      const { nom, prenom } = splitSourceName(String(b.nom_prenom_source ?? key));
      p = zeroPlayer(key, { numero: n(b.numero), nom, prenom, poste: String(b.poste_source ?? "") });
      players.set(key, p);
    }
    if (b.arrets_gb != null) p.isGK = true;
    if ((n(b.temps_jeu_min) ?? 0) > 0) p.matchs += 1;
    p.minutes += n(b.temps_jeu_min) ?? 0;
    p.buts += n(b.buts) ?? 0; p.tirs += n(b.tirs) ?? 0;
    p.buts7 += n(b.buts_7m) ?? 0; p.tirs7 += n(b.tirs_7m) ?? 0;
    p.pertes += n(b.pertes_balle) ?? 0; p.exclusions += n(b.exclusions_2min) ?? 0;
    p.arrets += n(b.arrets_gb) ?? 0; p.tirsSubisFeuille += n(b.tirs_subis_gb) ?? 0;
  }
  return { players, bilan, db };
}

/** Arrêts / buts encaissés / possessions adverses par gardien et par type d'attaque (depuis les logs). */
async function computeGk(db: Awaited<ReturnType<typeof getDb>>, saison: string, gkKeys: Set<string>): Promise<GkStat[]> {
  const out = new Map<string, GkStat>([...gkKeys].map((k) => [k, { key: k, byType: {} }]));
  const add = (k: string, type: string, f: "arrets" | "buts" | "possAdv") => {
    const g = out.get(k)!;
    for (const t of [type, "TOTAL"]) (g.byType[t] ??= { arrets: 0, buts: 0, possAdv: 0 })[f] += 1;
  };
  const poss = await db.collection("possessions")
    .find({ saison, equipe: "ADV" }, { projection: { type_attaque_code: 1, issue: 1, arret_gardien_numero: 1, arret_gardien_joueur_id: 1, joueurs_terrain: 1 } })
    .toArray();
  for (const p of poss) {
    const type = String(p.type_attaque_code ?? "AUTRE");
    const onCourt = new Set<string>(
      (p.joueurs_terrain ?? []).map((j: any) => (j.joueur_id ? String(j.joueur_id) : `num-${j.numero}`)).filter((k: string) => gkKeys.has(k))
    );
    for (const k of onCourt) { add(k, type, "possAdv"); if (p.issue === 1) add(k, type, "buts"); }
    if (p.arret_gardien_numero) {
      const s = p.arret_gardien_joueur_id ? String(p.arret_gardien_joueur_id) : `num-${p.arret_gardien_numero}`;
      if (gkKeys.has(s)) add(s, type, "arrets");
    }
  }
  return [...out.values()];
}

/** Arrêts / buts encaissés / possessions adverses par gardien et par type d'attaque, par match (depuis les logs). */
async function computeGkByMatch(
  db: Awaited<ReturnType<typeof getDb>>,
  saison: string,
  gkKey: string
): Promise<Map<string, Record<string, { arrets: number; buts: number; possAdv: number }>>> {
  const byMatch = new Map<string, Record<string, { arrets: number; buts: number; possAdv: number }>>();
  const add = (matchId: string, type: string, f: "arrets" | "buts" | "possAdv") => {
    let m = byMatch.get(matchId);
    if (!m) {
      m = {};
      byMatch.set(matchId, m);
    }
    for (const t of [type, "TOTAL"]) (m[t] ??= { arrets: 0, buts: 0, possAdv: 0 })[f] += 1;
  };
  const poss = await db.collection("possessions")
    .find(
      { saison, equipe: "ADV" },
      { projection: { match_id: 1, type_attaque_code: 1, issue: 1, arret_gardien_numero: 1, arret_gardien_joueur_id: 1, joueurs_terrain: 1 } }
    )
    .toArray();
  for (const p of poss) {
    const mid = String(p.match_id ?? "");
    if (!mid) continue;
    const type = String(p.type_attaque_code ?? "AUTRE");
    const onCourt = (p.joueurs_terrain ?? []).some(
      (j: any) => (j.joueur_id ? String(j.joueur_id) : `num-${j.numero}`) === gkKey
    );
    if (onCourt) {
      add(mid, type, "possAdv");
      if (p.issue === 1) add(mid, type, "buts");
    }
    if (p.arret_gardien_numero) {
      const s = p.arret_gardien_joueur_id ? String(p.arret_gardien_joueur_id) : `num-${p.arret_gardien_numero}`;
      if (s === gkKey) add(mid, type, "arrets");
    }
  }
  return byMatch;
}

const sortPlayers = (a: PlayerStat, b: PlayerStat) => (a.numero ?? 999) - (b.numero ?? 999);

export async function getEffectifData(saison: string): Promise<EffectifData> {
  const { players, db } = await buildPlayers(saison);
  const all = [...players.values()].sort(sortPlayers);
  const gkKeys = new Set(all.filter((p) => p.isGK && p.matchs > 0).map((p) => p.key));
  const gks = gkKeys.size ? await computeGk(db, saison, gkKeys) : [];
  const nbMatchs = await db.collection("matchs").countDocuments({ saison, statut_import: "importe" });
  return { saison, players: all, gks, nbMatchs };
}

export async function getJoueurs(saison: string): Promise<PlayerStat[]> {
  const { players } = await buildPlayers(saison);
  return [...players.values()].sort(sortPlayers);
}

export async function getJoueurDetail(saison: string, key: string): Promise<JoueurDetail | null> {
  const { players, bilan, db } = await buildPlayers(saison);
  const player = players.get(key);
  if (!player) return null;
  const rows = bilan.filter((b) => (b.joueur_id ? String(b.joueur_id) : `num-${b.numero}`) === key);
  const isActiveGk = player.isGK && player.matchs > 0;
  const [mdocs, equipes, gks, gkByMatch] = await Promise.all([
    db.collection("matchs").find({ saison }).toArray(),
    db.collection("champ_equipes").find({ saison }).toArray(),
    isActiveGk ? computeGk(db, saison, new Set([key])) : Promise.resolve([]),
    isActiveGk ? computeGkByMatch(db, saison, key) : Promise.resolve(new Map()),
  ]);
  const nom = new Map(equipes.map((e: any) => [String(e.cle), String(e.nom)]));
  const mmap = new Map(
    mdocs.map((m) => [
      String(m._id),
      { ...toMatchRow(m), nomFfhb: nom.get(String(m.adversaire_cle)) ?? (m.adversaire ? String(m.adversaire).toUpperCase() : null) },
    ])
  );
  const matchs: PlayerMatchRow[] = rows
    .map((b) => {
      const mid = String(b.match_id);
      const m = mmap.get(mid);
      return {
        matchId: mid, journee: m?.journee ?? b.journee_num, adversaire: m?.adversaire ?? "",
        nomFfhb: m?.nomFfhb ?? null, lieu: (m?.lieu ?? "Domicile") as any,
        dateIso: m?.dateIso ?? "", minutes: n(b.temps_jeu_min), buts: n(b.buts), tirs: n(b.tirs), buts7: n(b.buts_7m), tirs7: n(b.tirs_7m),
        pertes: n(b.pertes_balle), exclusions: n(b.exclusions_2min), arrets: n(b.arrets_gb), tirsSubis: n(b.tirs_subis_gb),
        gkByType: isActiveGk ? (gkByMatch.get(mid) ?? null) : null,
      };
    })
    .sort((a, b) => a.journee - b.journee);
  const gk = gks[0] ?? null;
  return { saison, player, gk, matchs };
}

/* ------------------------------------------------------------------ détail d'un match */
export async function getMatchDetail(id: string): Promise<MatchDetail | null> {
  const db = await getDb();
  const m = await db.collection("matchs").findOne({ _id: id as any });
  if (!m) return null;
  const q = { match_id: id };
  const [synth, types, blocs, periodes, series, bilan, poss, joueurs] = await Promise.all([
    db.collection("synthese_match").findOne({ _id: id as any }),
    db.collection("types_attaque").find(q).toArray(),
    db.collection("blocs_temps").find(q).sort({ ordre: 1 }).toArray(),
    db.collection("periodes_numeriques").find(q).toArray(),
    db.collection("series").find(q).toArray(),
    db.collection("bilan_effectif").find(q).toArray(),
    db.collection("possessions").find(q, { projection: { possession_id: 1, minute: 1, score_bhb: 1, score_adv: 1, dma_bhb: 1, dma_adv: 1 } }).toArray(),
    db.collection("joueurs").find({}).toArray(),
  ]);
  const jmap = new Map(joueurs.map((j) => [String(j._id), j]));
  const order = ["JEU_RAPIDE", "JEU_PLACE", "SANS_OPPOSITION", "SEPT_METRES"];
  const brvDoc: any = synth?.brv ?? null;

  return {
    match: toMatchRow(m),
    libelleSource: synth?.libelle_source ?? null,
    referenceSaison: synth?.reference_saison ?? null,
    scoreMt: { mt1: synth?.score_final?.mt1 ?? null, mt2: synth?.score_final?.mt2 ?? null },
    indicateurs: Object.entries((synth?.indicateurs ?? {}) as Record<string, any>).map(([code, v]) => ({
      code, libelle: String(v.libelle ?? code), mt1: v.mt1 ?? null, mt2: v.mt2 ?? null, total: v.total ?? null, ref: v.moy_saison_ref ?? null,
    })),
    types: types
      .sort((a, b) => order.indexOf(a.type_attaque_code) - order.indexOf(b.type_attaque_code))
      .map((t) => ({
        code: t.type_attaque_code, label: TYPE_LABELS[t.type_attaque_code] ?? String(t.type_attaque ?? t.type_attaque_code),
        bhbButs: n(t.bhb_buts), bhbPoss: n(t.bhb_possessions), bhbEff: n(t.bhb_efficacite_pct), bhbDechets: n(t.bhb_dechets),
        bhbTauxDechets: n(t.bhb_taux_dechets_pct), advButs: n(t.adv_buts_encaisses), advPoss: n(t.adv_possessions), advEff: n(t.adv_efficacite_pct),
      })),
    typesTotal: synth?.totaux?.types_attaque ?? null,
    blocs: blocs.map((b) => ({ bloc: String(b.bloc), pour: n(b.buts_bhb), contre: n(b.buts_adv), ecart: n(b.differentiel) })),
    periodes: periodes
      .map((p) => ({
        type: p.type, numero: p.numero_periode, possDebut: n(p.possession_debut), butsBhb: n(p.buts_bhb), butsAdv: n(p.buts_adv),
        diff: n(p.differentiel), possBhb: n(p.possessions_bhb), possAdv: n(p.possessions_adv),
      }))
      .sort((a, b) => (a.type === b.type ? a.numero - b.numero : a.type === "SUP" ? -1 : 1)),
    series: series
      .map((s) => ({ categorie: s.categorie, longueur: s.longueur, libelle: String(s.libelle ?? ""), nombre: n(s.nombre_series), partPct: n(s.part_pct) }))
      .sort((a, b) => (a.categorie === b.categorie ? a.longueur - b.longueur : a.categorie === "OFFENSIVE" ? -1 : 1)),
    brv: brvDoc
      ? {
          recuperations: n(brvDoc.recuperations_defensives_adv), brv: n(brvDoc.brv?.valeur), tauxValorisation: n(brvDoc.brv?.taux_valorisation_pct),
          butsMarques: n(brvDoc.buts_marques_bhb), partNum: n(brvDoc.part_buts_brv?.numerateur), partDen: n(brvDoc.part_buts_brv?.denominateur),
          partPct: n(brvDoc.part_buts_brv?.pct),
        }
      : null,
    effectif: bilan
      .map((b) => {
        const j = b.joueur_id ? jmap.get(String(b.joueur_id)) : null;
        const sn = splitSourceName(String(b.nom_prenom_source ?? ""));
        return {
          numero: b.numero, joueurKey: b.joueur_id ? String(b.joueur_id) : `num-${b.numero}`,
          nom: j ? `${j.prenom} ${String(j.nom).toUpperCase()}` : `${sn.prenom} ${sn.nom}`.trim(), poste: b.poste_source ?? null,
          minutes: n(b.temps_jeu_min), buts: n(b.buts), tirs: n(b.tirs), eff: n(b.efficacite_tir_pct), buts7: n(b.buts_7m), tirs7: n(b.tirs_7m),
          pertes: n(b.pertes_balle), arrets: n(b.arrets_gb), tirsSubis: n(b.tirs_subis_gb), arretsPct: n(b.arrets_gb_pct), exclusions: n(b.exclusions_2min),
        };
      })
      .sort((a, b) => (b.minutes ?? 0) - (a.minutes ?? 0)),
    score: scoreCurve(poss),
    dma: dmaCurve(new Map([[id, poss]]), [id]),
  };
}
