import { lireNombre, nombre } from '../formatage.ts';

/** Une plongée faite, notée à la main. Sans lien avec les plans ni avec le moteur. */
export interface Plongee {
  readonly format: 1;
  readonly id: string;
  /** Date ISO de la dernière modification : à l'import, la version la plus récente gagne. */
  readonly modifieLe: string;
  /** « 2026-07-14 », dans le fuseau du lieu de plongée. */
  readonly date: string;
  /** « 09:30 », ou vide. */
  readonly heure: string;
  readonly lieu: string;
  readonly binome: string;
  readonly paliers: string;
  readonly notes: string;
  readonly profondeurMax: number;
  /** De l'immersion à la sortie. */
  readonly duree: number;
  readonly profondeurMoyenne?: number;
  readonly volumeBloc?: number;
  readonly pressionDebut?: number;
  readonly pressionFin?: number;
}

/** Bornes larges : elles arrêtent une faute de frappe, elles ne jugent pas la plongée. */
export const NOMBRES = {
  profondeurMax: { nom: 'Profondeur max', min: 1, max: 150, unite: 'm', requis: true },
  duree: { nom: 'Durée totale', min: 1, max: 300, unite: 'min', requis: true },
  profondeurMoyenne: { nom: 'Prof. moyenne', min: 1, max: 150, unite: 'm', requis: false },
  volumeBloc: { nom: 'Volume du bloc', min: 1, max: 50, unite: 'L', requis: false },
  pressionDebut: { nom: 'Pression de début', min: 1, max: 350, unite: 'bar', requis: false },
  pressionFin: { nom: 'Pression de fin', min: 0, max: 350, unite: 'bar', requis: false },
} as const;

export type NomNombre = keyof typeof NOMBRES;
export const NOMS_NOMBRES = Object.keys(NOMBRES) as NomNombre[];

export const NOMS_TEXTES = ['date', 'heure', 'lieu', 'binome', 'paliers', 'notes'] as const;
export type NomTexte = (typeof NOMS_TEXTES)[number];

export type NomChampCarnet = NomNombre | NomTexte;
/** Le texte de chaque champ, tel qu'il est tapé. */
export type ChampsCarnet = Readonly<Record<NomChampCarnet, string>>;
export type Erreurs = Partial<Record<NomChampCarnet, string>>;

/** La date du jour sur le téléphone, et non en temps universel. */
export function dateDuJour(maintenant = new Date()): string {
  const deux = (n: number) => String(n).padStart(2, '0');
  return `${maintenant.getFullYear()}-${deux(maintenant.getMonth() + 1)}-${deux(maintenant.getDate())}`;
}

export function plongeeVide(): ChampsCarnet {
  const vides = Object.fromEntries([...NOMS_TEXTES, ...NOMS_NOMBRES].map((nom) => [nom, ''])) as ChampsCarnet;
  return { ...vides, date: dateDuJour() };
}

export function champsDepuisPlongee(plongee: Plongee): ChampsCarnet {
  const nombres = NOMS_NOMBRES.map((nom) => [nom, plongee[nom] === undefined ? '' : nombre(plongee[nom])]);
  const textes = NOMS_TEXTES.map((nom) => [nom, plongee[nom]]);
  return Object.fromEntries([...textes, ...nombres]) as ChampsCarnet;
}

/** Refuse aussi les jours qui n'existent pas, comme le 31 février. */
export function dateValide(date: string): boolean {
  const jour = new Date(`${date}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(jour.getTime()) && jour.toISOString().startsWith(date);
}

export type Verification =
  | { readonly erreurs: Erreurs }
  | { readonly erreurs?: undefined; readonly valeurs: Omit<Plongee, 'format' | 'id' | 'modifieLe'> };

export function verifier(champs: ChampsCarnet): Verification {
  const erreurs: Erreurs = {};
  const nombres: Partial<Record<NomNombre, number>> = {};

  if (!dateValide(champs.date)) erreurs.date = 'Indique la date.';
  else if (champs.date > dateDuJour()) erreurs.date = 'Cette date est dans le futur.';

  for (const nom of NOMS_NOMBRES) {
    const { min, max, unite, requis } = NOMBRES[nom];
    if (champs[nom].trim() === '' && !requis) continue;
    const valeur = lireNombre(champs[nom]);
    if (valeur === undefined || valeur < min || valeur > max) erreurs[nom] = `De ${min} à ${max} ${unite}`;
    else nombres[nom] = valeur;
  }
  const { profondeurMax, profondeurMoyenne, pressionDebut, pressionFin } = nombres;
  if (profondeurMoyenne! > profondeurMax!) erreurs.profondeurMoyenne = 'Plus grande que la profondeur max';
  if (pressionFin! >= pressionDebut!) erreurs.pressionFin = 'Doit être plus basse que la pression de début';

  if (Object.keys(erreurs).length > 0) return { erreurs };
  const textes = Object.fromEntries(NOMS_TEXTES.map((nom) => [nom, champs[nom].trim()]));
  return { valeurs: { ...textes, ...nombres } as Omit<Plongee, 'format' | 'id' | 'modifieLe'> };
}

/** Air consommé (bar·L à la surface) et durée ramenée à la surface (min × bar). */
function gaz({ duree, profondeurMoyenne, volumeBloc, pressionDebut, pressionFin }: Plongee) {
  if (
    profondeurMoyenne === undefined ||
    volumeBloc === undefined ||
    pressionDebut === undefined ||
    pressionFin === undefined
  ) {
    return undefined;
  }
  const air = volumeBloc * (pressionDebut - pressionFin);
  const temps = duree * (1 + profondeurMoyenne / 10);
  return air > 0 && temps > 0 ? { air, temps } : undefined;
}

/**
 * Consommation en surface (L/min), avec la formule des cours : gaz parfait, 1 bar tous les 10 m.
 * Avec plusieurs plongées, les plus longues comptent davantage. Arrondie au dixième supérieur,
 * le côté prudent. Une plongée incomplète est ignorée.
 */
export function consommation(plongees: readonly Plongee[]): { valeur: number; plongees: number } | undefined {
  const completes = plongees.map(gaz).filter((g) => g !== undefined);
  if (completes.length === 0) return undefined;
  const air = completes.reduce((somme, g) => somme + g.air, 0);
  const temps = completes.reduce((somme, g) => somme + g.temps, 0);
  return { valeur: Math.ceil((air / temps) * 10 - 1e-6) / 10, plongees: completes.length };
}

const JOUR = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' });

export function jourLisible({ date, heure }: Plongee): string {
  const jour = JOUR.format(new Date(`${date}T00:00:00Z`));
  return heure ? `${jour}, ${heure.replace(':', ' h ')}` : jour;
}

export function resumePlongee({ profondeurMax, duree }: Plongee): string {
  return `${nombre(profondeurMax)} m, ${nombre(duree)} min`;
}

export function titrePlongee(plongee: Plongee): string {
  return plongee.lieu || resumePlongee(plongee);
}
