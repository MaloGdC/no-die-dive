// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { RETENUS_PAR_DEFAUT } from '../../../src/app/champs.ts';
import { creerDepot, nouvelId } from '../../../src/app/depot.ts';
import { planEnregistre } from '../outils.tsx';

const depot = creerDepot(() => window.localStorage);
const refuse = creerDepot(() => {
  throw new DOMException('Accès refusé', 'SecurityError');
});
const CLE = 'no-die-dive:plan:abc';

beforeEach(() => window.localStorage.clear());

describe('plans', () => {
  it('relit exactement ce qui a été enregistré, du plus récent au plus ancien', () => {
    const ancien = planEnregistre({ id: 'a', creeLe: '2026-01-01T00:00:00.000Z' });
    const recent = planEnregistre({ id: 'b' }, { profondeur: 42, limitePersonnelle: 60 });
    expect(depot.enregistrer(ancien)).toBe(true);
    expect(depot.enregistrer(recent)).toBe(true);
    window.localStorage.setItem('autre-site', 'x');
    expect(depot.lister()).toEqual({ plans: [recent, ancien], illisibles: 0, accessible: true });
  });

  it('supprime seulement le plan demandé', () => {
    depot.enregistrer(planEnregistre({ id: 'a' }));
    depot.enregistrer(planEnregistre({ id: 'b' }));
    expect(depot.supprimer('a')).toBe(true);
    expect(depot.lister().plans.map((p) => p.id)).toEqual(['b']);
  });

  it('compte un plan abîmé sans l’afficher ni l’effacer', () => {
    const bon = planEnregistre();
    const abimes: unknown[] = [
      null,
      'texte',
      { ...bon, format: 2 },
      { ...bon, id: 'autre' },
      { ...bon, nom: 3 },
      { ...bon, creeLe: 3 },
      { ...bon, creeLe: 'hier' },
      { ...bon, saisie: { ...bon.saisie, profondeur: '20' } },
      { ...bon, plan: undefined },
      { ...bon, plan: { ...bon.plan, statut: 'refus' } },
      { ...bon, plan: { ...bon.plan, etapes: undefined } },
      { ...bon, plan: { ...bon.plan, gaz: {} } },
      { ...bon, plan: { ...bon.plan, reglages: {} } },
    ];
    const textes = [...abimes.map((a) => JSON.stringify(a)), JSON.stringify(bon).slice(0, -20)];
    for (const texte of textes) {
      window.localStorage.setItem(CLE, texte);
      expect(depot.lister(), texte.slice(0, 80)).toEqual({ plans: [], illisibles: 1, accessible: true });
      expect(window.localStorage.getItem(CLE)).toBe(texte);
    }
  });

  it('dit quand le navigateur refuse le stockage', () => {
    expect(refuse.lister()).toEqual({ plans: [], illisibles: 0, accessible: false });
    expect(refuse.enregistrer(planEnregistre())).toBe(false);
    expect(refuse.supprimer('a')).toBe(false);
  });

  it('donne des identifiants différents', () => {
    expect(new Set(Array.from({ length: 50 }, nouvelId)).size).toBe(50);
    expect(nouvelId()).toMatch(/^[0-9a-f]{24}$/);
  });
});

describe('réglages retenus', () => {
  it('rend les valeurs par défaut au premier lancement ou sans stockage', () => {
    expect(depot.lireRetenus()).toEqual(RETENUS_PAR_DEFAUT);
    expect(refuse.lireRetenus()).toEqual(RETENUS_PAR_DEFAUT);
    expect(refuse.ecrireRetenus(RETENUS_PAR_DEFAUT)).toBe(false);
  });

  it('relit les réglages, et remplace un réglage hors bornes par sa valeur par défaut', () => {
    const perso = { ...RETENUS_PAR_DEFAUT, consommation: '17,5', gfBas: '40' };
    expect(depot.ecrireRetenus(perso)).toBe(true);
    expect(depot.lireRetenus()).toEqual(perso);
    window.localStorage.setItem(
      'no-die-dive:reglages',
      JSON.stringify({ ...perso, gfHaut: '99', reserve: '10', vitesseRemontee: 9, facteurPartage: 'x' }),
    );
    expect(depot.lireRetenus()).toEqual(perso);
  });
});
