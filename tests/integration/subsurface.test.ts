import { describe, expect, it } from 'vitest';
import { limiteSansPalier, paliersObligatoires } from '../../src/moteur/decompression.ts';
import { PROFONDEURS_TABLEAU } from '../../src/moteur/sansPalier.ts';
import reference from '../references/subsurface.json' with { type: 'json' };

type Palier = [profondeur: number, secondes: number];
type Ligne = [
  profondeur: number,
  tempsFond: number,
  gfBas: number,
  gfHaut: number,
  vitesse: number,
  dtrExacte: number,
  paliersExacts: Palier[],
  dtrMinutes: number,
  paliersMinutes: Palier[],
];

const tous = reference.profils as unknown as Ligne[];
/**
 * Subsurface avance par pas de 2 s : à 12 m/min, il met 16 s au lieu de 15 pour monter de 3 m.
 * Les hypothèses diffèrent donc un peu, et ces profils sont comparés à part.
 */
const profils = tous.filter((ligne) => ligne[4] !== 12);
const profilsA12 = tous.filter((ligne) => ligne[4] === 12);
const limites = reference.limites as [number, number, number, number, number][];

function calculer([profondeur, tempsFond, gfBas, gfHaut, vitesse]: Ligne, pasSecondes: number) {
  const paliers = paliersObligatoires(
    { profondeur, tempsFond, gradients: { bas: gfBas / 100, haut: gfHaut / 100 }, vitesseRemontee: vitesse },
    { pasPalier: pasSecondes / 60 },
  ).map(([p, minutes]): Palier => [p, Math.round(minutes * 60)]);
  const premier = paliers[0]?.[0] ?? 3;
  const enPaliers = paliers.reduce((somme, [, secondes]) => somme + secondes, 0);
  const dtr = enPaliers + ((profondeur - premier) / vitesse) * 60 + premier * 10;
  return { paliers, dtr };
}

const nom = ([p, t, bas, haut, vitesse]: Ligne) => `${p} m, ${t} min, GF ${bas}/${haut}, ${vitesse} m/min`;

/** Plus grands écarts, moteur moins Subsurface, avec le profil en cause. */
function comparer(
  lignes: Ligne[],
  nous: (ligne: Ligne) => ReturnType<typeof calculer>,
  eux: (ligne: Ligne) => [number, Palier[]],
) {
  const bilan = { palierMin: 0, palierMax: 0, dtrMin: 0, dtrMax: 0, manquants: [] as string[] };
  for (const ligne of lignes) {
    const { paliers, dtr } = nous(ligne);
    const [dtrRef, paliersRef] = eux(ligne);
    const a = new Map(paliers);
    const b = new Map(paliersRef);
    for (const profondeur of new Set([...a.keys(), ...b.keys()])) {
      const ecart = (a.get(profondeur) ?? 0) - (b.get(profondeur) ?? 0);
      bilan.palierMin = Math.min(bilan.palierMin, ecart);
      bilan.palierMax = Math.max(bilan.palierMax, ecart);
      if (!a.has(profondeur)) bilan.manquants.push(`${nom(ligne)} : ${profondeur} m, ${b.get(profondeur)} s`);
    }
    bilan.dtrMin = Math.min(bilan.dtrMin, dtr - dtrRef);
    bilan.dtrMax = Math.max(bilan.dtrMax, dtr - dtrRef);
  }
  return bilan;
}

describe('comparaison avec Subsurface', () => {
  it('couvre le domaine du cahier des charges', () => {
    expect(profils.length).toBeGreaterThanOrEqual(200);
    const colonne = (i: 0 | 1) => profils.map((ligne) => ligne[i]);
    expect([Math.min(...colonne(0)), Math.max(...colonne(0))]).toEqual([10, 63]);
    expect([Math.min(...colonne(1)), Math.max(...colonne(1))]).toEqual([1, 65]);
  });

  it('à la seconde près : mêmes paliers, à 1 min près au plus, et DTR à 2 min près', () => {
    const bilan = comparer(
      profils,
      (ligne) => calculer(ligne, 1),
      (ligne) => [ligne[5], ligne[6]],
    );
    console.log('Écarts à la seconde (moteur - Subsurface, en s) :', bilan);
    // Deux exceptions, de quelques secondes à 9 m : le moteur attend plus longtemps à 12 m, un cran
    // plus profond, et n'a plus besoin de s'arrêter à 9 m. Son total de paliers reste plus long.
    expect(bilan.manquants).toEqual([
      '50 m, 5 min, GF 30/85, 10 m/min : 9 m, 2 s',
      '55 m, 4 min, GF 30/85, 10 m/min : 9 m, 6 s',
    ]);
    const total = (paliers: Palier[]) => paliers.reduce((somme, [, secondes]) => somme + secondes, 0);
    const exceptions = profils.filter((ligne) => bilan.manquants.some((m) => m.startsWith(`${nom(ligne)} :`)));
    expect(exceptions).toHaveLength(2);
    for (const ligne of exceptions) {
      const { paliers } = calculer(ligne, 1);
      const a12m = new Map(ligne[6]).get(12) ?? 0;
      expect(paliers[0]![0]).toBe(12);
      expect(paliers[0]![1]).toBeGreaterThan(a12m);
      expect(total(paliers)).toBeGreaterThan(total(ligne[6]));
    }
    expect(bilan.palierMax).toBeLessThanOrEqual(60);
    expect(bilan.dtrMax).toBeLessThanOrEqual(120);
    // Plus strict que le cahier des charges du côté dangereux : jamais 15 s de moins.
    expect(bilan.palierMin).toBeGreaterThan(-15);
    expect(bilan.dtrMin).toBeGreaterThan(-15);
  });

  it('avec les paliers arrondis à la minute, jamais moins de déco que le calcul exact', () => {
    const bilan = comparer(
      profils,
      (ligne) => calculer(ligne, 60),
      (ligne) => [ligne[5], ligne[6]],
    );
    console.log('Plan affiché contre calcul exact (s) :', { ...bilan, manquants: bilan.manquants.length });
    expect(bilan.dtrMin).toBeGreaterThan(-15);
  });

  it('avec les arrondis de chacun, DTR proche', () => {
    const bilan = comparer(
      profils,
      (ligne) => calculer(ligne, 60),
      (ligne) => [ligne[7], ligne[8]],
    );
    console.log('Arrondis de chacun (s) :', { ...bilan, manquants: bilan.manquants.length });
    expect(bilan.dtrMin).toBeGreaterThanOrEqual(-120);
  });

  it('à 12 m/min : aucun palier manquant, malgré une remontée un peu plus rapide', () => {
    const bilan = comparer(
      profilsA12,
      (ligne) => calculer(ligne, 1),
      (ligne) => [ligne[5], ligne[6]],
    );
    console.log('Écarts à 12 m/min (s) :', bilan);
    expect(profilsA12.length).toBeGreaterThan(100);
    expect(bilan.manquants).toEqual([]);
    expect(bilan.palierMin).toBeGreaterThan(-15);
    expect(bilan.palierMax).toBeLessThanOrEqual(60);
    // Jusqu'à 19 s de trajet en moins sur 57 m, à quoi s'ajoutent les écarts habituels.
    expect(bilan.dtrMin).toBeGreaterThan(-40);
  });

  it('limites sans palier à 1 min près, et jamais optimistes au-delà du domaine', () => {
    // Le tableau de l'appli est comparé en entier, à chaque réglage.
    const comparees = new Set(limites.map(([p, ...reglages]) => [p, ...reglages.slice(0, 3)].join()));
    for (const p of PROFONDEURS_TABLEAU) expect(comparees).toContain([p, 80, 80, 10].join());
    let dansLeDomaine = 0;
    for (const [profondeur, gfBas, gfHaut, vitesseRemontee, limite] of limites) {
      const cas = `${profondeur} m, GF ${gfBas}/${gfHaut}, ${vitesseRemontee} m/min`;
      const obtenue = limiteSansPalier({
        profondeur,
        vitesseRemontee,
        gradients: { bas: gfBas / 100, haut: gfHaut / 100 },
      });
      expect(obtenue - limite, cas).toBeLessThanOrEqual(1);
      // À 10 m, au-delà de 200 min, le moteur est jusqu'à 2 min plus prudent : il compte un peu
      // plus d'azote au départ (79,1 % au lieu de 78,1 %).
      if (limite > 65) continue;
      dansLeDomaine++;
      expect(obtenue - limite, cas).toBeGreaterThanOrEqual(-1);
    }
    expect(dansLeDomaine).toBeGreaterThan(150);
  });
});
