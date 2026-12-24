import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, vi } from 'vitest';
import { App } from '../../src/app/App.tsx';
import { type SourceCours, creerBibliotheque } from '../../src/app/cours/bibliotheque.ts';
import { creerDepotCarnet } from '../../src/app/carnet/depotCarnet.ts';
import { type PlanEnregistre, creerDepot } from '../../src/app/depot.ts';
import type { EtatHorsLigne } from '../../src/app/horsLigne.ts';
import type { Saisie } from '../../src/moteur/index.ts';
import { SAISIE, planOuEchec } from '../saisieType.ts';

/** Repart d'un téléphone vierge avant chaque test. */
export function preparer(): void {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '';
    window.scrollTo = vi.fn() as typeof window.scrollTo;
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
}

export const depotReel = () => creerDepot(() => window.localStorage);
export const carnetReel = () => creerDepotCarnet(() => window.localStorage);

export function ouvrir(
  depot = depotReel(),
  horsLigne: Promise<EtatHorsLigne> = Promise.resolve('pret'),
  depotCarnet = carnetReel(),
  sources: readonly SourceCours[] = [],
  recharger?: () => void,
) {
  const bibliotheque = creerBibliotheque(() => window.localStorage, sources);
  render(<App depot={depot} depotCarnet={depotCarnet} bibliotheque={bibliotheque} horsLigne={horsLigne} nouvelleVersion={recharger ? Promise.resolve() : new Promise(() => {})} recharger={recharger ?? (() => {})} />);
  return userEvent.setup();
}

export type Utilisateur = ReturnType<typeof ouvrir>;

export const bouton = (name: string | RegExp) => screen.getByRole('button', { name });
export const titre = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name });

export async function repondre(utilisateur: Utilisateur, recente = 'Non', enMer = 'Oui') {
  await titre('Avant de commencer');
  const [q1, q2] = screen.getAllByRole('group');
  const choix = (groupe: HTMLElement, nom: string) =>
    [...groupe.querySelectorAll('label')].find((l) => l.textContent === nom)!;
  await utilisateur.click(choix(q1!, recente));
  await utilisateur.click(choix(q2!, enMer));
}

export async function allerASaisie(utilisateur: Utilisateur) {
  await repondre(utilisateur);
  await utilisateur.click(bouton('Continuer'));
  await titre('La plongée');
}

export const PLONGEE = {
  'Profondeur max': '20',
  'Temps au fond': '20',
  'Volume du bloc': '15',
  'Pression de départ': '200',
  'Limite de profondeur personnelle': '40',
};

export async function remplir(utilisateur: Utilisateur, valeurs: Record<string, string>) {
  for (const [nom, valeur] of Object.entries(valeurs)) {
    const champ = screen.getByLabelText(nom);
    await utilisateur.clear(champ);
    if (valeur) await utilisateur.type(champ, valeur);
  }
}

export async function calculer(utilisateur: Utilisateur, valeurs: Record<string, string> = PLONGEE) {
  await allerASaisie(utilisateur);
  await remplir(utilisateur, valeurs);
  await utilisateur.click(bouton('Calculer le plan'));
}

export function planEnregistre(modifs: Partial<PlanEnregistre> = {}, saisie: Partial<Saisie> = {}): PlanEnregistre {
  return {
    format: 1,
    id: 'abc',
    nom: 'Épave du Donator',
    creeLe: '2026-12-22T10:00:00.000Z',
    saisie: { ...SAISIE, ...saisie },
    plan: planOuEchec(saisie),
    ...modifs,
  };
}
