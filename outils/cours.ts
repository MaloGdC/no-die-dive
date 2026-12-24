import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';

const MODULE = 'virtual:cours';
const TAILLE_MAX = 1_000_000;
const NOM = /^[a-z0-9-]+$/;
const IMAGE = /^[a-z0-9-]+\.(jpg|png|webp)$/;

export interface DossierCours {
  /** « matière/cours ». */
  readonly cle: string;
  readonly texte: string;
  readonly qcm?: string;
  readonly especes?: string;
  /** Chemin complet de chaque image, par nom de fichier. */
  readonly images: Readonly<Record<string, string>>;
}

const sousDossiers = (dossier: string) =>
  readdirSync(dossier, { withFileTypes: true })
    .filter((entree) => entree.isDirectory() && NOM.test(entree.name))
    .map(({ name }) => name)
    .sort();

/**
 * Lit `<matière>/<cours>/`. Les fichiers non prévus ou trop gros sont ignorés. Les erreurs ne citent
 * aucun nom de cours : le journal de la mise en ligne est public.
 */
export function lireDossierCours(racine: string): DossierCours[] {
  if (!existsSync(racine)) throw new Error('Dossier des cours introuvable');
  const cours = sousDossiers(racine).flatMap((matiere) =>
    sousDossiers(join(racine, matiere)).map((nom) => {
      const dossier = join(racine, matiere, nom);
      const fichiers = readdirSync(dossier, { withFileTypes: true })
        .filter((entree) => entree.isFile() && statSync(join(dossier, entree.name)).size <= TAILLE_MAX)
        .map(({ name }) => name)
        .sort();
      const lire = (fichier: string) => readFileSync(join(dossier, fichier), 'utf8');
      return {
        cle: `${matiere}/${nom}`,
        // Sans texte, l'appli signale un cours mal formé.
        texte: fichiers.includes('cours.md') ? lire('cours.md') : '',
        ...(fichiers.includes('qcm.json') ? { qcm: lire('qcm.json') } : {}),
        ...(fichiers.includes('especes.json') ? { especes: lire('especes.json') } : {}),
        images: Object.fromEntries(fichiers.filter((f) => IMAGE.test(f)).map((f) => [f, join(dossier, f)])),
      };
    }),
  );
  if (cours.length === 0) throw new Error('Aucun cours dans le dossier des cours');
  return cours;
}

/** Le code du module. Vite copie les images importées, sans les inclure dans le script. */
export function moduleCours(cours: readonly DossierCours[]): string {
  const imports: string[] = [];
  const sources = cours.map(({ images, ...reste }) => {
    const adresses = Object.entries(images).map(([nom, chemin]) => {
      const variable = `image${imports.length}`;
      imports.push(`import ${variable} from ${JSON.stringify(`${chemin.replaceAll('\\', '/')}?no-inline`)};`);
      return `${JSON.stringify(nom)}: ${variable}`;
    });
    return `{ ...${JSON.stringify(reste)}, images: { ${adresses.join(', ')} } }`;
  });
  return `${imports.join('\n')}\nexport default [${sources.join(',\n')}];\n`;
}

/** Ajoute les cours d'un dossier à l'appli, sous le nom « virtual:cours ». */
export function coursIntegres(dossier: string): Plugin {
  const racine = resolve(dossier);
  return {
    name: 'cours-integres',
    // En développement, Vite ne sert que les dossiers permis.
    config: () => ({ server: { fs: { allow: ['.', racine] } } }),
    resolveId: (id) => (id === MODULE ? `\0${MODULE}` : undefined),
    load: (id) => (id === `\0${MODULE}` ? moduleCours(lireDossierCours(racine)) : undefined),
  };
}
