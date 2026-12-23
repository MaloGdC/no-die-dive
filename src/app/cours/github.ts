/** Où lire les cours, et la clé qui le permet. La clé ne quitte le téléphone que vers GitHub. */
export interface Acces {
  /** « propriétaire/nom ». */
  readonly repo: string;
  readonly cle: string;
}

export type MotifEchec = 'reseau' | 'cle' | 'repo' | 'limite' | 'github' | 'vide' | 'stockage' | 'annule';

export class Echec extends Error {
  readonly motif: MotifEchec;
  constructor(motif: MotifEchec) {
    super(motif);
    this.motif = motif;
  }
}

export interface Fichier {
  /** « matière/cours ». */
  readonly cours: string;
  readonly nom: string;
  /** Empreinte du contenu : elle change dès que le fichier change. */
  readonly sha: string;
}

const DELAI = 30_000;
const TAILLE_MAX = 1_000_000;
const CHEMIN = /^cours\/([a-z0-9-]+\/[a-z0-9-]+)\/(cours\.md|qcm\.json|[a-z0-9-]+\.(?:jpg|png|webp))$/;

export const repoValide = (repo: string) => /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(repo);
/** Les clés à accès limité seulement : les anciennes, en « ghp_ », ouvrent tous les répos. */
export const cleValide = (cle: string) => /^github_pat_[A-Za-z0-9_]+$/.test(cle);

function motif(reponse: Response): MotifEchec {
  if (reponse.status === 401) return 'cle';
  if (reponse.status === 404) return 'repo';
  if (reponse.status === 409) return 'vide';
  if (reponse.status === 429 || reponse.headers.get('x-ratelimit-remaining') === '0') return 'limite';
  return reponse.status === 403 ? 'repo' : 'github';
}

async function demander({ repo, cle }: Acces, chemin: string, accept: string): Promise<Response> {
  let reponse: Response;
  try {
    reponse = await fetch(`https://api.github.com/repos/${repo}/git/${chemin}`, {
      headers: { Accept: accept, Authorization: `Bearer ${cle}` },
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout(DELAI),
    });
  } catch {
    throw new Echec('reseau');
  }
  if (!reponse.ok) throw new Echec(motif(reponse));
  return reponse;
}

/** Une coupure pendant le téléchargement est aussi un problème de réseau. */
async function corps<T>(lecture: Promise<T>): Promise<T> {
  try {
    return await lecture;
  } catch {
    throw new Echec('reseau');
  }
}

/** La liste des fichiers de cours. Les autres fichiers du répo sont ignorés. */
export async function listerFichiers(acces: Acces): Promise<Fichier[]> {
  const reponse = await demander(acces, 'trees/HEAD?recursive=1', 'application/vnd.github+json');
  const { tree, truncated } = await corps(
    reponse.json() as Promise<{ tree: { path: string; sha: string; size?: number }[]; truncated: boolean }>,
  );
  // Une liste incomplète ferait disparaître des cours sans le dire.
  if (truncated) throw new Echec('github');
  return tree.flatMap(({ path, sha, size = 0 }) => {
    const [, cours, nom] = CHEMIN.exec(path) ?? [];
    return cours && nom && size <= TAILLE_MAX ? [{ cours, nom, sha }] : [];
  });
}

export async function lireFichier(acces: Acces, sha: string): Promise<Blob> {
  const reponse = await demander(acces, `blobs/${sha}`, 'application/vnd.github.raw+json');
  return corps(reponse.blob());
}
