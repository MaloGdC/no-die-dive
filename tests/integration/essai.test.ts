import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CONTROLES, type Lire, choisir } from '../../outils/essai.ts';

const REPO = 'moi/appli';
const pr = (number: number, plus: { ref?: string; repo?: string | null } = {}) => ({
  number,
  head: {
    sha: `sha${number}`,
    ref: plus.ref ?? `claude/${number}`,
    repo: plus.repo === null ? null : { full_name: plus.repo ?? REPO },
  },
});
const verts = CONTROLES.map((name) => ({ name, conclusion: 'success' as string | null }));

/** Un GitHub réduit à ses PR, leurs contrôles et la présence de src/app/essai.ts. */
function github(prs: unknown[], controles: Record<string, typeof verts> = {}, sansEssai: string[] = []): Lire {
  return async (chemin) => {
    if (chemin.startsWith('pulls')) return prs;
    const sha = /sha\d+/.exec(chemin)![0];
    if (chemin.startsWith('commits')) return { check_runs: controles[sha] ?? verts };
    return sansEssai.includes(sha) ? undefined : {};
  };
}
const choix = (lire: Lire) => choisir(lire, REPO, 'main');

it('prend la PR verte la plus récente', async () => {
  expect(await choix(github([pr(3), pr(12), pr(7)]))).toEqual({ commit: 'sha12', nom: 'PR 12' });
});

it.each([
  ['un contrôle en échec', [{ ...verts[0]!, conclusion: 'failure' }, ...verts.slice(1)]],
  ['un contrôle en cours', [{ ...verts[0]!, conclusion: null }, ...verts.slice(1)]],
  ['un contrôle absent', verts.slice(1)],
  ['un même contrôle vert puis rouge', [...verts, { ...verts[0]!, conclusion: 'failure' }]],
])('écarte une PR avec %s', async (_, controles) => {
  expect(await choix(github([pr(12), pr(7)], { sha12: controles }))).toEqual({ commit: 'sha7', nom: 'PR 7' });
});

it('écarte les forks, les autres branches et les branches sans données à part', async () => {
  const prs = [pr(9, { repo: 'autre/appli' }), pr(8, { repo: null }), pr(7, { ref: 'dependabot/x' }), pr(6)];
  expect(await choix(github(prs, {}, ['sha6']))).toEqual({ commit: 'main', nom: 'rien de nouveau' });
});

it('attend les contrôles qui existent vraiment dans la CI', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  for (const nom of CONTROLES) expect(ci).toContain(`\n    name: ${nom}\n`);
});
