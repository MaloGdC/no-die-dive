import {
  DTR_MAX,
  DUREE_RESOLUTION_PROBLEME,
  FRACTION_O2_AIR,
  MENTION_PERMANENTE,
  PPO2_ALERTE,
  PPO2_REFUS,
  PROFONDEUR_ALERTE_ESSOUFFLEMENT,
  PROFONDEUR_ALERTE_NARCOSE,
  PROFONDEUR_MAX,
  SECOURS_CONSOMMATION,
  SECOURS_DUREE,
  SECOURS_PROFONDEUR,
  VERSION,
  VITESSE_DESCENTE,
  VITESSE_ENTRE_PALIERS,
  pressionAmbiante,
} from './constantes.ts';
import { type Palier, type Remontee, type Segment, calculerRemontee, dureeDescente } from './decompression.ts';
import { airRespire, airTotal, contenu, pressionBloc } from './gaz.ts';
import { type MotifRefus, type Saisie, verifierSaisie } from './saisie.ts';

/** Il ne faut afficher aucun plan. */
class PlanImpossible extends Error {
  readonly code: 'duree' | 'dtr';
  constructor(code: 'duree' | 'dtr', message: string) {
    super(message);
    this.code = code;
  }
}

export type ReglagesRemontee = Pick<Saisie, 'gfBas' | 'gfHaut' | 'vitesseRemontee'>;

export interface Etape extends Segment {
  /** Pression attendue dans le bloc à la fin de l'étape, en bars entiers, arrondie vers le bas. */
  readonly pressionFin: number;
}

export interface Alerte {
  readonly code: 'ppo2' | 'limite-personnelle' | 'narcose' | 'essoufflement' | 'secours-gaz';
  readonly message: string;
}

export interface PlanSecours {
  readonly nom: string;
  readonly profondeur: number;
  readonly paliers: readonly Palier[];
  readonly etapes: readonly Etape[];
  /** Minutes entières. */
  readonly dtr: number;
  readonly pressionSurface: number;
  /** Vrai si la réserve est encore intacte à la sortie, avec 50 % de consommation en plus. */
  readonly gazSuffisant: boolean;
  /** Vrai au-delà de 60 m. */
  readonly depassementAccidentel: boolean;
}

/**
 * Tout arrondi va du côté prudent : ce dont tu disposes vers le bas, ce qu'il te faut vers le haut.
 * Les écrans affichent ces valeurs telles quelles. Seules les heures des étapes restent exactes.
 */
export interface Plan {
  readonly statut: 'realisable' | 'non-realisable';
  readonly paliers: readonly Palier[];
  readonly etapes: readonly Etape[];
  /** Minutes entières. */
  readonly dtr: number;
  /** Minutes entières. */
  readonly dureeTotale: number;
  readonly gaz: {
    readonly pressionFinFond: number;
    readonly pressionSurface: number;
    /** De quoi remonter à deux sur un bloc, après 2 min au fond (bar). */
    readonly minimumPartage: number;
    /** Pression à laquelle il faut avoir quitté le fond : la plus exigeante des deux règles (bar). */
    readonly pressionQuitterFond: number;
    /** Bars à ajouter au départ pour que le plan passe. 0 s'il est réalisable. */
    readonly barsManquants: number;
    /** Minutes de palier en plus que permet le gaz, au palier le plus profond, réserve intacte. */
    readonly minutesPalierEnPlus: number;
  };
  readonly alertes: readonly Alerte[];
  readonly secours: readonly PlanSecours[];
  readonly reglages: {
    readonly algorithme: string;
    readonly gfBas: number;
    readonly gfHaut: number;
    readonly vitesseDescente: number;
    readonly vitesseRemontee: number;
    readonly vitesseEntrePaliers: number;
    readonly version: string;
  };
  readonly mention: string;
}

export interface Refus {
  readonly statut: 'refus';
  readonly motifs: readonly MotifRefus[];
}

const VARIANTES = [
  { nom: `${SECOURS_PROFONDEUR} m plus profond`, profondeur: SECOURS_PROFONDEUR, duree: 0 },
  { nom: `${SECOURS_DUREE} min plus long`, profondeur: 0, duree: SECOURS_DUREE },
  {
    nom: `${SECOURS_PROFONDEUR} m plus profond et ${SECOURS_DUREE} min plus long`,
    profondeur: SECOURS_PROFONDEUR,
    duree: SECOURS_DUREE,
  },
] as const;

/** Évite qu'un bruit de calcul (10,000000000000002) ajoute ou retire une unité. */
const BRUIT = 1e-9;
/** Pour ce dont on dispose : pression restante. */
const versLeBas = (valeur: number) => Math.floor(valeur + BRUIT);
/** Pour ce qu'il faut : durées, pression nécessaire. */
const versLeHaut = (valeur: number) => Math.ceil(valeur - BRUIT);

export function ppO2(profondeur: number): number {
  return pressionAmbiante(profondeur) * FRACTION_O2_AIR;
}

/** Ne peut pas se déclencher à l'air dans les bornes actuelles : garde-fou si elles changent. */
export function verifierPpO2(profondeur: number): MotifRefus[] {
  if (ppO2(profondeur) <= PPO2_REFUS) return [];
  return [{ code: 'ppo2', champ: 'profondeur', message: 'ppO2 supérieure à 1,6 bar au fond.' }];
}

/** `depart` : minute où l'on quitte le fond, comptée depuis l'immersion. */
function remonter(saisie: ReglagesRemontee, profondeur: number, depart: number): Remontee {
  return calculerRemontee({
    profondeur,
    tempsFond: depart - dureeDescente(profondeur),
    gradients: { bas: saisie.gfBas / 100, haut: saisie.gfHaut / 100 },
    vitesseRemontee: saisie.vitesseRemontee,
  });
}

/** Heure de sortie, en minutes depuis l'immersion. */
export function sortie(saisie: ReglagesRemontee, profondeur: number, depart: number): number {
  return depart + remonter(saisie, profondeur, depart).dtr;
}

/**
 * Dernière minute entière où quitter le fond pour être sorti de l'eau dans la durée demandée. Un
 * départ plus tardif fait toujours sortir plus tard (voir les tests de cohérence), d'où la recherche
 * par moitiés. Le premier départ possible laisse le temps d'atteindre le fond, même 3 m plus bas,
 * pour les plans de secours.
 */
function departDuFond(saisie: Saisie): number {
  const { profondeur, duree } = saisie;
  let possible = Math.floor(dureeDescente(profondeur + SECOURS_PROFONDEUR)) + 1;
  const minimum = versLeHaut(sortie(saisie, profondeur, possible));
  if (duree < minimum) {
    throw new PlanImpossible(
      'duree',
      `Durée totale trop courte : à cette profondeur, compte au moins ${minimum} min, remontée et paliers compris.`,
    );
  }
  let impossible = Math.floor(duree) + 1;
  while (impossible - possible > 1) {
    const milieu = Math.floor((possible + impossible) / 2);
    if (sortie(saisie, profondeur, milieu) <= duree + BRUIT) possible = milieu;
    else impossible = milieu;
  }
  return possible;
}

function suivreLeBloc(saisie: Saisie, segments: readonly Segment[], consommation: number): Etape[] {
  let quantite = contenu(saisie.pressionDepart, saisie.volumeBloc);
  return segments.map((segment) => {
    quantite -= airRespire(segment, consommation);
    return { ...segment, pressionFin: versLeBas(pressionBloc(quantite, saisie.volumeBloc)) };
  });
}

/** Segments après la fin du temps au fond. */
function partieRemontee({ segments }: Remontee): readonly Segment[] {
  return segments.slice(2);
}

/**
 * Air pour régler un problème pendant 2 min puis remonter à deux sur un bloc. Les paliers sont
 * ceux d'une plongée allongée de ces 2 min.
 */
function airPartage(saisie: Saisie, depart: number): number {
  const { profondeur } = saisie;
  const consommation = saisie.consommation * saisie.facteurPartage;
  const attente = airRespire(
    { type: 'fond', profondeurDebut: profondeur, profondeurFin: profondeur, debut: 0, fin: DUREE_RESOLUTION_PROBLEME },
    consommation,
  );
  const remontee = remonter(saisie, profondeur, depart + DUREE_RESOLUTION_PROBLEME);
  return attente + airTotal(partieRemontee(remontee), consommation);
}

function calculerSecours(saisie: Saisie, depart: number): PlanSecours[] {
  return VARIANTES.map((variante) => {
    const profondeur = saisie.profondeur + variante.profondeur;
    const remontee = remonter(saisie, profondeur, depart + variante.duree);
    // La plongée prévue ne peut pas dépasser ce maximum : sa durée totale s'arrête à 60 min.
    if (remontee.dtr > DTR_MAX) {
      throw new PlanImpossible(
        'dtr',
        `Ta plongée tient dans la durée demandée, mais pas son plan de secours « ${variante.nom} » : ` +
          `sa remontée seule dépasse ${DTR_MAX} min, et l’appli n’est pas testée au-delà. Raccourcis la plongée.`,
      );
    }
    const etapes = suivreLeBloc(saisie, remontee.segments, saisie.consommation * SECOURS_CONSOMMATION);
    const pressionSurface = etapes.at(-1)!.pressionFin;
    return {
      nom: variante.nom,
      profondeur,
      paliers: remontee.paliers,
      etapes,
      dtr: versLeHaut(remontee.dtr),
      pressionSurface,
      gazSuffisant: pressionSurface >= saisie.reserve,
      depassementAccidentel: profondeur > PROFONDEUR_MAX,
    };
  });
}

function listerAlertes(saisie: Saisie, secours: readonly PlanSecours[]): Alerte[] {
  const { profondeur, limitePersonnelle } = saisie;
  const alertes: Alerte[] = [];
  if (ppO2(profondeur) > PPO2_ALERTE) {
    alertes.push({ code: 'ppo2', message: 'ppO2 supérieure à 1,4 bar au fond.' });
  }
  if (profondeur > limitePersonnelle) {
    alertes.push({
      code: 'limite-personnelle',
      message: `Profondeur au-delà de ta limite personnelle de ${limitePersonnelle} m.`,
    });
  }
  if (profondeur > PROFONDEUR_ALERTE_ESSOUFFLEMENT) {
    alertes.push({
      code: 'essoufflement',
      message: 'Air très dense à cette profondeur : risque élevé d’essoufflement, narcose probable.',
    });
  } else if (profondeur > PROFONDEUR_ALERTE_NARCOSE) {
    alertes.push({ code: 'narcose', message: 'Risque de narcose, et air dense à respirer.' });
  }
  for (const { nom, gazSuffisant } of secours) {
    if (!gazSuffisant) {
      alertes.push({
        code: 'secours-gaz',
        message: `Pas assez de gaz pour le plan de secours « ${nom} ».`,
      });
    }
  }
  return alertes;
}

/** Calcule un plan complet, ou refuse en disant pourquoi. Ne rend jamais un plan partiel. */
export function planifier(brute: Readonly<Partial<Record<keyof Saisie, unknown>>>): Plan | Refus {
  const saisie = brute as Saisie;
  const motifs = verifierSaisie(brute);
  if (motifs.length === 0) motifs.push(...verifierPpO2(saisie.profondeur));
  if (motifs.length > 0) return { statut: 'refus', motifs };

  try {
    return construirePlan(saisie);
  } catch (erreur) {
    if (!(erreur instanceof PlanImpossible)) throw erreur;
    return { statut: 'refus', motifs: [{ code: erreur.code, champ: 'duree', message: erreur.message }] };
  }
}

function construirePlan(saisie: Saisie): Plan {
  const { volumeBloc, pressionDepart, reserve, consommation } = saisie;
  const depart = departDuFond(saisie);
  const remontee = remonter(saisie, saisie.profondeur, depart);
  const secours = calculerSecours(saisie, depart);
  const etapes = suivreLeBloc(saisie, remontee.segments, consommation);

  const airReserve = contenu(reserve, volumeBloc);
  const airTotalRespire = airTotal(remontee.segments, consommation);
  const airRemontee = airTotal(partieRemontee(remontee), consommation);
  const minimumPartage = airPartage(saisie, depart);
  const pressionQuitterFond = versLeHaut(
    pressionBloc(Math.max(minimumPartage, airRemontee + airReserve), volumeBloc),
  );
  // À partir de la pression arrondie : le plan ne peut pas être accepté avec des chiffres
  // affichés qui disent le contraire.
  const airNecessaire = airTotalRespire - airRemontee + contenu(pressionQuitterFond, volumeBloc);
  const barsManquants = Math.max(0, versLeHaut(pressionBloc(airNecessaire, volumeBloc) - pressionDepart));
  const pressionPalierProfond = pressionAmbiante(remontee.paliers[0]!.profondeur);
  const airEnPlus = contenu(pressionDepart, volumeBloc) - airTotalRespire - airReserve;

  return {
    statut: barsManquants === 0 ? 'realisable' : 'non-realisable',
    paliers: remontee.paliers,
    etapes,
    dtr: versLeHaut(remontee.dtr),
    dureeTotale: versLeHaut(remontee.segments.at(-1)!.fin),
    gaz: {
      pressionFinFond: etapes[1]!.pressionFin,
      pressionSurface: etapes.at(-1)!.pressionFin,
      minimumPartage: versLeHaut(pressionBloc(minimumPartage, volumeBloc)),
      pressionQuitterFond,
      barsManquants,
      minutesPalierEnPlus: Math.max(0, versLeBas(airEnPlus / (consommation * pressionPalierProfond))),
    },
    alertes: listerAlertes(saisie, secours),
    secours,
    reglages: {
      algorithme: 'Bühlmann ZHL-16C',
      gfBas: saisie.gfBas,
      gfHaut: saisie.gfHaut,
      vitesseDescente: VITESSE_DESCENTE,
      vitesseRemontee: saisie.vitesseRemontee,
      vitesseEntrePaliers: VITESSE_ENTRE_PALIERS,
      version: VERSION,
    },
    mention: MENTION_PERMANENTE,
  };
}
