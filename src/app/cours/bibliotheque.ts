import { type Espece, lireEspeces } from './especes.ts';
import { type Bloc, lireCours } from './markdown.ts';
import { type Question, type Series, lireQcm } from './qcm.ts';
import type { Passage } from './tirage.ts';

/** Un cours tel qu'il est écrit, ajouté à l'appli à la construction. */
export interface SourceCours {
  /** « matière/cours ». */
  readonly cle: string;
  readonly texte: string;
  readonly qcm?: string;
  readonly especes?: string;
  /** Adresse de chaque image, par nom de fichier. */
  readonly images: Readonly<Record<string, string>>;
}

export interface Cours {
  /** « matière/cours ». */
  readonly cle: string;
  readonly matiere: string;
  readonly titre: string;
  readonly blocs: readonly Bloc[];
  /** Vide s'il n'y a pas de QCM. */
  readonly questions: readonly Question[];
  readonly qcmIllisible: boolean;
  /** Pour le jeu « Qui suis-je ? ». Vide si le cours n'en a pas. */
  readonly especes: readonly Espece[];
  readonly especesIllisibles: boolean;
  readonly images: Readonly<Record<string, string>>;
  /** Adresse de chaque page du PDF d'origine, dans l'ordre. Il remplace alors le texte. */
  readonly support: readonly string[];
}

/** Les cours, et les résultats de QCM gardés sur le téléphone. */
export interface Bibliotheque {
  readonly cours: readonly Cours[];
  /** Clés des cours sans texte lisible. */
  readonly illisibles: readonly string[];
  lireSeries(cours: string): Series;
  noter(cours: string, question: string, juste: boolean): void;
  lirePassage(jeu: string): Passage;
  garderPassage(jeu: string, passage: Passage): void;
}

const PAGE_SUPPORT = /^support-\d+\.webp$/;
const PREFIXE_SERIES = 'no-die-dive:qcm:';
const PREFIXE_PASSAGE = 'no-die-dive:passage:';

const ids = (brut: unknown): string[] | undefined =>
  Array.isArray(brut) ? brut.filter((id) => typeof id === 'string') : undefined;

function lireJson(texte: string | null): Record<string, unknown> {
  try {
    return (JSON.parse(texte ?? '{}') ?? {}) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** `ouvrir` peut lever une erreur si le navigateur refuse le stockage. */
export function creerBibliotheque(ouvrir: () => Storage, sources: readonly SourceCours[]): Bibliotheque {
  const cours: Cours[] = [];
  const illisibles: string[] = [];
  for (const { cle, texte, qcm, especes: brut, images } of sources) {
    const lu = lireCours(texte);
    if (!lu) {
      illisibles.push(cle);
      continue;
    }
    const questions = qcm === undefined ? [] : lireQcm(qcm);
    const especes = brut === undefined ? [] : lireEspeces(brut, images);
    cours.push({
      cle,
      matiere: cle.split('/')[0]!,
      ...lu,
      questions: questions ?? [],
      qcmIllisible: questions === undefined,
      especes: especes ?? [],
      especesIllisibles: especes === undefined,
      images,
      support: Object.keys(images)
        .filter((nom) => PAGE_SUPPORT.test(nom))
        .sort()
        .map((nom) => images[nom]!),
    });
  }

  function lireSeries(cle: string): Series {
    try {
      const brut = lireJson(ouvrir().getItem(PREFIXE_SERIES + cle));
      return Object.fromEntries(
        Object.entries(brut).filter((serie): serie is [string, number] => typeof serie[1] === 'number'),
      );
    } catch {
      return {};
    }
  }

  return {
    cours,
    illisibles,
    lireSeries,
    noter(cle, question, juste) {
      const series = lireSeries(cle);
      try {
        ouvrir().setItem(
          PREFIXE_SERIES + cle,
          JSON.stringify({ ...series, [question]: juste ? (series[question] ?? 0) + 1 : 0 }),
        );
      } catch {
        // Le QCM marche quand même : seul l'ordre des prochaines questions en dépend.
      }
    },
    lirePassage(cle) {
      try {
        const { vues, recentes } = lireJson(ouvrir().getItem(PREFIXE_PASSAGE + cle));
        // Avant, seules les réponses étaient gardées : elles disent déjà ce qui est sorti.
        return { vues: ids(vues) ?? Object.keys(lireSeries(cle)), recentes: ids(recentes) ?? [] };
      } catch {
        return { vues: [], recentes: [] };
      }
    },
    garderPassage(cle, passage) {
      try {
        ouvrir().setItem(PREFIXE_PASSAGE + cle, JSON.stringify(passage));
      } catch {
        // Le jeu marche quand même, avec un tirage moins varié.
      }
    },
  };
}

/** Avant, l'appli lisait les cours avec une clé GitHub. Elle ne doit pas rester sur le téléphone. */
export async function oublierCle(ouvrir: () => Storage, ouvrirCaches: () => CacheStorage): Promise<void> {
  try {
    ouvrir().removeItem('no-die-dive:acces-cours');
    await ouvrirCaches().delete('cours-no-die-dive');
  } catch {
    // Sans stockage, il n'y a rien à effacer.
  }
}
