import { BORNES, type Saisie, VALEURS_PAR_DEFAUT } from '../moteur/index.ts';
import { lireNombre, nombre } from './formatage.ts';

export type NomChamp = keyof typeof BORNES;
/** Le texte de chaque champ, tel qu'il est tapé. */
export type Champs = Readonly<Record<NomChamp, string>>;

export interface Reponses {
  readonly plongeeRecente?: boolean;
  readonly enMer?: boolean;
}

export const CHAMPS_PLONGEE = ['profondeur', 'tempsFond', 'volumeBloc', 'pressionDepart'] as const;
/** Retenus d'une plongée à l'autre. */
export const CHAMPS_RETENUS = [
  'limitePersonnelle',
  'consommation',
  'reserve',
  'gfBas',
  'gfHaut',
  'vitesseRemontee',
  'facteurPartage',
] as const;

export type ChampsRetenus = Pick<Champs, (typeof CHAMPS_RETENUS)[number]>;

const PLONGEE_VIDE = { profondeur: '', tempsFond: '', volumeBloc: '', pressionDepart: '' };

export const RETENUS_PAR_DEFAUT: ChampsRetenus = {
  limitePersonnelle: '',
  consommation: nombre(VALEURS_PAR_DEFAUT.consommation),
  reserve: nombre(VALEURS_PAR_DEFAUT.reserve),
  gfBas: nombre(VALEURS_PAR_DEFAUT.gfBas),
  gfHaut: nombre(VALEURS_PAR_DEFAUT.gfHaut),
  vitesseRemontee: nombre(VALEURS_PAR_DEFAUT.vitesseRemontee),
  facteurPartage: nombre(VALEURS_PAR_DEFAUT.facteurPartage),
};

/** Une nouvelle plongée : ses valeurs sont vides, les réglages restent. */
export function nouvellePlongee(retenus: ChampsRetenus): Champs {
  return { ...retenus, ...PLONGEE_VIDE };
}

const NOMS = Object.keys(BORNES) as NomChamp[];

export function champsDepuisSaisie(saisie: Saisie): Champs {
  return Object.fromEntries(NOMS.map((nom) => [nom, nombre(saisie[nom])])) as Champs;
}

/** Un champ illisible devient `undefined`, que le moteur refuse en nommant le champ. */
export function versSaisie(champs: Champs, reponses: Reponses): Partial<Record<keyof Saisie, unknown>> {
  return { ...reponses, ...Object.fromEntries(NOMS.map((nom) => [nom, lireNombre(champs[nom])])) };
}

export function extraireRetenus(champs: Champs): ChampsRetenus {
  return Object.fromEntries(CHAMPS_RETENUS.map((nom) => [nom, champs[nom]])) as ChampsRetenus;
}
