/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Db } from "mongodb";

// In-memory MongoDB mock for AI Studio when MongoDB is offline or unconfigured.
// Mirrors the exact collection schemas queried in src/lib/queries.ts and src/lib/analyse.ts.

const BLOCS = ["0-8", "8-15", "15-23", "23-30", "30-37", "37-45", "45-53", "53-60"];
const ATTACK_TYPES = ["JEU_RAPIDE", "JEU_PLACE", "SANS_OPPOSITION", "SEPT_METRES"] as const;

function matchesFilter(doc: any, filter: Record<string, any> = {}): boolean {
  for (const [k, cond] of Object.entries(filter)) {
    if (k === "$or" && Array.isArray(cond)) {
      if (!cond.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    const val = doc?.[k];
    if (cond !== null && typeof cond === "object" && !Array.isArray(cond) && !(cond instanceof Date)) {
      if ("$in" in cond) {
        if (!Array.isArray(cond.$in) || !cond.$in.includes(val)) return false;
      }
      if ("$ne" in cond) {
        if (val === cond.$ne) return false;
      }
    } else if (val !== cond) {
      return false;
    }
  }
  return true;
}

function applyProjection(doc: any, projection?: Record<string, any>) {
  if (!projection) return doc;
  const keys = Object.entries(projection)
    .filter(([, v]) => v === 1 || v === true)
    .map(([k]) => k);
  if (keys.length === 0) return doc;
  const out: any = {};
  if ("_id" in doc && projection._id !== 0) out._id = doc._id;
  for (const k of keys) {
    if (k in doc) out[k] = doc[k];
  }
  return out;
}

function createMockCollection(docs: any[]) {
  return {
    find(filter: Record<string, any> = {}, options?: { projection?: Record<string, any> }) {
      let result = docs.filter((d) => matchesFilter(d, filter));
      let proj = options?.projection;
      const cursor = {
        sort(spec: Record<string, 1 | -1>) {
          const entries = Object.entries(spec);
          result = result.slice().sort((a, b) => {
            for (const [f, dir] of entries) {
              const av = a?.[f];
              const bv = b?.[f];
              if (av === bv) continue;
              if (av == null) return dir;
              if (bv == null) return -dir;
              return av < bv ? -dir : dir;
            }
            return 0;
          });
          return cursor;
        },
        project(p: Record<string, any>) {
          proj = p;
          return cursor;
        },
        async toArray() {
          return result.map((d) => applyProjection(d, proj));
        },
      };
      return cursor;
    },
    async findOne(filter: Record<string, any> = {}) {
      return docs.find((d) => matchesFilter(d, filter)) ?? null;
    },
    async distinct(field: string, filter: Record<string, any> = {}) {
      const set = new Set<any>();
      for (const d of docs) {
        if (matchesFilter(d, filter) && d?.[field] !== undefined) set.add(d[field]);
      }
      return [...set];
    },
    async countDocuments(filter: Record<string, any> = {}) {
      return docs.filter((d) => matchesFilter(d, filter)).length;
    },
    aggregate(pipeline: any[]) {
      return {
        async toArray() {
          let rows = docs.slice();
          for (const stage of pipeline) {
            if (stage.$match) {
              rows = rows.filter((d) => matchesFilter(d, stage.$match));
            } else if (stage.$group) {
              const idSpec = stage.$group._id as Record<string, string>;
              const groups = new Map<string, { _id: Record<string, any>; n: number }>();
              for (const r of rows) {
                const keyObj: Record<string, any> = {};
                for (const [alias, expr] of Object.entries(idSpec)) {
                  const field = expr.startsWith("$") ? expr.slice(1) : expr;
                  keyObj[alias] = r?.[field] ?? null;
                }
                const keyStr = JSON.stringify(keyObj);
                const g = groups.get(keyStr) ?? { _id: keyObj, n: 0 };
                g.n += stage.$group.n?.$sum ?? 1;
                groups.set(keyStr, g);
              }
              rows = [...groups.values()];
            }
          }
          return rows;
        },
      };
    },
  };
}

function buildSeedData() {
  const players = [
    { _id: "j_16", numero: 16, nom: "MOREAU", prenom: "Lucas", poste: "GB" },
    { _id: "j_12", numero: 12, nom: "BERNARD", prenom: "Clément", poste: "GB" },
    { _id: "j_2", numero: 2, nom: "MARTIN", prenom: "Hugo", poste: "ALG" },
    { _id: "j_3", numero: 3, nom: "NAUDIN", prenom: "Théo", poste: "DC" },
    { _id: "j_4", numero: 4, nom: "PETIT", prenom: "Romain", poste: "ARD" },
    { _id: "j_7", numero: 7, nom: "GARNIER", prenom: "Antoine", poste: "ARG" },
    { _id: "j_8", numero: 8, nom: "ROUSSEAU", prenom: "Maxime", poste: "PVT" },
    { _id: "j_10", numero: 10, nom: "LEFEBVRE", prenom: "Julien", poste: "DC" },
    { _id: "j_13", numero: 13, nom: "DUBOIS", prenom: "Bastien", poste: "ALD" },
    { _id: "j_19", numero: 19, nom: "LAURENT", prenom: "Thomas", poste: "ARG" },
    { _id: "j_24", numero: 24, nom: "SIMON", prenom: "Mathis", poste: "PVT" },
    { _id: "j_33", numero: 33, nom: "MICHEL", prenom: "Paul", poste: "ARD" },
  ];

  const saison = "2526";
  const matchDefs = [
    { id: "2526_J01", j: 1, adv: "Annecy Handball", cle: "annecy handball", nomFfhb: "ANNECY HANDBALL", lieu: "Domicile", date: "2025-09-13", imp: true, sb: 31, sa: 27 },
    { id: "2526_J02", j: 2, adv: "Chambéry Savoie HB", cle: "chambery savoie hb", nomFfhb: "CHAMBERY SAVOIE HB", lieu: "Extérieur", date: "2025-09-20", imp: true, sb: 28, sa: 30 },
    { id: "2526_J03", j: 3, adv: "US Ivry", cle: "us ivry", nomFfhb: "US IVRY", lieu: "Domicile", date: "2025-09-27", imp: true, sb: 33, sa: 29 },
    { id: "2526_J04", j: 4, adv: "Villeurbanne HA", cle: "villeurbanne handball association", nomFfhb: "VILLEURBANNE HANDBALL ASSOCIATION", lieu: "Extérieur", date: "2025-10-04", imp: true, sb: 29, sa: 29 },
    { id: "2526_J05", j: 5, adv: "Sélestat Alsace HB", cle: "selestat alsace handball", nomFfhb: "SELESTAT ALSACE HANDBALL", lieu: "Domicile", date: "2025-10-11", imp: true, sb: 34, sa: 26 },
    { id: "2526_J06", j: 6, adv: "Torcy HB Marne-la-Vallée", cle: "torcy hb marne-la-vallee", nomFfhb: "TORCY HB MARNE-LA-VALLEE", lieu: "Extérieur", date: "2025-10-18", imp: false, sb: null, sa: null },
    { id: "2526_J07", j: 7, adv: "Villemomble HB", cle: "villemomble hb", nomFfhb: "VILLEMOMBLE HB", lieu: "Domicile", date: "2025-11-01", imp: false, sb: null, sa: null },
    { id: "2526_J08", j: 8, adv: "AS St Brice", cle: "as st brice", nomFfhb: "AS ST BRICE", lieu: "Extérieur", date: "2025-11-08", imp: false, sb: null, sa: null },
  ];

  const matchs = matchDefs.map((m) => ({
    _id: m.id,
    saison,
    journee_num: m.j,
    adversaire: m.adv,
    adversaire_cle: m.cle,
    lieu: m.lieu,
    date_iso: m.date,
    statut_import: m.imp ? "importe" : "a_jouer",
    score_bhb: m.sb,
    score_adv: m.sa,
    resultat: m.sb != null && m.sa != null ? (m.sb > m.sa ? "V" : m.sb < m.sa ? "D" : "N") : null,
  }));

  const joueurs = players.map((p) => ({ _id: p._id, nom: p.nom, prenom: p.prenom }));
  const effectifs = players.map((p) => ({ saison, joueur_id: p._id, numero: p.numero, poste: p.poste }));

  const synthese_match: any[] = [];
  const blocs_temps: any[] = [];
  const types_attaque: any[] = [];
  const periodes_numeriques: any[] = [];
  const series: any[] = [];
  const bilan_effectif: any[] = [];
  const possessions: any[] = [];

  for (const m of matchDefs.filter((x) => x.imp)) {
    const sb = m.sb!;
    const sa = m.sa!;
    const possBhb = 54 + (m.j % 4);
    const possAdv = 53 + ((m.j + 1) % 4);
    const totPoss = possBhb + possAdv;
    const mt1b = Math.floor(sb / 2);
    const mt1a = Math.floor(sa / 2);
    const mt2b = sb - mt1b;
    const mt2a = sa - mt1a;
    const dechets = 9 + (m.j % 3);
    const excl = 3 + (m.j % 3);
    const p65 = 4 + (m.j % 3);
    const b65 = Math.min(p65, 3 + (m.j % 2));

    synthese_match.push({
      _id: m.id,
      match_id: m.id,
      libelle_source: `BHB vs ${m.adv}`,
      reference_saison: "2425",
      score_final: { mt1: { bhb: mt1b, adv: mt1a }, mt2: { bhb: mt2b, adv: mt2a } },
      indicateurs: {
        buts_marques: { libelle: "Buts marqués", mt1: mt1b, mt2: mt2b, total: sb, moy_saison_ref: 29.4 },
        buts_contre: { libelle: "Buts encaissés", mt1: mt1a, mt2: mt2a, total: sa, moy_saison_ref: 28.8 },
        differentiel: { libelle: "Écart final", mt1: mt1b - mt1a, mt2: mt2b - mt2a, total: sb - sa, moy_saison_ref: 0.6 },
        nb_possessions: { libelle: "Nombre de possessions", mt1: Math.round(totPoss / 2), mt2: totPoss - Math.round(totPoss / 2), total: totPoss, moy_saison_ref: 106 },
        rythme_possessions_par_min: { libelle: "Rythme (poss./min)", mt1: Number((totPoss / 60).toFixed(2)), mt2: Number((totPoss / 60).toFixed(2)), total: Number((totPoss / 60).toFixed(2)), moy_saison_ref: 1.77 },
        ratio_buts_possession_pct: { libelle: "Ratio buts / possession (%)", mt1: Number(((mt1b / (possBhb / 2)) * 100).toFixed(1)), mt2: Number(((mt2b / (possBhb / 2)) * 100).toFixed(1)), total: Number(((sb / possBhb) * 100).toFixed(1)), moy_saison_ref: 54.2 },
        efficacite_defensive_pct: { libelle: "Efficacité défensive (%)", mt1: Number((100 - (mt1a / (possAdv / 2)) * 100).toFixed(1)), mt2: Number((100 - (mt2a / (possAdv / 2)) * 100).toFixed(1)), total: Number((100 - (sa / possAdv) * 100).toFixed(1)), moy_saison_ref: 46.5 },
        efficacite_tir_pct: { libelle: "Efficacité au tir (%)", mt1: 63.0, mt2: 65.5, total: Number(((sb / (sb + 16)) * 100).toFixed(1)), moy_saison_ref: 61.5 },
        dechet_technique: { libelle: "Déchet technique (pertes)", mt1: Math.floor(dechets / 2), mt2: dechets - Math.floor(dechets / 2), total: dechets, moy_saison_ref: 11.2 },
        ratio_perte_possession_pct: { libelle: "Ratio pertes / possession (%)", mt1: 16.5, mt2: 18.2, total: Number(((dechets / possBhb) * 100).toFixed(1)), moy_saison_ref: 20.8 },
        possessions_6v5: { libelle: "Possessions 6 vs 5", mt1: Math.floor(p65 / 2), mt2: p65 - Math.floor(p65 / 2), total: p65, moy_saison_ref: 5.0 },
        buts_6v5: { libelle: "Buts en 6 vs 5", mt1: Math.floor(b65 / 2), mt2: b65 - Math.floor(b65 / 2), total: b65, moy_saison_ref: 3.1 },
        efficacite_6v5_pct: { libelle: "Efficacité 6 vs 5 (%)", mt1: 66.7, mt2: 70.0, total: Number(((b65 / p65) * 100).toFixed(1)), moy_saison_ref: 62.0 },
        nb_inf: { libelle: "Exclusions 2 min subies", mt1: 1, mt2: excl - 1, total: excl, moy_saison_ref: 4.1 },
      },
      totaux: {
        effectif: { exclusions_2min: excl },
        types_attaque: {
          bhb_buts: sb,
          bhb_possessions: possBhb,
          bhb_efficacite_pct: Number(((sb / possBhb) * 100).toFixed(1)),
          bhb_dechets: dechets,
          bhb_taux_dechets_pct: Number(((dechets / possBhb) * 100).toFixed(1)),
          adv_buts_encaisses: sa,
          adv_possessions: possAdv,
          adv_efficacite_pct: Number(((sa / possAdv) * 100).toFixed(1)),
        },
      },
      brv: {
        recuperations_defensives_adv: 11 + (m.j % 4),
        brv: { valeur: 7 + (m.j % 3), taux_valorisation_pct: 63.6 },
        buts_marques_bhb: sb,
        part_buts_brv: { numerateur: 7 + (m.j % 3), denominateur: sb, pct: Number((((7 + (m.j % 3)) / sb) * 100).toFixed(1)) },
      },
    });

    // Blocs de temps (8 blocs summing to sb and sa)
    let remB = sb;
    let remA = sa;
    for (let i = 0; i < BLOCS.length; i++) {
      const left = BLOCS.length - i;
      const bb = i === BLOCS.length - 1 ? remB : Math.max(1, Math.round(remB / left + ((m.j + i) % 3) - 1));
      const ba = i === BLOCS.length - 1 ? remA : Math.max(1, Math.round(remA / left + ((m.j + i + 1) % 3) - 1));
      remB -= bb;
      remA -= ba;
      blocs_temps.push({ match_id: m.id, ordre: i + 1, bloc: BLOCS[i], buts_bhb: bb, buts_adv: ba, differentiel: bb - ba });
    }

    // Types d'attaque
    const jrB = Math.round(sb * 0.28), jpB = Math.round(sb * 0.56), soB = 2, smB = sb - jrB - jpB - soB;
    const jrA = Math.round(sa * 0.25), jpA = Math.round(sa * 0.6), soA = 1, smA = sa - jrA - jpA - soA;
    const typeRows = [
      { code: "JEU_RAPIDE", bb: jrB, bp: jrB + 5, bd: 2, ab: jrA, ap: jrA + 5 },
      { code: "JEU_PLACE", bb: jpB, bp: jpB + 14, bd: dechets - 2, ab: jpA, ap: jpA + 15 },
      { code: "SANS_OPPOSITION", bb: soB, bp: soB + 1, bd: 0, ab: soA, ap: soA + 1 },
      { code: "SEPT_METRES", bb: smB, bp: smB + 1, bd: 0, ab: smA, ap: smA + 1 },
    ];
    for (const tr of typeRows) {
      types_attaque.push({
        match_id: m.id,
        type_attaque_code: tr.code,
        bhb_buts: tr.bb,
        bhb_possessions: tr.bp,
        bhb_efficacite_pct: Number(((tr.bb / tr.bp) * 100).toFixed(1)),
        bhb_dechets: tr.bd,
        bhb_taux_dechets_pct: Number(((tr.bd / tr.bp) * 100).toFixed(1)),
        adv_buts_encaisses: tr.ab,
        adv_possessions: tr.ap,
        adv_efficacite_pct: Number(((tr.ab / tr.ap) * 100).toFixed(1)),
      });
    }

    const infP1 = 18 + m.j * 5;
    const infP2 = 58 + m.j * 6;
    const infP3 = m.j % 2 === 1 ? 82 + m.j * 2 : null;

    // Périodes numériques
    periodes_numeriques.push(
      { match_id: m.id, type: "SUP", numero_periode: 1, possession_debut: 18, buts_bhb: 2, buts_adv: 1, differentiel: 1, possessions_bhb: 3, possessions_adv: 2 },
      { match_id: m.id, type: "SUP", numero_periode: 2, possession_debut: 62, buts_bhb: 2, buts_adv: 0, differentiel: 2, possessions_bhb: 2, possessions_adv: 2 },
      { match_id: m.id, type: "INF", numero_periode: 1, possession_debut: infP1, buts_bhb: 1, buts_adv: 2, differentiel: -1, possessions_bhb: 2, possessions_adv: 3 },
      { match_id: m.id, type: "INF", numero_periode: 2, possession_debut: infP2, buts_bhb: 1, buts_adv: 1, differentiel: 0, possessions_bhb: 2, possessions_adv: 2 },
      ...(infP3 ? [{ match_id: m.id, type: "INF", numero_periode: 3, possession_debut: infP3, buts_bhb: 1, buts_adv: 1, differentiel: 0, possessions_bhb: 2, possessions_adv: 2 }] : [])
    );

    // Séries
    series.push(
      { match_id: m.id, categorie: "OFFENSIVE", longueur: 2, libelle: "Série Offensive : 2 buts", nombre_series: 5, part_pct: 45.5 },
      { match_id: m.id, categorie: "OFFENSIVE", longueur: 3, libelle: "Série Offensive : 3 buts", nombre_series: 3, part_pct: 36.4 },
      { match_id: m.id, categorie: "OFFENSIVE", longueur: 4, libelle: "Série Offensive : 4+ buts", nombre_series: 2, part_pct: 18.1 },
      { match_id: m.id, categorie: "DEFENSIVE", longueur: 2, libelle: "Série Défensive : 2 stops", nombre_series: 6, part_pct: 54.5 },
      { match_id: m.id, categorie: "DEFENSIVE", longueur: 3, libelle: "Série Défensive : 3 stops", nombre_series: 3, part_pct: 27.3 },
      { match_id: m.id, categorie: "DEFENSIVE", longueur: 4, libelle: "Série Défensive : 4+ stops", nombre_series: 2, part_pct: 18.2 }
    );

    // Bilan effectif par joueur
    const goalShares = [0, 0, 4, 6, 4, 5, 3, 4, 3, 2, 1, 2];
    let goalsAssigned = 0;
    players.forEach((p, idx) => {
      const isGK = p.poste === "GB";
      if (isGK) {
        const min = idx === 0 ? 40 : 20;
        const tirsSubis = idx === 0 ? Math.round(sa * 0.9) : Math.round(sa * 0.5);
        const arrets = idx === 0 ? 11 + (m.j % 3) : 5 + (m.j % 2);
        bilan_effectif.push({
          saison, match_id: m.id, journee_num: m.j, joueur_id: p._id, numero: p.numero, poste_source: p.poste,
          temps_jeu_min: min, buts: 0, tirs: 0, efficacite_tir_pct: null, buts_7m: 0, tirs_7m: 0, pertes_balle: 0,
          exclusions_2min: 0, arrets_gb: arrets, tirs_subis_gb: tirsSubis, arrets_gb_pct: Number(((arrets / (arrets + Math.round(sa / 2))) * 100).toFixed(1)),
        });
      } else {
        const isLast = idx === players.length - 1;
        const b = isLast ? Math.max(0, sb - goalsAssigned) : Math.max(0, goalShares[idx] + ((m.j + idx) % 3) - 1);
        goalsAssigned += b;
        const t = b + 1 + ((idx + m.j) % 3);
        const b7 = p.numero === 3 ? 2 : p.numero === 2 ? 1 : 0;
        const t7 = b7 > 0 ? b7 + (m.j % 2 === 0 && p.numero === 3 ? 1 : 0) : 0;
        bilan_effectif.push({
          saison, match_id: m.id, journee_num: m.j, joueur_id: p._id, numero: p.numero, poste_source: p.poste,
          temps_jeu_min: 22 + ((idx * 7 + m.j * 3) % 32),
          buts: b, tirs: t, efficacite_tir_pct: t > 0 ? Number(((b / t) * 100).toFixed(1)) : null,
          buts_7m: b7, tirs_7m: t7, pertes_balle: (idx + m.j) % 3, exclusions_2min: (idx + m.j) % 4 === 0 ? 1 : 0,
          arrets_gb: null, tirs_subis_gb: null, arrets_gb_pct: null,
        });
      }
    });

    // Possessions (for score curve, DMA curve, and GK stats by attack type)
    let curB = 0;
    let curA = 0;
    for (let pid = 1; pid <= totPoss; pid++) {
      const minute = Math.min(60, Math.max(1, Math.ceil((pid / totPoss) * 60)));
      const eq = pid % 2 === 1 ? "BHB" : "ADV";
      const targetB = Math.round((pid / totPoss) * sb);
      const targetA = Math.round((pid / totPoss) * sa);
      let issue: 0 | 1 = 0;
      if (eq === "BHB" && curB < targetB) { curB++; issue = 1; }
      if (eq === "ADV" && curA < targetA) { curA++; issue = 1; }
      const gk = minute <= 40 ? { joueur_id: "j_16", numero: 16 } : { joueur_id: "j_12", numero: 12 };
      const typeCode = ATTACK_TYPES[(pid + m.j) % ATTACK_TYPES.length];
      const isSave = eq === "ADV" && issue === 0 && pid % 4 === 0;
      const isBhbTurnover = eq === "BHB" && issue === 0 && pid % 5 === 1;
      const blocIdx = Math.min(BLOCS.length - 1, Math.floor(((pid - 1) / totPoss) * BLOCS.length));
      const isInfStart = pid === infP1 || pid === infP2 || (infP3 != null && pid === infP3);
      possessions.push({
        saison,
        match_id: m.id,
        possession_id: pid,
        minute,
        bloc: BLOCS[blocIdx],
        equipe: eq,
        score_bhb: curB,
        score_adv: curA,
        dma_bhb: Number((0.49 + 0.08 * Math.sin(pid / 14 + m.j)).toFixed(3)),
        dma_adv: Number((0.46 + 0.07 * Math.cos(pid / 15 + m.j)).toFixed(3)),
        type_attaque_code: typeCode,
        issue,
        INF_Start: isInfStart,
        tireur_numero: eq === "BHB" ? (isBhbTurnover ? 0 : [3, 4, 7, 10, 13][pid % 5]) : null,
        arret_gardien_numero: isSave ? gk.numero : null,
        arret_gardien_joueur_id: isSave ? gk.joueur_id : null,
        joueurs_terrain: [gk, { joueur_id: "j_3", numero: 3 }, { joueur_id: "j_4", numero: 4 }, { joueur_id: "j_7", numero: 7 }, { joueur_id: "j_8", numero: 8 }, { joueur_id: "j_10", numero: 10 }, { joueur_id: "j_13", numero: 13 }],
      });
    }
  }

  // Champ equipes & opponent analysis data for upcoming opponents (Torcy, Villemomble, AS St Brice)
  const champEquipesDefs = [
    { cle: "beaune handball", nom: "BEAUNE HANDBALL" },
    { cle: "torcy hb marne-la-vallee", nom: "TORCY HB MARNE-LA-VALLEE" },
    { cle: "villemomble hb", nom: "VILLEMOMBLE HB" },
    { cle: "as st brice", nom: "AS ST BRICE" },
    { cle: "annecy handball", nom: "ANNECY HANDBALL" },
    { cle: "chambery savoie hb", nom: "CHAMBERY SAVOIE HB" },
    { cle: "us ivry", nom: "US IVRY" },
    { cle: "villeurbanne handball association", nom: "VILLEURBANNE HANDBALL ASSOCIATION" },
    { cle: "selestat alsace handball", nom: "SELESTAT ALSACE HANDBALL" },
  ];
  const champ_equipes = champEquipesDefs.map((e) => ({ saison, ...e }));

  const champ_matchs: any[] = [];
  const champ_actions: any[] = [];
  const champ_joueurs_match: any[] = [];

  const upcomingTargets = [
    { cle: "torcy hb marne-la-vallee", nom: "TORCY HB MARNE-LA-VALLEE" },
    { cle: "villemomble hb", nom: "VILLEMOMBLE HB" },
    { cle: "as st brice", nom: "AS ST BRICE" },
  ];
  const oppRivals = [
    { cle: "annecy handball", nom: "ANNECY HANDBALL" },
    { cle: "us ivry", nom: "US IVRY" },
    { cle: "selestat alsace handball", nom: "SELESTAT ALSACE HANDBALL" },
    { cle: "chambery savoie hb", nom: "CHAMBERY SAVOIE HB" },
    { cle: "villeurbanne handball association", nom: "VILLEURBANNE HANDBALL ASSOCIATION" },
  ];

  upcomingTargets.forEach((t, ti) => {
    for (let j = 1; j <= 5; j++) {
      const mid = `champ_${ti}_${j}`;
      const rival = oppRivals[(j + ti) % oppRivals.length];
      const isDom = j % 2 === 1;
      const sd = 27 + ((j * 3 + ti) % 7);
      const se = 25 + ((j * 2 + ti) % 7);
      champ_matchs.push({
        _id: mid,
        saison,
        journee_num: j,
        date_iso: `2025-09-${String(6 + j * 7).padStart(2, "0")}`,
        equipe_dom_cle: isDom ? t.cle : rival.cle,
        equipe_ext_cle: isDom ? rival.cle : t.cle,
        equipe_dom: isDom ? t.nom : rival.nom,
        equipe_ext: isDom ? rival.nom : t.nom,
        score_dom: sd,
        score_ext: se,
      });

      const domCle = isDom ? t.cle : rival.cle;
      const extCle = isDom ? rival.cle : t.cle;
      for (let g = 0; g < sd; g++) {
        champ_actions.push({ match_id: mid, equipe_cle: domCle, type: g % 9 === 0 ? "but_7m" : "but", bloc: BLOCS[g % BLOCS.length] });
      }
      for (let g = 0; g < se; g++) {
        champ_actions.push({ match_id: mid, equipe_cle: extCle, type: g % 8 === 0 ? "but_7m" : "but", bloc: BLOCS[g % BLOCS.length] });
      }

      const roster = [
        { lic: `${ti}_p1`, num: 7, nom: "DUPONT", prenom: "Kévin", b: 7, s7: 2, t: 9, dm: 1, dis: 0 },
        { lic: `${ti}_p2`, num: 11, nom: "LEROY", prenom: "Alexandre", b: 6, s7: 0, t: 10, dm: 2, dis: j === 4 ? 1 : 0 },
        { lic: `${ti}_p3`, num: 14, nom: "GIRARD", prenom: "Nicolas", b: 5, s7: 1, t: 7, dm: 1, dis: 0 },
        { lic: `${ti}_p4`, num: 22, nom: "MERCIER", prenom: "Yohan", b: 4, s7: 0, t: 7, dm: 0, dis: 0 },
        { lic: `${ti}_p5`, num: 5, nom: "BLANC", prenom: "Enzo", b: 3, s7: 0, t: 5, dm: 1, dis: 0 },
        { lic: `${ti}_p6`, num: 9, nom: "FAURE", prenom: "Sébastien", b: 2, s7: 0, t: 4, dm: 0, dis: 0 },
        { lic: `${ti}_p7`, num: 1, nom: "PERRIN", prenom: "Valentin", b: 0, s7: 0, t: 0, dm: 0, dis: 0, arr: 12 },
      ];
      for (const r of roster) {
        if (j === 5 && r.num === 9) continue; // show variety in last 3 matches usage
        champ_joueurs_match.push({
          match_id: mid,
          equipe_cle: t.cle,
          licence: r.lic,
          numero: r.num,
          nom: r.nom,
          prenom: r.prenom,
          buts: r.b,
          sept_m: r.s7,
          tirs: r.t,
          arrets: (r as any).arr ?? 0,
          deux_min: r.dm,
          avertissements: 0,
          disqualifications: r.dis,
        });
      }
    }
  });

  // Add BHB's played matches + rival-vs-rival matches to champ_matchs for a full mock standings table
  for (const m of matchDefs.filter((x) => x.imp)) {
    const isDom = m.lieu === "Domicile";
    champ_matchs.push({
      _id: `champ_bhb_${m.j}`,
      saison,
      journee_num: m.j,
      date_iso: m.date,
      equipe_dom_cle: isDom ? "beaune handball" : m.cle,
      equipe_ext_cle: isDom ? m.cle : "beaune handball",
      equipe_dom: isDom ? "BEAUNE HANDBALL" : m.nomFfhb,
      equipe_ext: isDom ? m.nomFfhb : "BEAUNE HANDBALL",
      score_dom: isDom ? m.sb : m.sa,
      score_ext: isDom ? m.sa : m.sb,
    });
  }
  const extraPairs: [number, number, number, number, number, number][] = [
    [1, 0, 1, 29, 27, 1],
    [2, 2, 3, 30, 30, 2],
    [3, 4, 0, 26, 28, 3],
    [4, 1, 4, 31, 28, 4],
    [5, 3, 2, 27, 29, 5],
  ];
  for (const [idx, a, b, sa, sb, j] of extraPairs) {
    const ea = oppRivals[a];
    const eb = oppRivals[b];
    champ_matchs.push({
      _id: `champ_extra_${idx}`,
      saison,
      journee_num: j,
      date_iso: `2025-09-${String(6 + j * 7).padStart(2, "0")}`,
      equipe_dom_cle: ea.cle,
      equipe_ext_cle: eb.cle,
      equipe_dom: ea.nom,
      equipe_ext: eb.nom,
      score_dom: sa,
      score_ext: sb,
    });
  }

  return {
    matchs,
    synthese_match,
    blocs_temps,
    types_attaque,
    periodes_numeriques,
    series,
    joueurs,
    effectifs,
    bilan_effectif,
    possessions,
    champ_equipes,
    champ_matchs,
    champ_actions,
    champ_joueurs_match,
  };
}

let cachedMockDb: Db | null = null;

export function getMockDb(): Db {
  if (!cachedMockDb) {
    const data = buildSeedData() as Record<string, any[]>;
    const collections = new Map<string, ReturnType<typeof createMockCollection>>();
    cachedMockDb = {
      collection(name: string) {
        let col = collections.get(name);
        if (!col) {
          col = createMockCollection(data[name] ?? []);
          collections.set(name, col);
        }
        return col;
      },
    } as unknown as Db;
  }
  return cachedMockDb;
}
