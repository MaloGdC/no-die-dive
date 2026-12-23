// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creerBibliotheque } from '../../../src/app/cours/bibliotheque.ts';
import { ACCES, COURS_INVENTE, QCM } from '../../coursInventes.ts';
import { fauxCaches, fauxGithub } from '../fauxGithub.ts';

const CLE_COURS = 'bio/01-animal-invente';
const DOSSIER = `cours/${CLE_COURS}`;
const refus = () => {
  throw new DOMException('Accès refusé', 'SecurityError');
};
let caches: () => CacheStorage;
const creer = () => creerBibliotheque(() => window.localStorage, caches);

beforeEach(() => {
  window.localStorage.clear();
  caches = fauxCaches();
});
afterEach(() => vi.unstubAllGlobals());

describe('téléchargement', () => {
  it('garde les cours, la clé et les images pour l’usage sans réseau', async () => {
    fauxGithub(COURS_INVENTE);
    expect(await creer().charger()).toBeUndefined();
    await creer().mettreAJour(ACCES);
    vi.stubGlobal('fetch', refus);

    const relue = creer();
    expect(relue.lireAcces()).toEqual(ACCES);
    const { cours, illisibles, majLe } = (await relue.charger())!;
    expect(illisibles).toEqual([]);
    expect(Date.parse(majLe)).not.toBeNaN();
    expect(cours).toMatchObject([
      { cle: CLE_COURS, matiere: 'bio', titre: 'Le zorglub', questions: QCM.questions, qcmIllisible: false },
    ]);
    const image = (await relue.image(CLE_COURS, 'zorglub.jpg'))!;
    expect(image.type).toBe('image/jpeg');
    expect(await image.text()).toBe('octets');
    expect(await relue.image(CLE_COURS, 'absente.png')).toBeUndefined();
  });

  it('ne demande que les fichiers de cours, puis seulement ce qui a changé', async () => {
    const fichiers: Record<string, string> = {
      ...COURS_INVENTE,
      'cours/bio/01-animal-invente/notes.pdf': 'pdf',
      'cours/bio/01-animal-invente/enorme.png': 'x'.repeat(1_000_001),
    };
    const { appels } = fauxGithub(fichiers);
    await creer().mettreAJour(ACCES);
    expect(appels).toHaveLength(1 + 3);

    appels.length = 0;
    fichiers[`${DOSSIER}/cours.md`] = '# Le zorglub corrigé';
    await creer().mettreAJour(ACCES);
    expect(appels).toHaveLength(1 + 1);
    expect((await creer().charger())!.cours[0]!.titre).toBe('Le zorglub corrigé');

    // Un cours retiré du répo disparaît aussi du téléphone.
    delete fichiers[`${DOSSIER}/zorglub.jpg`];
    await creer().mettreAJour(ACCES);
    expect(await creer().image(CLE_COURS, 'zorglub.jpg')).toBeUndefined();
    const cache = await caches().open('cours-no-die-dive');
    expect(await cache.keys()).toHaveLength(3);
  });

  it('signale un cours sans titre et un QCM mal formé, sans perdre les autres', async () => {
    fauxGithub({
      ...COURS_INVENTE,
      'cours/n3/02-sans-titre/cours.md': 'Pas de titre',
      'cours/n3/03-sans-texte/qcm.json': JSON.stringify(QCM),
      'cours/n3/01-qcm-casse/cours.md': '# Cours',
      'cours/n3/01-qcm-casse/qcm.json': '{',
      'cours/n3/04-sans-qcm/cours.md': '# Sans QCM',
    });
    await creer().mettreAJour(ACCES);
    const { cours, illisibles } = (await creer().charger())!;
    expect(illisibles).toEqual(['n3/02-sans-titre', 'n3/03-sans-texte']);
    expect(cours.map(({ cle, qcmIllisible }) => [cle, qcmIllisible])).toEqual([
      [CLE_COURS, false],
      ['n3/01-qcm-casse', true],
      ['n3/04-sans-qcm', false],
    ]);
  });
});

describe('échecs', () => {
  const reponse = (status: number, headers = {}) => async () => new Response('', { status, headers });
  const liste = (contenu: unknown) => async () => Response.json(contenu);

  it.each([
    ['reseau', refus],
    ['reseau', async () => new Response('coupé en route')],
    ['cle', reponse(401)],
    ['repo', reponse(404)],
    ['repo', reponse(403)],
    ['limite', reponse(403, { 'x-ratelimit-remaining': '0' })],
    ['limite', reponse(429)],
    ['vide', reponse(409)],
    ['github', reponse(500)],
    ['github', liste({ tree: [], truncated: true })],
    ['vide', liste({ tree: [{ path: 'README.md', sha: 'a' }], truncated: false })],
  ])('annonce « %s » et garde les cours déjà là', async (motif, fetch) => {
    fauxGithub(COURS_INVENTE);
    await creer().mettreAJour(ACCES);
    const avant = await creer().charger();
    vi.stubGlobal('fetch', fetch);
    await expect(creer().mettreAJour({ ...ACCES, repo: 'Autre/repo' })).rejects.toMatchObject({ motif });
    expect(await creer().charger()).toEqual(avant);
    expect(creer().lireAcces()).toEqual(ACCES);
  });

  it('annonce un stockage refusé, sans jamais planter', async () => {
    fauxGithub(COURS_INVENTE);
    const refusee = creerBibliotheque(refus, refus);
    await expect(refusee.mettreAJour(ACCES)).rejects.toMatchObject({ motif: 'stockage' });
    expect(refusee.lireAcces()).toBeUndefined();
    expect(await refusee.charger()).toBeUndefined();
    expect(await refusee.image(CLE_COURS, 'zorglub.jpg')).toBeUndefined();
    expect(await refusee.effacer()).toBe(false);
    refusee.noter(CLE_COURS, 'q1', true);
    expect(refusee.lireSeries(CLE_COURS)).toEqual({});
  });

  it('ignore une clé enregistrée abîmée', () => {
    for (const abimee of ['{', 'null', '{"repo":"a/b"}', '{"cle":"x"}']) {
      window.localStorage.setItem('no-die-dive:acces-cours', abimee);
      expect(creer().lireAcces(), abimee).toBeUndefined();
    }
  });
});

describe('effacement', () => {
  it('retire la clé, les cours et les résultats, et rien d’autre', async () => {
    fauxGithub(COURS_INVENTE);
    const bibliotheque = creer();
    await bibliotheque.mettreAJour(ACCES);
    bibliotheque.noter(CLE_COURS, 'q1', false);
    window.localStorage.setItem('no-die-dive:plan:abc', 'plan');
    expect(await bibliotheque.effacer()).toBe(true);
    expect(Object.keys(window.localStorage)).toEqual(['no-die-dive:plan:abc']);
    expect(await creer().charger()).toBeUndefined();
  });

  it('un téléchargement en cours ne remet ni la clé ni les cours', async () => {
    const { fetch } = fauxGithub(COURS_INVENTE);
    const bibliotheque = creer();
    const normal = fetch.getMockImplementation()!;
    fetch.mockImplementation(async (adresse, options) => {
      if (adresse.includes('blobs')) await bibliotheque.effacer();
      return normal(adresse, options);
    });
    await expect(bibliotheque.mettreAJour(ACCES)).rejects.toMatchObject({ motif: 'annule' });
    expect(bibliotheque.lireAcces()).toBeUndefined();
    expect(await bibliotheque.charger()).toBeUndefined();
  });
});

it('compte les bonnes réponses d’affilée et repart de zéro après une erreur', () => {
  const b = creer();
  b.noter('a/b', 'q1', true);
  b.noter('a/b', 'q1', true);
  b.noter('a/b', 'q2', true);
  expect(b.lireSeries('a/b')).toEqual({ q1: 2, q2: 1 });
  b.noter('a/b', 'q1', false);
  expect(b.lireSeries('a/b')).toEqual({ q1: 0, q2: 1 });
  expect(b.lireSeries('a/c')).toEqual({});
  window.localStorage.setItem('no-die-dive:qcm:a/b', '{"q1":"deux","q2":3}');
  expect(b.lireSeries('a/b')).toEqual({ q2: 3 });
});
