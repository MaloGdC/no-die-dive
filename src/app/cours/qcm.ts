export interface Choix {
  readonly texte: string;
  readonly juste: boolean;
}

export interface Question {
  readonly id: string;
  readonly question: string;
  readonly choix: readonly Choix[];
  readonly explication: string;
  readonly image?: string;
  readonly descriptionImage?: string;
}

/** Bonnes réponses d'affilée, par question. 0 : ratée la dernière fois. */
export type Series = Readonly<Record<string, number>>;

export const QUESTIONS_PAR_SERIE = 10;

const rempli = (valeur: unknown): valeur is string => typeof valeur === 'string' && valeur.trim() !== '';

function questionValide(brut: unknown): brut is Question {
  const q = (brut ?? {}) as Record<string, unknown>;
  const choix: unknown[] = Array.isArray(q.choix) ? q.choix : [];
  return (
    [q.id, q.question, q.explication].every(rempli) &&
    choix.length >= 2 &&
    choix.every((c) => {
      const { texte, juste } = (c ?? {}) as Record<string, unknown>;
      return rempli(texte) && typeof juste === 'boolean';
    }) &&
    choix.some((c) => (c as Choix).juste) &&
    choix.some((c) => !(c as Choix).juste) &&
    (q.image === undefined || (rempli(q.image) && rempli(q.descriptionImage)))
  );
}

/**
 * Rend `undefined` dès qu'une question est mal formée. Une correction fausse serait pire qu'un QCM
 * absent, et le contrôle du répo des cours signale déjà la question en cause.
 */
export function lireQcm(texte: string): Question[] | undefined {
  try {
    const { format, questions } = JSON.parse(texte) as { format: unknown; questions: unknown };
    if (format !== 1 || !Array.isArray(questions) || !questions.every(questionValide)) return undefined;
    const ids = new Set(questions.map(({ id }) => id));
    return questions.length > 0 && ids.size === questions.length ? questions : undefined;
  } catch {
    return undefined;
  }
}

/** Mélange sans toucher à l'original (Fisher-Yates). */
export function melanger<T>(elements: readonly T[]): T[] {
  const melange = [...elements];
  for (let i = melange.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [melange[i], melange[j]] = [melange[j]!, melange[i]!];
  }
  return melange;
}

/** D'abord ce qui est raté, puis ce qui est nouveau, puis ce qui est réussi le moins souvent. */
export function tirerSerie<T extends { readonly id: string }>(elements: readonly T[], series: Series): T[] {
  const rang = ({ id }: T) => series[id] ?? 0.5;
  return melanger(elements)
    .sort((a, b) => rang(a) - rang(b))
    .slice(0, QUESTIONS_PAR_SERIE);
}

export function tirer(questions: readonly Question[], series: Series): Question[] {
  return tirerSerie(questions, series).map((question) => ({ ...question, choix: melanger(question.choix) }));
}

/** Tout juste ou faux : il faut cocher toutes les bonnes réponses, et elles seules. */
export function estJuste({ choix }: Question, coches: ReadonlySet<string>): boolean {
  return choix.every(({ texte, juste }) => coches.has(texte) === juste);
}
