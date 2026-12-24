export interface Fiche {
  readonly reconnaitre: readonly string[];
  readonly particularites: readonly string[];
}

/** Pour une photo sous licence libre : l'auteur et la licence restent affichés sous la photo. */
export interface Credit {
  readonly photo: string;
  readonly auteur: string;
  readonly licence: string;
  /** La page d'origine. Elle nomme l'espèce : le lien n'apparaît qu'après la réponse. */
  readonly source: string;
}

export interface Espece {
  readonly id: string;
  /** Le nom affiché dans la correction. Il est toujours accepté. */
  readonly nom: string;
  /** Les autres noms justes : nom courant plus court, synonyme, nom latin. */
  readonly acceptes: readonly string[];
  /** Les noms trop larges : ni justes ni faux, l'appli demande de préciser. */
  readonly tropVagues: readonly string[];
  readonly photos: readonly string[];
  /** Une phrase pour la reconnaître, affichée après la réponse. */
  readonly explication?: string;
  /** Plus de détails, à ouvrir après une erreur. */
  readonly fiche?: Fiche;
  readonly credits?: readonly Credit[];
}

export type Verdict = 'juste' | 'vague' | 'faux';

const rempli = (valeur: unknown): valeur is string => typeof valeur === 'string' && valeur.trim() !== '';
const textes = (valeur: unknown): valeur is string[] => Array.isArray(valeur) && valeur.every(rempli);

function ficheValide(brut: unknown): boolean {
  const { reconnaitre, particularites } = (brut ?? {}) as Record<string, unknown>;
  return [reconnaitre, particularites].every((liste) => textes(liste) && liste.length > 0);
}

function creditValide(brut: unknown, photos: readonly string[]): boolean {
  const { photo, auteur, licence, source } = (brut ?? {}) as Record<string, unknown>;
  return (
    [auteur, licence, source].every(rempli) && photos.includes(photo as string) && /^https:\/\//.test(source as string)
  );
}

function especeValide(brut: unknown, images: Readonly<Record<string, string>>): brut is Espece {
  const e = (brut ?? {}) as Record<string, unknown>;
  const credits = e.credits ?? [];
  return (
    [e.id, e.nom].every(rempli) &&
    textes(e.acceptes) &&
    textes(e.tropVagues) &&
    textes(e.photos) &&
    e.photos.length > 0 &&
    e.photos.every((nom) => Object.hasOwn(images, nom)) &&
    (e.explication === undefined || rempli(e.explication)) &&
    (e.fiche === undefined || ficheValide(e.fiche)) &&
    Array.isArray(credits) &&
    credits.every((credit) => creditValide(credit, e.photos as string[]))
  );
}

/** Rend `undefined` dès qu'une espèce est mal formée ou qu'une photo manque, comme pour un QCM. */
export function lireEspeces(texte: string, images: Readonly<Record<string, string>>): Espece[] | undefined {
  try {
    const { format, especes } = JSON.parse(texte) as { format: unknown; especes: unknown };
    if (format !== 1 || !Array.isArray(especes) || !especes.every((e) => especeValide(e, images))) return undefined;
    const ids = new Set(especes.map(({ id }) => id));
    return especes.length > 0 && ids.size === especes.length ? especes : undefined;
  } catch {
    return undefined;
  }
}

/** Sans accents, majuscules, article, espaces, « poisson » au début ni pluriel à la fin. */
export function simplifier(nom: string): string {
  return nom
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^(un|une|des|le|la|les|l) (?=.)/, '')
    .replaceAll(' ', '')
    .replace(/^poiss?ons?(?=.)/, '')
    .replace(/(?<=.)[sx]$/, '');
}

/** Nombre de lettres à ajouter, retirer ou changer pour passer de l'un à l'autre (Levenshtein). */
function ecart(a: string, b: string): number {
  let ligne = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const suivante = [i];
    for (let j = 1; j <= b.length; j++) {
      suivante.push(Math.min(ligne[j]! + 1, suivante[j - 1]! + 1, ligne[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    ligne = suivante;
  }
  return ligne[b.length]!;
}

/** Aucune faute dans un nom de 4 lettres ou moins : ils se ressemblent trop entre eux. */
const fautesPermises = (nom: string) => (nom.length <= 4 ? 0 : nom.length <= 8 ? 1 : 2);

/** Écart au plus proche de ces noms, infini s'ils sont tous trop loin. */
function plusProche(reponse: string, noms: readonly string[]): number {
  return Math.min(
    ...noms.map(simplifier).map((nom) => {
      const distance = ecart(reponse, nom);
      return distance <= fautesPermises(nom) ? distance : Infinity;
    }),
  );
}

const nomsJustes = ({ nom, acceptes }: Espece) => [nom, ...acceptes];

/** Accepte de petites fautes de frappe, sauf si la réponse ressemble plus à une autre espèce du jeu. */
export function juger(saisie: string, espece: Espece, toutes: readonly Espece[]): Verdict {
  const reponse = simplifier(saisie);
  const juste = plusProche(reponse, nomsJustes(espece));
  const vague = plusProche(reponse, espece.tropVagues);
  const autre = plusProche(reponse, toutes.filter((e) => e !== espece).flatMap(nomsJustes));
  if (juste < Infinity && juste <= autre && juste <= vague) return 'juste';
  return vague < Infinity && vague <= autre ? 'vague' : 'faux';
}
