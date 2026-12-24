// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { creerBibliotheque, oublierCle } from '../../../src/app/cours/bibliotheque.ts';
import { COURS_INVENTE, QCM } from '../../coursInventes.ts';

const refus = () => {
  throw new DOMException('Accès refusé', 'SecurityError');
};
const stockage = () => window.localStorage;

beforeEach(() => window.localStorage.clear());

it('lit les cours intégrés à l’appli', () => {
  const { cours, illisibles } = creerBibliotheque(stockage, [COURS_INVENTE]);
  expect(illisibles).toEqual([]);
  expect(cours).toMatchObject([
    {
      cle: 'bio/01-animal-invente',
      matiere: 'bio',
      titre: 'Le zorglub',
      questions: QCM.questions,
      qcmIllisible: false,
      images: COURS_INVENTE.images,
    },
  ]);
});

it('signale un cours sans titre et un QCM mal formé, sans perdre les autres', () => {
  const { cours, illisibles } = creerBibliotheque(stockage, [
    { cle: 'n3/01-qcm-casse', texte: '# Cours', qcm: '{', images: {} },
    { cle: 'n3/02-sans-titre', texte: 'Pas de titre', images: {} },
    { cle: 'n3/03-sans-qcm', texte: '# Sans QCM', images: {} },
  ]);
  expect(illisibles).toEqual(['n3/02-sans-titre']);
  expect(cours.map(({ cle, qcmIllisible }) => [cle, qcmIllisible])).toEqual([
    ['n3/01-qcm-casse', true],
    ['n3/03-sans-qcm', false],
  ]);
});

it('garde les pages du PDF dans l’ordre, à part des autres images', () => {
  const images = { 'support-02.webp': 'b', 'photo.webp': 'x', 'support-01.webp': 'a' };
  const { cours } = creerBibliotheque(stockage, [{ cle: 'n3/01-a', texte: '# A', images }]);
  expect(cours[0]!.support).toEqual(['a', 'b']);
});

it('compte les bonnes réponses d’affilée et repart de zéro après une erreur', () => {
  const b = creerBibliotheque(stockage, []);
  b.noter('a/b', 'q1', true);
  b.noter('a/b', 'q1', true);
  b.noter('a/b', 'q2', true);
  expect(b.lireSeries('a/b')).toEqual({ q1: 2, q2: 1 });
  b.noter('a/b', 'q1', false);
  expect(b.lireSeries('a/b')).toEqual({ q1: 0, q2: 1 });
  expect(b.lireSeries('a/c')).toEqual({});
  window.localStorage.setItem('no-die-dive:qcm:a/b', '{"q1":"deux","q2":3}');
  expect(b.lireSeries('a/b')).toEqual({ q2: 3 });
  for (const abime of ['{', 'null']) {
    window.localStorage.setItem('no-die-dive:qcm:a/b', abime);
    expect(b.lireSeries('a/b'), abime).toEqual({});
  }
});

it('garde ce qui est déjà sorti, ou le déduit des réponses', () => {
  const b = creerBibliotheque(stockage, []);
  expect(b.lirePassage('jeu')).toEqual({ vues: [], recentes: [] });
  b.noter('jeu', 'zig', false);
  expect(b.lirePassage('jeu')).toEqual({ vues: ['zig'], recentes: [] });
  b.garderPassage('jeu', { vues: [], recentes: ['zig'] });
  expect(b.lirePassage('jeu')).toEqual({ vues: [], recentes: ['zig'] });
  window.localStorage.setItem('no-die-dive:passage:jeu', '{"vues":[1,"zag"],"recentes":"zag"}');
  expect(b.lirePassage('jeu')).toEqual({ vues: ['zag'], recentes: [] });
});

it('garde les cours lisibles quand le stockage est refusé', () => {
  const b = creerBibliotheque(refus, [COURS_INVENTE]);
  b.noter('bio/01-animal-invente', 'q1', true);
  expect(b.lireSeries('bio/01-animal-invente')).toEqual({});
  b.garderPassage('jeu', { vues: ['zig'], recentes: [] });
  expect(b.lirePassage('jeu')).toEqual({ vues: [], recentes: [] });
  expect(b.cours).toHaveLength(1);
});

it('oublie la clé GitHub des anciennes versions, et rien d’autre', async () => {
  window.localStorage.setItem('no-die-dive:acces-cours', '{"cle":"github_pat_FAUSSE"}');
  window.localStorage.setItem('no-die-dive:qcm:a/b', '{"q1":1}');
  const supprimer = vi.fn(async () => true);
  await oublierCle(stockage, () => ({ delete: supprimer }) as unknown as CacheStorage);
  expect(Object.keys(window.localStorage)).toEqual(['no-die-dive:qcm:a/b']);
  expect(supprimer).toHaveBeenCalledExactlyOnceWith('cours-no-die-dive');
  await expect(oublierCle(refus, refus)).resolves.toBeUndefined();
});
