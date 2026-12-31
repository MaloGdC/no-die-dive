import {
  DUREE_PALIER_SECURITE,
  ESPACEMENT_PALIERS,
  PRESSION_SURFACE,
  PROFONDEUR_PALIER_SECURITE,
  VITESSE_DESCENTE,
  VITESSE_ENTRE_PALIERS,
  pressionAmbiante,
} from './constantes.ts';
import { COMPARTIMENTS, type Compartiment, type Tensions, exposer, tissusEnSurface } from './tissus.ts';

/** Gradient factors en fraction : 0,8 pour 80 %. */
export interface Gradients {
  readonly bas: number;
  readonly haut: number;
}

export interface Profil {
  /** Mètres. */
  readonly profondeur: number;
  /** Minutes, à partir de l'arrivée au fond : la descente s'y ajoute. */
  readonly tempsFond: number;
  readonly gradients: Gradients;
  /** Mètres par minute, jusqu'au premier palier. */
  readonly vitesseRemontee: number;
}

export interface Palier {
  readonly type: 'obligatoire' | 'securite';
  readonly profondeur: number;
  /** Minutes, complément compris. */
  readonly duree: number;
  /** Minutes ajoutées à ce que demande Bühlmann, pour atteindre 3 min de palier au total. */
  readonly complement: number;
}

export interface Segment {
  readonly type: 'descente' | 'fond' | 'remontee' | 'palier';
  readonly profondeurDebut: number;
  readonly profondeurFin: number;
  /** Minutes depuis le début de la plongée. */
  readonly debut: number;
  readonly fin: number;
}

export interface Remontee {
  readonly paliers: readonly Palier[];
  readonly segments: readonly Segment[];
  /** Durée totale de remontée (min). */
  readonly dtr: number;
}

export interface OptionsCalcul {
  /** Les durées de palier sont des multiples de ce pas (min). 1 dans l'appli ; plus fin en test. */
  readonly pasPalier?: number;
  /** Tensions au début de la plongée. Par défaut, aucune plongée récente. */
  readonly tissus?: Tensions;
}

/** Pas du contrôle de désaturation pendant un déplacement (min). */
const PAS_CONTROLE = 2 / 60;
/** Tolérance d'arrondi numérique (bar), sans effet mesurable sur un plan. */
const EPSILON = 1e-9;
/** Le GF bas s'applique au moins à partir de 1 bar au-dessus de la surface (environ 10 m). */
const ANCRE_MIN = PRESSION_SURFACE + 1;

interface Etat {
  readonly tensions: Tensions;
  /** Pression à partir de laquelle s'applique le GF bas (bar). Fixée au moment de quitter le fond. */
  readonly ancre: number;
}

/** Tension tolérée par un compartiment à une pression ambiante donnée (bar). */
export function tensionMax({ a, b }: Compartiment, pression: number, gf: number): number {
  return pression + gf * (a + pression / b - pression);
}

/** Pression ambiante minimale tolérée avec un gradient factor donné (bar). */
export function plafond(tensions: Tensions, gf: number): number {
  return Math.max(
    ...COMPARTIMENTS.map(({ a, b }, i) => (tensions[i]! - gf * a) / (1 - gf + gf / b)),
  );
}

/**
 * Vrai si chaque compartiment reste sous sa tension maximale à cette profondeur.
 *
 * Entre la pression où s'applique le GF bas et la surface, où s'applique le GF haut, c'est la
 * tension maximale qui varie en ligne droite, comme dans Subsurface. La formule de Baker fait
 * varier le GF lui-même : elle autorise des tensions un peu plus hautes entre les deux, donc des
 * paliers profonds plus courts. Les deux se confondent quand GF bas = GF haut.
 */
function toleree({ tensions, ancre }: Etat, profondeur: number, { bas, haut }: Gradients): boolean {
  const p = pressionAmbiante(profondeur);
  if (p >= ancre) return plafond(tensions, bas) <= p + EPSILON;
  const position = (p - PRESSION_SURFACE) / (ancre - PRESSION_SURFACE);
  return COMPARTIMENTS.every((compartiment, i) => {
    const enSurface = tensionMax(compartiment, PRESSION_SURFACE, haut);
    const aLancre = tensionMax(compartiment, ancre, bas);
    return tensions[i]! <= enSurface + (aLancre - enSurface) * position + EPSILON;
  });
}

function avancer(etat: Etat, debut: number, fin: number, duree: number): Etat {
  return { ...etat, tensions: exposer(etat.tensions, debut, fin, duree) };
}

/**
 * Tente un déplacement vers le haut. Rend null si une tension maximale est dépassée en route.
 *
 * Si le plafond s'approfondit pendant l'essai, le GF bas suit, mais seulement le temps de cet
 * essai : c'est la convention de Subsurface, nécessaire pour retrouver ses paliers profonds.
 */
function monter(
  etat: Etat,
  debut: number,
  fin: number,
  vitesse: number,
  gradients: Gradients,
): Etat | null {
  const duree = (debut - fin) / vitesse;
  // Raccourci : si l'arrivée dépasse déjà la limite du GF haut, la plus permissive, inutile de
  // contrôler le trajet pas à pas.
  const arrivee = exposer(etat.tensions, debut, fin, duree);
  const p = pressionAmbiante(fin);
  if (COMPARTIMENTS.some((c, i) => arrivee[i]! > tensionMax(c, p, gradients.haut) + EPSILON)) return null;

  const pas = Math.max(1, Math.ceil(duree / PAS_CONTROLE - EPSILON));
  let courant = etat;
  for (let i = 0; i < pas; i++) {
    const de = debut + ((fin - debut) * i) / pas;
    const a = debut + ((fin - debut) * (i + 1)) / pas;
    const avant = courant.tensions;
    courant = avancer(courant, de, a, duree / pas);
    courant = { ...courant, ancre: Math.max(courant.ancre, plafond(courant.tensions, gradients.bas)) };
    // Du côté prudent : l'azote éliminé pendant le pas lui-même ne compte pas encore.
    const tensions = courant.tensions.map((tension, c) => Math.max(tension, avant[c]!));
    if (!toleree({ ...courant, tensions }, a, gradients)) return null;
  }
  return { ...courant, ancre: etat.ancre };
}

/** Fixe la pression du GF bas : le plafond en quittant le fond, ou environ 10 m s'il est moins profond. */
function quitterLeFond(tensions: Tensions, { bas }: Gradients): Etat {
  return { tensions, ancre: Math.max(ANCRE_MIN, plafond(tensions, bas)) };
}

function etatEnFinDeFond({ profondeur, tempsFond, gradients }: Profil, tissus: Tensions): Etat {
  if (!(tempsFond > 0)) throw new RangeError('Temps au fond nul ou invalide');
  const enBas = exposer(tissus, 0, profondeur, dureeDescente(profondeur));
  return quitterLeFond(exposer(enBas, profondeur, profondeur, tempsFond), gradients);
}

/** Minutes. */
export function dureeDescente(profondeur: number): number {
  return profondeur / VITESSE_DESCENTE;
}

/** Note les segments de la plongée au fil de la remontée. */
class Journal {
  readonly segments: Segment[] = [];
  #temps = 0;

  ajouter(type: Segment['type'], profondeurDebut: number, profondeurFin: number, duree: number) {
    const debut = this.#temps;
    this.#temps += duree;
    this.segments.push({ type, profondeurDebut, profondeurFin, debut, fin: this.#temps });
  }

  get temps() {
    return this.#temps;
  }
}

function commencer({ profondeur, tempsFond }: Profil): Journal {
  const journal = new Journal();
  journal.ajouter('descente', 0, profondeur, dureeDescente(profondeur));
  journal.ajouter('fond', profondeur, profondeur, tempsFond);
  return journal;
}

/** Paliers exigés par Bühlmann, sans palier de sécurité ni complément : [profondeur, durée]. */
export function paliersObligatoires(
  profil: Profil,
  { pasPalier = 1, tissus = tissusEnSurface() }: OptionsCalcul = {},
): [profondeur: number, duree: number][] {
  const { gradients } = profil;
  const paliers: [number, number][] = [];
  let etat = etatEnFinDeFond(profil, tissus);
  let profondeur = profil.profondeur;

  while (profondeur > 0) {
    const cible = (Math.ceil(profondeur / ESPACEMENT_PALIERS) - 1) * ESPACEMENT_PALIERS;
    const lente = paliers.length > 0 || profondeur <= ESPACEMENT_PALIERS;
    let arrivee = monter(
      etat,
      profondeur,
      cible,
      lente ? VITESSE_ENTRE_PALIERS : profil.vitesseRemontee,
      gradients,
    );
    if (arrivee === null) {
      // Hors du domaine du modèle : attendre au fond ne ferait que charger davantage les tissus.
      if (profondeur === profil.profondeur) throw new Error('Remontée impossible depuis le fond');
      let duree = 0;
      do {
        duree += pasPalier;
        etat = avancer(etat, profondeur, profondeur, pasPalier);
        arrivee = monter(etat, profondeur, cible, VITESSE_ENTRE_PALIERS, gradients);
      } while (arrivee === null);
      paliers.push([profondeur, duree]);
    }
    etat = arrivee;
    profondeur = cible;
  }
  return paliers;
}

/**
 * Remontée complète. Sans palier obligatoire, ajoute 3 min à 5 m. Si Bühlmann demande moins de
 * 3 min de palier, complète le dernier : une plongée plus engagée n'a ainsi jamais moins de
 * palier qu'une plongée sans palier obligatoire.
 */
export function calculerRemontee(profil: Profil, options: OptionsCalcul = {}): Remontee {
  const obligatoires = paliersObligatoires(profil, options);
  const total = obligatoires.reduce((somme, [, duree]) => somme + duree, 0);
  const complement = Math.max(0, DUREE_PALIER_SECURITE - total);
  const paliers: Palier[] =
    obligatoires.length === 0
      ? [
          {
            type: 'securite',
            profondeur: PROFONDEUR_PALIER_SECURITE,
            duree: DUREE_PALIER_SECURITE,
            complement: DUREE_PALIER_SECURITE,
          },
        ]
      : obligatoires.map(([profondeur, duree], i) => {
          const ajout = i === obligatoires.length - 1 ? complement : 0;
          return { type: 'obligatoire', profondeur, duree: duree + ajout, complement: ajout };
        });

  const journal = commencer(profil);
  const finDuFond = journal.temps;
  let profondeur = profil.profondeur;
  let vitesse = profil.vitesseRemontee;
  for (const palier of paliers) {
    journal.ajouter('remontee', profondeur, palier.profondeur, (profondeur - palier.profondeur) / vitesse);
    journal.ajouter('palier', palier.profondeur, palier.profondeur, palier.duree);
    profondeur = palier.profondeur;
    vitesse = VITESSE_ENTRE_PALIERS;
  }
  journal.ajouter('remontee', profondeur, 0, profondeur / vitesse);

  const dtr = journal.temps - finDuFond;
  // Contrôle indépendant de la recherche des paliers. Aucune entrée connue ne le fait échouer.
  /* v8 ignore next -- @preserve */
  if (!respecteLesLimites(journal.segments, profil.gradients, options.tissus)) {
    throw new Error('Remontée incohérente avec le modèle');
  }
  return { paliers, segments: journal.segments, dtr };
}

/** Rejoue la remontée d'une plongée et vérifie qu'aucune tension maximale n'est dépassée. */
export function respecteLesLimites(
  segments: readonly Segment[],
  gradients: Gradients,
  tissus: Tensions = tissusEnSurface(),
): boolean {
  let etat: Etat = { tensions: tissus, ancre: ANCRE_MIN };
  for (const { type, profondeurDebut, profondeurFin, debut, fin } of segments) {
    const duree = fin - debut;
    if (type !== 'remontee') {
      etat = avancer(etat, profondeurDebut, profondeurFin, duree);
      if (type === 'fond') etat = quitterLeFond(etat.tensions, gradients);
      continue;
    }
    const vitesse = (profondeurDebut - profondeurFin) / duree;
    const arrivee = monter(etat, profondeurDebut, profondeurFin, vitesse, gradients);
    if (arrivee === null) return false;
    etat = arrivee;
  }
  return true;
}

/** Tensions en arrivant en surface. */
export function tissusApres(segments: readonly Segment[], tissus: Tensions = tissusEnSurface()): Tensions {
  return segments.reduce(
    (tensions, { profondeurDebut, profondeurFin, debut, fin }) =>
      exposer(tensions, profondeurDebut, profondeurFin, fin - debut),
    tissus,
  );
}

/**
 * Dernière minute, comptée depuis l'immersion, où l'on peut quitter le fond sans palier obligatoire.
 * Plafonnée à `max`. 0 si la plus courte plongée qui atteint le fond impose déjà un palier.
 */
export function limiteSansPalier(profil: Omit<Profil, 'tempsFond'>, max = 400): number {
  let limite = 0;
  const descente = dureeDescente(profil.profondeur);
  for (let depart = Math.floor(descente) + 1; depart <= max; depart++) {
    if (paliersObligatoires({ ...profil, tempsFond: depart - descente }).length > 0) break;
    limite = depart;
  }
  return limite;
}
