import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleValide, repoValide } from '../../../src/app/cours/github.ts';
import { lireCours, lireMorceaux } from '../../../src/app/cours/markdown.ts';
import { type Question, QUESTIONS_PAR_SERIE, estJuste, lireQcm, melanger, tirer } from '../../../src/app/cours/qcm.ts';
import { QCM } from '../../coursInventes.ts';

afterEach(() => vi.restoreAllMocks());

const texte = (t: string) => [{ texte: t }];

describe('texte d’un cours', () => {
  it('lit chaque sorte de bloc, dans l’ordre', () => {
    const source = [
      '\uFEFF# Titre du cours',
      'Un paragraphe',
      'sur deux lignes.',
      '',
      '## Partie',
      '### Détail',
      '- un',
      '  suite',
      '* deux',
      '',
      '- trois',
      '1. premier',
      '2. second',
      '![Une photo](photo.jpg)',
      '> Attention',
      '> danger',
      'Texte',
      '> Autre',
      '| A | B |',
      '| --- | :-: |',
      '| 1 | **2** |',
      '| 3 | 4 |',
      'Fin',
    ].join('\r\n');
    expect(lireCours(source)).toEqual({
      titre: 'Titre du cours',
      blocs: [
        { type: 'paragraphe', texte: texte('Un paragraphe sur deux lignes.') },
        { type: 'titre', niveau: 2, texte: texte('Partie') },
        { type: 'titre', niveau: 3, texte: texte('Détail') },
        { type: 'liste', ordonnee: false, points: [texte('un suite'), texte('deux'), texte('trois')] },
        { type: 'liste', ordonnee: true, points: [texte('premier'), texte('second')] },
        { type: 'image', nom: 'photo.jpg', description: 'Une photo' },
        { type: 'citation', texte: texte('Attention danger Texte Autre') },
        {
          type: 'tableau',
          entete: [texte('A'), texte('B')],
          lignes: [
            [texte('1'), [{ texte: '2', style: 'gras' }]],
            [texte('3'), texte('4')],
          ],
        },
        { type: 'paragraphe', texte: texte('Fin') },
      ],
    });
  });

  it('sépare deux listes quand un autre bloc les coupe', () => {
    const { blocs } = lireCours('# T\n- a\n\nTexte\n\n- b\n## P\n- c')!;
    expect(blocs.map((b) => b.type)).toEqual(['liste', 'paragraphe', 'liste', 'titre', 'liste']);
  });

  it('lit un tableau en fin de fichier et une barre seule', () => {
    expect(lireCours('# T\n| A |\n|---|\n| 1 |')!.blocs).toHaveLength(1);
    expect(lireCours('# T\n| pas un tableau')!.blocs).toEqual([{ type: 'paragraphe', texte: texte('| pas un tableau') }]);
  });

  it.each(['', 'Sans titre', '## Sous-titre', '#'])('refuse un cours sans titre : %j', (source) => {
    expect(lireCours(source)).toBeUndefined();
  });

  it('met en gras et en italique, et laisse le reste en texte', () => {
    expect(lireMorceaux('a **b** c *d*')).toEqual([
      { texte: 'a ' },
      { texte: 'b', style: 'gras' },
      { texte: ' c ' },
      { texte: 'd', style: 'italique' },
    ]);
    for (const brut of ['3 * 4 * 5', '<b>x</b>', 'a ** b']) expect(lireMorceaux(brut)).toEqual(texte(brut));
  });
});

describe('QCM', () => {
  const q: Question = QCM.questions[0]!;

  it('lit un QCM bien formé', () => {
    expect(lireQcm(JSON.stringify(QCM))).toEqual(QCM.questions);
    const avecImage = { ...q, image: 'a.jpg', descriptionImage: 'Une photo' };
    expect(lireQcm(JSON.stringify({ format: 1, questions: [avecImage] }))).toEqual([avecImage]);
  });

  it('refuse tout le QCM si une seule question est mal formée', () => {
    const mauvaises: unknown[] = [
      null,
      { ...q, id: '' },
      { ...q, question: 3 },
      { ...q, explication: ' ' },
      { ...q, choix: 'x' },
      { ...q, choix: q.choix.slice(0, 1) },
      { ...q, choix: [...q.choix, null] },
      { ...q, choix: [...q.choix, { texte: 'x', juste: 'oui' }] },
      { ...q, choix: q.choix.map((c) => ({ ...c, juste: true })) },
      { ...q, choix: q.choix.map((c) => ({ ...c, juste: false })) },
      { ...q, image: 'a.jpg' },
      { ...q, image: 3, descriptionImage: 'x' },
      q,
    ];
    for (const mauvaise of mauvaises) {
      expect(lireQcm(JSON.stringify({ format: 1, questions: [q, mauvaise] })), JSON.stringify(mauvaise)).toBeUndefined();
    }
    for (const brut of ['{', 'null', '{"format":2,"questions":[]}', '{"format":1}', '{"format":1,"questions":[]}']) {
      expect(lireQcm(brut), brut).toBeUndefined();
    }
  });

  it('n’est juste que si toutes les bonnes réponses, et elles seules, sont cochées', () => {
    const deux = { ...q, choix: [...q.choix, { texte: 'VII', juste: true }] };
    expect(estJuste(deux, new Set(['Sept', 'VII']))).toBe(true);
    for (const coches of [[], ['Sept'], ['Sept', 'VII', 'Huit'], ['Huit']]) {
      expect(estJuste(deux, new Set(coches)), coches.join()).toBe(false);
    }
  });

  it('pose d’abord les questions ratées, puis les nouvelles, puis les moins souvent réussies', () => {
    const questions = ['reussie3', 'nouvelle', 'ratee', 'reussie1'].map((id) => ({ ...q, id }));
    const series = { reussie3: 3, ratee: 0, reussie1: 1 };
    expect(tirer(questions, series).map(({ id }) => id)).toEqual(['ratee', 'nouvelle', 'reussie1', 'reussie3']);
  });

  it('limite la longueur d’une série', () => {
    const questions = Array.from({ length: 25 }, (_, i) => ({ ...q, id: `q${i}` }));
    expect(tirer(questions, {})).toHaveLength(QUESTIONS_PAR_SERIE);
  });

  it('mélange sans perdre ni changer l’original', () => {
    const original = [1, 2, 3, 4];
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(melanger(original)).toEqual([2, 3, 4, 1]);
    expect(original).toEqual([1, 2, 3, 4]);
  });
});

it('n’accepte qu’une clé à accès limité et un répo bien écrit', () => {
  expect(cleValide('github_pat_11ABC_def')).toBe(true);
  for (const cle of ['', 'ghp_abc', 'github_pat_', 'github_pat_a b', 'github_pat_é', 'github_pat_a\nX: y']) {
    expect(cleValide(cle), cle).toBe(false);
  }
  expect(repoValide('Quelquun/mes-cours.v2')).toBe(true);
  for (const repo of ['', 'cours', 'a/b/c', 'a/b?x=1', '../b/..', 'a/']) expect(repoValide(repo), repo).toBe(false);
});
