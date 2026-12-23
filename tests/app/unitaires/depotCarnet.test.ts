// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { creerDepotCarnet, sauvegarde } from '../../../src/app/carnet/depotCarnet.ts';
import { ID, plongeeInventee } from '../plongeeInventee.ts';

const depot = creerDepotCarnet(() => window.localStorage);
const refuse = creerDepotCarnet(() => {
  throw new DOMException('Accès refusé', 'SecurityError');
});
const CLE = `no-die-dive:carnet:${ID}`;
const id = (lettre: string) => lettre.repeat(24);
const fichier = (...plongees: unknown[]) => JSON.stringify({ type: 'no-die-dive-carnet', plongees });
const AUCUN = { ajoutees: 0, remplacees: 0, inchangees: 0, illisibles: 0, echecs: 0 };

const bonne = plongeeInventee();
const ABIMEES: unknown[] = [
  null,
  'texte',
  { ...bonne, format: 2 },
  { ...bonne, id: '../x' },
  { ...bonne, modifieLe: 3 },
  { ...bonne, modifieLe: 'hier' },
  { ...bonne, lieu: undefined },
  { ...bonne, notes: { html: '<b>' } },
  { ...bonne, date: '2026-02-31' },
  { ...bonne, duree: undefined },
  { ...bonne, duree: '45' },
  { ...bonne, profondeurMax: -1 },
  { ...bonne, pressionFin: null },
];

beforeEach(() => window.localStorage.clear());

describe('plongées', () => {
  it('relit exactement ce qui a été noté, de la plus récente à la plus ancienne', () => {
    const matin = plongeeInventee({ id: id('b'), heure: '09:00' });
    const soir = plongeeInventee({ id: id('c'), heure: '17:00' });
    const soirNoteeApres = plongeeInventee({ id: id('d'), heure: '17:00', modifieLe: '2026-08-01T00:00:00.000Z' });
    const veille = plongeeInventee({ id: id('e'), date: '2026-07-13', heure: '23:00' });
    for (const plongee of [veille, soir, matin, soirNoteeApres]) expect(depot.enregistrer(plongee)).toBe(true);
    window.localStorage.setItem('no-die-dive:plan:abc', '{}');
    expect(depot.lister()).toEqual({ plongees: [soirNoteeApres, soir, matin, veille], illisibles: 0, accessible: true });
  });

  it('garde une plongée sans les mesures facultatives', () => {
    const { profondeurMoyenne: _p, volumeBloc: _v, pressionDebut: _d, pressionFin: _f, ...courte } = plongeeInventee();
    depot.enregistrer(courte);
    expect(depot.lister().plongees).toEqual([courte]);
  });

  it('supprime seulement la plongée demandée', () => {
    depot.enregistrer(plongeeInventee());
    depot.enregistrer(plongeeInventee({ id: id('b') }));
    expect(depot.supprimer(ID)).toBe(true);
    expect(depot.lister().plongees.map((p) => p.id)).toEqual([id('b')]);
  });

  it('compte une plongée abîmée sans l’afficher ni l’effacer', () => {
    const textes = [...ABIMEES, { ...bonne, id: id('b') }].map((a) => JSON.stringify(a));
    for (const texte of [...textes, '{']) {
      window.localStorage.setItem(CLE, texte);
      expect(depot.lister(), texte).toEqual({ plongees: [], illisibles: 1, accessible: true });
      expect(window.localStorage.getItem(CLE)).toBe(texte);
    }
  });

  it('dit quand le navigateur refuse le stockage', () => {
    expect(refuse.lister()).toEqual({ plongees: [], illisibles: 0, accessible: false });
    expect(refuse.enregistrer(bonne)).toBe(false);
    expect(refuse.supprimer(ID)).toBe(false);
    expect(refuse.importer(fichier(bonne))).toEqual({ ...AUCUN, echecs: 1 });
  });
});

describe('sauvegarde et import', () => {
  it('redonne tout le carnet sur un téléphone vierge', async () => {
    const plongees = [plongeeInventee(), plongeeInventee({ id: id('b'), date: '2026-07-01' })];
    const exporte = sauvegarde(plongees, '2026-12-23');
    expect(exporte.name).toBe('carnet-2026-12-23.json');
    const texte = await exporte.text();
    expect(depot.importer(texte)).toEqual({ ...AUCUN, ajoutees: 2 });
    expect(depot.lister().plongees).toEqual(plongees);
    expect(depot.importer(texte)).toEqual({ ...AUCUN, inchangees: 2 });
  });

  it('n’efface rien, et garde la version la plus récente d’une même plongée', () => {
    const autre = plongeeInventee({ id: id('b'), date: '2026-01-01' });
    const recente = plongeeInventee({ lieu: 'Corrigé', modifieLe: '2026-07-15T00:00:00.000Z' });
    depot.enregistrer(autre);
    depot.enregistrer(plongeeInventee());
    expect(depot.importer(fichier(recente))).toEqual({ ...AUCUN, remplacees: 1 });
    expect(depot.importer(fichier(plongeeInventee()))).toEqual({ ...AUCUN, inchangees: 1 });
    expect(depot.lister().plongees).toEqual([recente, autre]);
  });

  it('compte une plongée présente deux fois une seule fois', () => {
    expect(depot.importer(fichier(bonne, bonne))).toEqual({ ...AUCUN, ajoutees: 1, inchangees: 1 });
  });

  it('ignore les plongées illisibles et les champs inconnus, et importe le reste', () => {
    const texte = fichier(...ABIMEES, { ...bonne, inconnu: 'x' });
    expect(depot.importer(texte)).toEqual({ ...AUCUN, ajoutees: 1, illisibles: ABIMEES.length });
    expect(JSON.parse(window.localStorage.getItem(CLE)!)).toEqual(bonne);
  });

  it.each(['', '{', '[]', '{"plongees":[]}', '{"type":"no-die-dive-carnet"}'])('refuse le fichier « %s »', (texte) => {
    depot.enregistrer(bonne);
    expect(depot.importer(texte)).toBeUndefined();
    expect(depot.lister().plongees).toEqual([bonne]);
  });
});
