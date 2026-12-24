import { expect, it } from 'vitest';
import type { Series } from '../../../src/app/cours/qcm.ts';
import { type Passage, RATEES_PAR_SERIE, avancer, tirerVarie } from '../../../src/app/cours/tirage.ts';

const creerStock = (taille: number) => Array.from({ length: taille }, (_, i) => ({ id: `zig-${i}` }));
const noms = (tirage: readonly { readonly id: string }[]) => tirage.map(({ id }) => id);
const VIDE: Passage = { vues: [], recentes: [] };

/** Joue des séries entières, et rend celles qui sont sorties. */
function jouer(taille: number, nombre: number, juste: (id: string) => boolean) {
  const stock = creerStock(taille);
  const series: Record<string, number> = {};
  let passage = VIDE;
  return Array.from({ length: nombre }, () => {
    const tirage = noms(tirerVarie(stock, series, passage));
    for (const id of tirage) {
      series[id] = juste(id) ? 1 : 0;
      passage = avancer(passage, id, stock);
    }
    return tirage;
  });
}

// Le hasard varie à chaque essai : la règle, elle, tient toujours.
const essais = Array.from({ length: 50 }, (_, i) => i);

it('passe tout le stock avant de répéter une espèce réussie', () => {
  for (const _ of essais) expect(new Set(jouer(40, 4, () => true).flat()).size).toBe(40);
});

it('ne reprend jamais la série précédente, même si tout est raté', () => {
  for (const _ of essais) {
    const parties = jouer(39, 12, () => false);
    parties.slice(1).forEach((serie, i) => {
      expect(new Set(serie).size).toBe(10);
      expect(serie.filter((id) => parties[i]!.includes(id))).toEqual([]);
    });
    // Les ratées n'empêchent pas de voir le reste : au plus trois places sur dix par série.
    expect(new Set(parties.slice(0, 6).flat()).size).toBe(39);
  }
});

it('glisse trois ratées au plus, à des places variées', () => {
  const series: Series = Object.fromEntries(creerStock(8).map(({ id }) => [id, 0]));
  const passage: Passage = { vues: Object.keys(series), recentes: ['zig-0'] };
  const places = new Set<number>();
  for (const _ of essais) {
    const tirage = noms(tirerVarie(creerStock(39), series, passage));
    const ratees = tirage.filter((id) => id in series);
    expect(ratees).toHaveLength(RATEES_PAR_SERIE);
    expect(ratees).not.toContain('zig-0');
    ratees.forEach((id) => places.add(tirage.indexOf(id)));
  }
  expect(places.size).toBeGreaterThan(5);
});

it('reprend les dernières sorties seulement si le stock est trop petit', () => {
  expect(noms(tirerVarie(creerStock(2), {}, { vues: [], recentes: ['zig-0', 'zig-1'] })).sort()).toEqual([
    'zig-0',
    'zig-1',
  ]);
  expect(tirerVarie([], {}, VIDE)).toEqual([]);
});

it('avance réponse par réponse, et repart de zéro une fois le stock passé', () => {
  const stock = creerStock(3);
  const debut = avancer(avancer(VIDE, 'zig-0', stock), 'zig-1', stock);
  expect(debut).toEqual({ vues: ['zig-0', 'zig-1'], recentes: ['zig-0', 'zig-1'] });
  expect(avancer(debut, 'zig-0', stock)).toEqual({ vues: ['zig-0', 'zig-1'], recentes: ['zig-1', 'zig-0'] });
  expect(avancer(debut, 'zig-2', stock)).toEqual({ vues: [], recentes: ['zig-0', 'zig-1', 'zig-2'] });
});
