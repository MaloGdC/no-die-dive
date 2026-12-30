/**
 * Choisit ce que montre la version d'essai : la PR de Claude la plus récente dont tous les contrôles
 * sont verts, ou `main` s'il n'y en a pas. Lancé par la mise en ligne, qui construit le commit rendu.
 */
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Les noms des jobs de .github/workflows/ci.yml qui doivent être verts. */
export const CONTROLES = ['Tests et couverture', 'Appli dans WebKit et Chromium', 'Vulnérabilités'];

interface Pr {
  readonly number: number;
  readonly head: { readonly sha: string; readonly ref: string; readonly repo: { readonly full_name: string } | null };
}
interface Controles {
  readonly check_runs: readonly { readonly name: string; readonly conclusion: string | null }[];
}
/** Rend `undefined` si la page n'existe pas. */
export type Lire = (chemin: string) => Promise<unknown>;

export async function choisir(lire: Lire, repo: string, main: string): Promise<{ commit: string; nom: string }> {
  const prs = (await lire('pulls?state=open&per_page=100')) as Pr[];
  const candidates = prs
    // Jamais le code d'un fork, ni une mise à jour automatique de dépendance.
    .filter(({ head }) => head.repo?.full_name === repo && head.ref.startsWith('claude/'))
    .sort((a, b) => b.number - a.number);
  for (const { number, head } of candidates) {
    const { check_runs } = (await lire(`commits/${head.sha}/check-runs?filter=latest&per_page=100`)) as Controles;
    const verte = CONTROLES.every((nom) => {
      const trouves = check_runs.filter(({ name }) => name === nom);
      return trouves.length > 0 && trouves.every(({ conclusion }) => conclusion === 'success');
    });
    // Une branche d'avant la version d'essai ouvrirait les vrais plans.
    if (verte && (await lire(`contents/src/app/essai.ts?ref=${head.sha}`))) {
      return { commit: head.sha, nom: `PR ${number}` };
    }
  }
  return { commit: main, nom: 'rien de nouveau' };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_SHA, GITHUB_TOKEN, GITHUB_OUTPUT } = process.env;
  const { commit, nom } = await choisir(
    async (chemin) => {
      const reponse = await fetch(`${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/${chemin}`, {
        headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: 'application/vnd.github+json' },
      });
      if (reponse.status === 404) return undefined;
      if (!reponse.ok) throw new Error(`GitHub répond ${reponse.status} pour ${chemin}`);
      return reponse.json();
    },
    GITHUB_REPOSITORY!,
    GITHUB_SHA!,
  );
  console.log(`Version d'essai : ${nom} (${commit})`);
  appendFileSync(GITHUB_OUTPUT!, `commit=${commit}\nnom=${nom}\n`);
}
