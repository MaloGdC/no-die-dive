import { type Acces, Echec, type Fichier, lireFichier, listerFichiers } from './github.ts';
import { type Bloc, lireCours } from './markdown.ts';
import { type Question, type Series, lireQcm } from './qcm.ts';

export interface Cours {
  /** « matière/cours ». */
  readonly cle: string;
  readonly matiere: string;
  readonly titre: string;
  readonly blocs: readonly Bloc[];
  /** Vide s'il n'y a pas de QCM. */
  readonly questions: readonly Question[];
  readonly qcmIllisible: boolean;
}

export interface Contenu {
  readonly cours: readonly Cours[];
  /** Clés des cours sans texte lisible. */
  readonly illisibles: readonly string[];
  /** Date ISO de la dernière mise à jour réussie. */
  readonly majLe: string;
}

/** Garde les cours sur le téléphone. Leur contenu ne vient jamais du code de l'appli. */
export interface Bibliotheque {
  /** Rend `undefined` tant qu'aucune clé n'a servi. */
  lireAcces(): Acces | undefined;
  /** Rend `undefined` si aucun cours n'a été téléchargé. */
  charger(): Promise<Contenu | undefined>;
  /** Télécharge ce qui a changé. Lève un `Echec`, et les cours déjà présents restent alors intacts. */
  mettreAJour(acces: Acces): Promise<void>;
  image(cours: string, nom: string): Promise<Blob | undefined>;
  /** Efface la clé, les cours et les résultats. Rend faux en cas d'échec. */
  effacer(): Promise<boolean>;
  lireSeries(cours: string): Series;
  noter(cours: string, question: string, juste: boolean): void;
}

interface Index {
  readonly format: 1;
  readonly majLe: string;
  readonly fichiers: readonly Fichier[];
}

const CLE_ACCES = 'no-die-dive:acces-cours';
const PREFIXE_SERIES = 'no-die-dive:qcm:';
/** Le service worker efface les caches en « no-die-dive- » d'une ancienne version : pas celui-ci. */
export const NOM_CACHE = 'cours-no-die-dive';
const INDEX = './cours-prives/index';
const EN_PARALLELE = 6;
const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

const adresse = (sha: string) => `./cours-prives/${sha}`;

function lireJson(texte: string | null): Record<string, unknown> {
  try {
    return (JSON.parse(texte ?? '{}') ?? {}) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** `ouvrir` et `ouvrirCaches` peuvent lever une erreur si le navigateur refuse le stockage. */
export function creerBibliotheque(ouvrir: () => Storage, ouvrirCaches: () => CacheStorage): Bibliotheque {
  // Change quand tout est effacé : un téléchargement en cours ne doit pas remettre les cours.
  let generation = 0;

  const cache = async () => ouvrirCaches().open(NOM_CACHE);

  async function lireIndex(c: Cache): Promise<Index | undefined> {
    return (await c.match(INDEX))?.json() as Promise<Index> | undefined;
  }

  async function telecharger(acces: Acces) {
    const depart = generation;
    const continuer = () => {
      if (generation !== depart) throw new Echec('annule');
    };
    const fichiers = await listerFichiers(acces);
    if (!fichiers.some(({ nom }) => nom === 'cours.md')) throw new Echec('vide');

    const c = await cache();
    const absents: string[] = [];
    for (const sha of new Set(fichiers.map((f) => f.sha))) {
      if (!(await c.match(adresse(sha)))) absents.push(sha);
    }
    while (absents.length > 0) {
      await Promise.all(
        absents.splice(0, EN_PARALLELE).map(async (sha) => {
          const contenu = await lireFichier(acces, sha);
          continuer();
          await c.put(adresse(sha), new Response(contenu));
        }),
      );
    }

    continuer();
    ouvrir().setItem(CLE_ACCES, JSON.stringify(acces));
    // L'index vient en dernier : il ne cite que des fichiers déjà présents.
    const index: Index = { format: 1, majLe: new Date().toISOString(), fichiers };
    await c.put(INDEX, new Response(JSON.stringify(index)));
    const utiles = new Set([INDEX, ...fichiers.map(({ sha }) => adresse(sha))].map((a) => new URL(a, location.href).href));
    for (const requete of await c.keys()) if (!utiles.has(requete.url)) await c.delete(requete);
  }

  function lireSeries(cours: string): Series {
    try {
      const brut = lireJson(ouvrir().getItem(PREFIXE_SERIES + cours));
      return Object.fromEntries(
        Object.entries(brut).filter((serie): serie is [string, number] => typeof serie[1] === 'number'),
      );
    } catch {
      return {};
    }
  }

  return {
    lireAcces() {
      try {
        const { repo, cle } = lireJson(ouvrir().getItem(CLE_ACCES));
        return typeof repo === 'string' && typeof cle === 'string' ? { repo, cle } : undefined;
      } catch {
        return undefined;
      }
    },
    async charger() {
      try {
        const c = await cache();
        const index = await lireIndex(c);
        if (index?.format !== 1) return undefined;
        const texte = async (cle: string, nom: string) => {
          const fichier = index.fichiers.find((f) => f.cours === cle && f.nom === nom);
          return fichier && (await c.match(adresse(fichier.sha)))?.text();
        };
        const cours: Cours[] = [];
        const illisibles: string[] = [];
        for (const cle of [...new Set(index.fichiers.map((f) => f.cours))].sort()) {
          const lu = lireCours((await texte(cle, 'cours.md')) ?? '');
          if (!lu) {
            illisibles.push(cle);
            continue;
          }
          const qcm = await texte(cle, 'qcm.json');
          const questions = qcm === undefined ? [] : lireQcm(qcm);
          cours.push({
            cle,
            matiere: cle.split('/')[0]!,
            ...lu,
            questions: questions ?? [],
            qcmIllisible: questions === undefined,
          });
        }
        return { cours, illisibles, majLe: index.majLe };
      } catch {
        return undefined;
      }
    },
    async mettreAJour(acces) {
      try {
        await telecharger(acces);
      } catch (erreur) {
        throw erreur instanceof Echec ? erreur : new Echec('stockage');
      }
    },
    async image(cours, nom) {
      try {
        const c = await cache();
        const fichier = (await lireIndex(c))?.fichiers.find((f) => f.cours === cours && f.nom === nom);
        const contenu = await (fichier && (await c.match(adresse(fichier.sha))))?.blob();
        return contenu?.slice(0, contenu.size, TYPES[nom.split('.').at(-1)!]);
      } catch {
        return undefined;
      }
    },
    async effacer() {
      generation++;
      try {
        const stockage = ouvrir();
        stockage.removeItem(CLE_ACCES);
        for (const cle of Object.keys(stockage)) if (cle.startsWith(PREFIXE_SERIES)) stockage.removeItem(cle);
        await ouvrirCaches().delete(NOM_CACHE);
        return true;
      } catch {
        return false;
      }
    },
    lireSeries,
    noter(cours, question, juste) {
      const series = lireSeries(cours);
      try {
        ouvrir().setItem(
          PREFIXE_SERIES + cours,
          JSON.stringify({ ...series, [question]: juste ? (series[question] ?? 0) + 1 : 0 }),
        );
      } catch {
        // Le QCM marche quand même : seul l'ordre des prochaines questions en dépend.
      }
    },
  };
}
