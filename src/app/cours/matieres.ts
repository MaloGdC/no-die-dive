import type { Cours } from './bibliotheque.ts';

/** Les deux matières prévues, toujours affichées, dans cet ordre. */
const MATIERES: Record<string, string> = { bio: 'Biologie', n3: 'Plongée' };

export interface Matiere {
  readonly nom: string;
  readonly cours: readonly Cours[];
}

/** Range les cours par matière. Une matière imprévue vient après, sous le nom de son dossier. */
export function parMatiere(cours: readonly Cours[]): Matiere[] {
  return [...new Set([...Object.keys(MATIERES), ...cours.map(({ matiere }) => matiere)])].map((m) => ({
    nom: MATIERES[m] ?? m.charAt(0).toUpperCase() + m.slice(1).replaceAll('-', ' '),
    cours: cours.filter(({ matiere }) => matiere === m),
  }));
}
