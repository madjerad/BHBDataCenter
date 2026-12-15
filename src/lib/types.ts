export type Scope = "all" | "dom" | "ext";
export type Lieu = "Domicile" | "Extérieur";

export interface MatchRow {
  id: string;
  saison: string;
  journee: number;
  adversaire: string;
  nomFfhb?: string | null;
  lieu: Lieu;
  dateIso: string;
  importe: boolean;
  scoreBhb: number | null;
  scoreAdv: number | null;
  resultat: "V" | "N" | "D" | null;
}

export interface KpiRow {
  key: string;
  label: string;
  hint: string;
  format: "num" | "pct";
  all: number | null;
  dom: number | null;
  ext: number | null;
  ref2526: number | null;
}
export interface AttackTypeCounts {
  JEU_RAPIDE: number;
  JEU_PLACE: number;
  SANS_OPPOSITION: number;
  SEPT_METRES: number;
}
export interface BlocPoint {
  bloc: string;
  pourMoy: number; contreMoy: number; ecartMoy: number;
  pourCum: number; contreCum: number; ecartCum: number;
  effTir?: number | null;
  pertesMoy?: number;
  pertesCum?: number;
  effDef?: number | null;
  infCum?: number;
  bhbButs?: number;
  bhbTirs?: number;
  advStops?: number;
  advPoss?: number;
  bhbPossByType?: AttackTypeCounts;
  bhbButsByType?: AttackTypeCounts;
  advPossByType?: AttackTypeCounts;
  advButsByType?: AttackTypeCounts;
}
export interface DmaPoint { minute: number; bhb: number | null; adv: number | null }
export interface ScorePoint { minute: number; bhb: number; adv: number; ecart: number }

export interface HomeData {
  saison: string;
  nbMatchs: Record<Scope, number>;
  bilan: { v: number; n: number; d: number; pour: number; contre: number };
  kpis: KpiRow[];
  blocs: Record<Scope, BlocPoint[]>;
  dma: Record<Scope, DmaPoint[]>;
}

export interface PlayerStat {
  key: string;
  numero: number | null;
  nom: string;
  prenom: string;
  poste: string;
  isGK: boolean;
  matchs: number;
  minutes: number;
  buts: number; tirs: number; buts7: number; tirs7: number;
  pertes: number; exclusions: number;
  arrets: number; tirsSubisFeuille: number;
}
export interface GkTypeStat { arrets: number; buts: number; possAdv: number }
export interface GkStat {
  key: string;
  byType: Record<string, GkTypeStat>; // JEU_RAPIDE... + TOTAL
}
export interface EffectifData {
  saison: string;
  players: PlayerStat[];
  gks: GkStat[];
  nbMatchs: number;
}

export interface PlayerMatchRow {
  matchId: string;
  journee: number;
  adversaire: string;
  nomFfhb?: string | null;
  lieu: Lieu;
  dateIso: string;
  minutes: number | null;
  buts: number | null; tirs: number | null; buts7: number | null; tirs7: number | null;
  pertes: number | null; exclusions: number | null;
  arrets: number | null; tirsSubis: number | null;
  gkByType?: Record<string, GkTypeStat> | null;
}
export interface JoueurDetail {
  saison: string;
  player: PlayerStat;
  gk: GkStat | null;
  matchs: PlayerMatchRow[];
}

export interface IndicatorRow {
  code: string;
  libelle: string;
  mt1: number | string | null;
  mt2: number | string | null;
  total: number | string | null;
  ref: number | string | null;
}
export interface MatchDetail {
  match: MatchRow;
  libelleSource: string | null;
  referenceSaison: string | null;
  scoreMt: { mt1: { bhb: number; adv: number } | null; mt2: { bhb: number; adv: number } | null };
  indicateurs: IndicatorRow[];
  types: {
    code: string; label: string;
    bhbButs: number | null; bhbPoss: number | null; bhbEff: number | null; bhbDechets: number | null; bhbTauxDechets: number | null;
    advButs: number | null; advPoss: number | null; advEff: number | null;
  }[];
  typesTotal: Record<string, number | null> | null;
  blocs: { bloc: string; pour: number | null; contre: number | null; ecart: number | null }[];
  periodes: {
    type: "SUP" | "INF"; numero: number; possDebut: number | null;
    butsBhb: number | null; butsAdv: number | null; diff: number | null; possBhb: number | null; possAdv: number | null;
  }[];
  series: { categorie: "OFFENSIVE" | "DEFENSIVE"; longueur: number; libelle: string; nombre: number | null; partPct: number | null }[];
  brv: {
    recuperations: number | null; brv: number | null; tauxValorisation: number | null;
    butsMarques: number | null; partNum: number | null; partDen: number | null; partPct: number | null;
  } | null;
  effectif: {
    numero: number; joueurKey: string; nom: string; poste: string | null; minutes: number | null;
    buts: number | null; tirs: number | null; eff: number | null; buts7: number | null; tirs7: number | null;
    pertes: number | null; arrets: number | null; tirsSubis: number | null; arretsPct: number | null; exclusions: number | null;
  }[];
  score: ScorePoint[];
  dma: DmaPoint[];
}
