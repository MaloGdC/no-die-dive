import { afterEach, describe, expect, it, vi } from 'vitest';
import * as gaz from '../../../src/app/exercices/gaz.ts';
import { type Exercice, type ExerciceNombre, arrondi, corriger } from '../../../src/app/exercices/exercice.ts';
import * as plan from '../../../src/app/exercices/plan.ts';
import * as moteur from '../../../src/moteur/index.ts';

vi.mock('../../../src/moteur/index.ts', { spy: true });
afterEach(() => vi.restoreAllMocks());

const nombres = (texte: string) => (texte.match(/\d+(,\d+)?/g) ?? []).map((t) => Number(t.replace(',', '.')));

/** Refait chaque calcul à partir du seul énoncé, comme le ferait la personne. */
const REFAIRE: [string, () => Exercice, (n: number[]) => number][] = [
  ['consoAuFond', gaz.consoAuFond, ([c, p]) => c! * (p! / 10 + 1)],
  ['consoEnBars', gaz.consoEnBars, ([c, v, p]) => (c! * (p! / 10 + 1)) / v!],
  ['autonomie', gaz.autonomie, ([v, d, r, c, p]) => ((d! - r!) * v!) / (c! * (p! / 10 + 1))],
  ['pressionRestante', gaz.pressionRestante, ([v, d, c, t, p]) => d! - (c! * (p! / 10 + 1) * t!) / v!],
  ['consoReelle', gaz.consoReelle, ([t, p, b, v]) => (b! * v!) / t! / (p! / 10 + 1)],
  ['gazDuPalier', gaz.gazDuPalier, ([c, v, t, p]) => (c! * (p! / 10 + 1) * t!) / v!],
  [
    'quitterLeFond',
    gaz.quitterLeFond,
    ([p, v, c, vitesse, t, palier, r]) => (c! * ((p! / 20 + 1) * (p! / vitesse!) + (palier! / 10 + 1) * t!)) / v! + r!,
  ],
];

describe('calculs de gaz', () => {
  it.each(REFAIRE)('%s : la réponse se retrouve à partir de l’énoncé', (_, generer, refaire) => {
    for (let i = 0; i < 300; i++) {
      const e = generer() as ExerciceNombre;
      expect(e.exact, e.enonce).toBeCloseTo(refaire(nombres(e.enonce)), 9);
      expect(e.exact).toBeGreaterThan(0);
      // La correction finit bien par la réponse attendue.
      const finale = e.correction.findLast((ligne) => ligne.includes(` ${e.unite}.`))!;
      expect(nombres(finale).at(-1), finale).toBe(arrondi(e));
      expect(corriger(e, arrondi(e)), e.enonce).toBe('juste');
    }
  });

  it('sont tous proposés, et une pression restante ne passe jamais sous la réserve', () => {
    expect(gaz.EXERCICES_GAZ).toHaveLength(REFAIRE.length);
    for (let i = 0; i < 300; i++) expect((gaz.pressionRestante() as ExerciceNombre).exact).toBeGreaterThanOrEqual(50);
  });
});

describe('correction', () => {
  const e = (exact: number, sens: 'bas' | 'haut', pas: 1 | 0.1 = 1) => ({ exact, sens, pas }) as ExerciceNombre;

  it.each([
    [e(28.4, 'bas'), { 28: 'juste', 28.2: 'juste', 28.4: 'juste', 29: 'imprudent', 27: 'faux', 30: 'faux' }],
    [e(66.2, 'haut'), { 67: 'juste', 66.2: 'juste', 66: 'imprudent', 68: 'faux', 65: 'faux' }],
    [e(16 / 3, 'haut', 0.1), { 5.4: 'juste', 5.33: 'juste', 5.3: 'imprudent', 5.5: 'faux', 5.2: 'faux' }],
    [e(84.00000000000001, 'haut'), { 84: 'juste', 85: 'faux', 83: 'faux' }],
  ])('distingue le juste, l’imprudent et le faux (%o)', (exercice, attendus) => {
    for (const [valeur, attendu] of Object.entries(attendus)) {
      expect(corriger(exercice, Number(valeur)), valeur).toBe(attendu);
    }
  });
});

describe('lecture de plan', () => {
  const plusieurs = <T,>(generer: () => T) => Array.from({ length: 40 }, generer);

  it('ne montre que des plans réalisables, avec un palier obligatoire', () => {
    for (const e of [...plusieurs(plan.totalPaliers), ...plusieurs(plan.dureeRemontee)]) {
      expect(e.plan!.statut).toBe('realisable');
      expect(e.plan!.paliers.some(({ type }) => type !== 'securite')).toBe(true);
    }
  });

  it('attend les valeurs du plan', () => {
    for (const e of plusieurs(plan.totalPaliers) as ExerciceNombre[]) {
      expect(e.exact).toBe(e.plan!.paliers.reduce((somme, { duree }) => somme + duree, 0));
      expect(nombres(e.correction[1]!).at(-1)).toBe(e.exact);
    }
    for (const e of plusieurs(plan.dureeRemontee) as ExerciceNombre[]) expect(arrondi(e)).toBe(e.plan!.dtr);
  });

  it('fait quitter le fond dès que l’une des deux limites est atteinte', () => {
    const bonnes = new Set<string>();
    for (const e of plusieurs(plan.limiteDuFond)) {
      if (e.type !== 'choix') throw new Error('Un choix était attendu');
      const [minutes, bars, temps, reste] = nombres(e.enonce) as [number, number, number, number];
      const bonne = e.choix.find(({ juste }) => juste)!.texte;
      expect(bonne, e.enonce).toMatch(temps >= minutes || reste <= bars ? /maintenant/ : /encore/);
      bonnes.add(bonne);
    }
    expect(bonnes.size).toBe(2);
  });

  it('attend les paliers du bon plan de secours', () => {
    for (const e of plusieurs(plan.planDeSecours)) {
      if (e.type !== 'choix') throw new Error('Un choix était attendu');
      const profond = e.enonce.includes('3 m');
      const long = e.enonce.includes('5 min');
      const nom = [profond && '3 m plus profond', long && '5 min plus long'].filter(Boolean).join(' et ');
      const ligne = e.donnees!.find((d) => d.startsWith(`Secours, ${nom} : `))!;
      expect(e.choix.filter(({ juste }) => juste).map(({ texte }) => `Secours, ${nom} : ${texte}`)).toEqual([ligne]);
      expect(e.choix.length).toBeGreaterThan(1);
    }
  });

  it('fait suivre l’ordinateur quand il demande plus', () => {
    for (const e of plusieurs(plan.ordinateurPlusExigeant)) {
      if (e.type !== 'choix') throw new Error('Un choix était attendu');
      const durees = e.choix.map(({ texte }) => nombres(texte)[0]!);
      expect(new Set(durees).size).toBe(3);
      expect(e.choix.find(({ juste }) => juste)!.texte).toBe(`${Math.max(...durees)} min`);
    }
  });

  it('échoue plutôt que de montrer un plan refusé', () => {
    vi.mocked(moteur.planifier).mockReturnValue({ statut: 'refus', motifs: [] });
    expect(plan.totalPaliers).toThrow('Aucune plongée réalisable');
  });
});
