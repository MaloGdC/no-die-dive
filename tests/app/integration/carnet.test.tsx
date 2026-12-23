// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { sauvegarde } from '../../../src/app/carnet/depotCarnet.ts';
import * as moteur from '../../../src/moteur/autotest.ts';
import {
  bouton,
  carnetReel,
  allerASaisie,
  depotReel,
  ouvrir,
  planEnregistre,
  preparer,
  remplir,
  titre,
} from '../outils.tsx';
import { ID, plongeeInventee } from '../plongeeInventee.ts';

vi.mock(import('../../../src/moteur/autotest.ts'), { spy: true });
preparer();

const page = () => document.querySelector('main')!.textContent!.replaceAll('\u00a0', ' ');
const lien = (name: string | RegExp) => screen.getByRole('link', { name });
const fermer = () => {
  document.body.innerHTML = '';
};
const fichierDe = (...plongees: Parameters<typeof sauvegarde>[0]) => sauvegarde(plongees, '2026-07-14');
const choisir = (utilisateur: ReturnType<typeof ouvrir>, fichier: File) =>
  utilisateur.upload(screen.getByLabelText('Fichier de sauvegarde'), fichier);

const SAISIE = {
  Lieu: 'Rocher imaginaire',
  'Binôme ou palanquée': 'Camille',
  'Profondeur max': '20,5',
  'Durée totale': '45',
  'Prof. moyenne': '12',
  'Volume du bloc': '15',
  'Pression de début': '200',
  'Pression de fin': '50',
  Remarques: 'Deux mérous.',
};

describe('noter une plongée', () => {
  it('la note, calcule la consommation et la retrouve après réouverture', async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { storage: { persist } }));
    let utilisateur = ouvrir();
    await utilisateur.click(lien('Carnet'));
    await titre('Carnet');
    expect(lien('Carnet').getAttribute('aria-current')).toBe('page');
    expect(lien('Nouveau plan').getAttribute('aria-current')).toBeNull();
    expect(page()).toContain('Aucune plongée notée');
    expect(screen.queryByRole('button', { name: 'Sauvegarder le carnet' })).toBeNull();

    await utilisateur.click(bouton('Noter une plongée'));
    await titre('Nouvelle plongée');
    await remplir(utilisateur, SAISIE);
    await utilisateur.click(bouton('Enregistrer'));
    await titre('Rocher imaginaire');
    expect(page()).toContain('20,5 m, 45 min');
    expect(page()).toContain('Consommation en surface : 22,8 L/min');
    expect(page()).toContain('BinômeCamille');
    expect(page()).toContain('Deux mérous.');
    expect(page()).not.toContain('Paliers faits');
    expect(persist).toHaveBeenCalled();

    fermer();
    window.location.hash = '#/carnet';
    utilisateur = ouvrir();
    expect(page()).toContain('Consommation moyenne : 22,8 L/min, sur 1 plongée.');
    await utilisateur.click(lien(/Rocher imaginaire/));
    await titre('Rocher imaginaire');
  });

  it('nomme les champs à corriger, et efface une erreur sans déplacer le curseur', async () => {
    window.location.hash = '#/carnet/nouvelle';
    const utilisateur = ouvrir();
    await utilisateur.clear(screen.getByLabelText('Date'));
    await utilisateur.click(bouton('Enregistrer'));
    expect(page()).toContain('3 champs sont à corriger.');
    expect(document.activeElement).toBe(screen.getByLabelText('Date'));
    await utilisateur.type(screen.getByLabelText('Date'), '2026-07-14');
    expect(page()).not.toContain('Indique la date.');

    const profondeur = screen.getByLabelText('Profondeur max');
    await utilisateur.type(profondeur, '20');
    expect(document.activeElement).toBe(profondeur);
    expect(profondeur).toHaveProperty('value', '20');
    expect(page()).toContain('Un champ est à corriger.');
    expect(carnetReel().lister().plongees).toEqual([]);

    await utilisateur.type(screen.getByLabelText('Durée totale'), '45');
    await utilisateur.click(bouton('Enregistrer'));
    // Sans lieu, la plongée sert de titre.
    await titre('20 m, 45 min');
    expect(page()).toContain('Pour calculer ta consommation, note');
  });

  it('garde la saisie en cours quand on change d’écran, jusqu’à l’annulation', async () => {
    window.location.hash = '#/carnet/nouvelle';
    const utilisateur = ouvrir();
    await remplir(utilisateur, { Lieu: 'Baie' });
    await utilisateur.click(lien('Mes plans'));
    await titre('Mes plans');
    await utilisateur.click(lien('Carnet'));
    await utilisateur.click(await screen.findByRole('button', { name: 'Noter une plongée' }));
    await titre('Nouvelle plongée');
    expect(screen.getByLabelText('Lieu')).toHaveProperty('value', 'Baie');
    await utilisateur.click(bouton('Annuler'));
    await titre('Carnet');
    await utilisateur.click(bouton('Noter une plongée'));
    await titre('Nouvelle plongée');
    expect(screen.getByLabelText('Lieu')).toHaveProperty('value', '');
  });

  it('dit quand la plongée n’a pas pu être enregistrée, sans perdre la saisie', async () => {
    window.location.hash = '#/carnet/nouvelle';
    const utilisateur = ouvrir(undefined, undefined, { ...carnetReel(), enregistrer: () => false });
    await remplir(utilisateur, SAISIE);
    await utilisateur.click(bouton('Enregistrer'));
    expect(page()).toContain('La plongée n’est pas enregistrée');
    expect(screen.getByLabelText('Lieu')).toHaveProperty('value', 'Rocher imaginaire');
  });
});

describe('modifier et supprimer', () => {
  it('modifie la même plongée, ou revient sans rien changer', async () => {
    carnetReel().enregistrer(plongeeInventee());
    window.location.hash = `#/carnet/${ID}`;
    const utilisateur = ouvrir();
    await utilisateur.click(bouton('Modifier'));
    await titre('Modifier la plongée');
    await remplir(utilisateur, { Lieu: 'Autre' });
    await utilisateur.click(bouton('Annuler'));
    await titre('Rocher imaginaire');

    await utilisateur.click(bouton('Modifier'));
    await titre('Modifier la plongée');
    expect(screen.getByLabelText('Heure')).toHaveProperty('value', '09:30');
    await remplir(utilisateur, { Lieu: 'Baie', 'Pression de fin': '' });
    await utilisateur.click(bouton('Enregistrer'));
    await titre('Baie');
    const { pressionFin: _absente, ...attendue } = plongeeInventee({ lieu: 'Baie', modifieLe: expect.any(String) });
    const [modifiee, ...autres] = carnetReel().lister().plongees;
    expect(modifiee).toEqual(attendue);
    expect(Date.parse(modifiee!.modifieLe)).toBeGreaterThan(Date.parse(plongeeInventee().modifieLe));
    expect(autres).toEqual([]);
  });

  it('supprime après confirmation', async () => {
    carnetReel().enregistrer(plongeeInventee());
    window.location.hash = `#/carnet/${ID}`;
    const utilisateur = ouvrir();
    await utilisateur.click(bouton('Supprimer'));
    await utilisateur.click(bouton('Annuler'));
    expect(carnetReel().lister().plongees).toHaveLength(1);
    await utilisateur.click(bouton('Supprimer'));
    await utilisateur.click(bouton('Oui, supprimer'));
    await titre('Carnet');
    expect(carnetReel().lister().plongees).toHaveLength(0);
  });

  it('dit quand la suppression échoue', async () => {
    carnetReel().enregistrer(plongeeInventee());
    window.location.hash = `#/carnet/${ID}`;
    const utilisateur = ouvrir(undefined, undefined, { ...carnetReel(), supprimer: () => false });
    await utilisateur.click(bouton('Supprimer'));
    await utilisateur.click(bouton('Oui, supprimer'));
    expect(page()).toContain('n’a pas pu être supprimée');
  });
});

describe('sauvegarde', () => {
  it('se partage, puis se réimporte sur un téléphone vierge', async () => {
    carnetReel().enregistrer(plongeeInventee());
    carnetReel().enregistrer(plongeeInventee({ id: 'b'.repeat(24), lieu: '' }));
    const share = vi.fn(async (_: ShareData) => {});
    window.location.hash = '#/carnet';
    let utilisateur = ouvrir();
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { canShare: () => true, share }));
    expect(page()).toContain('sur 2 plongées.');
    await utilisateur.click(bouton('Sauvegarder le carnet'));
    const fichier = share.mock.calls[0]![0].files![0]!;

    fermer();
    const avant = carnetReel().lister();
    window.localStorage.clear();
    utilisateur = ouvrir();
    const selecteur = screen.getByLabelText<HTMLInputElement>('Fichier de sauvegarde');
    const ouverture = vi.spyOn(selecteur, 'click').mockImplementation(() => {});
    await utilisateur.click(bouton('Importer une sauvegarde'));
    expect(ouverture).toHaveBeenCalled();
    ouverture.mockRestore();
    await choisir(utilisateur, fichier);
    expect(await screen.findByText('Import terminé. Ajoutées : 2. Mises à jour : 0. Déjà là : 0.')).toBeTruthy();
    expect(carnetReel().lister()).toEqual(avant);
    expect(lien(/^20,5/)).toBeTruthy();
  });

  it('signale un échec, puis l’oublie quand la sauvegarde réussit', async () => {
    carnetReel().enregistrer(plongeeInventee());
    const share = vi.fn(async () => {}).mockRejectedValueOnce(new Error('refus'));
    window.location.hash = '#/carnet';
    const utilisateur = ouvrir();
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { canShare: () => true, share }));
    await utilisateur.click(bouton('Sauvegarder le carnet'));
    expect(await screen.findByText(/La sauvegarde a échoué/)).toBeTruthy();
    await utilisateur.click(bouton('Sauvegarder le carnet'));
    await vi.waitFor(() => expect(page()).not.toContain('La sauvegarde a échoué'));
  });

  it('refuse un autre fichier ou un fichier illisible, sans rien changer', async () => {
    carnetReel().enregistrer(plongeeInventee());
    window.location.hash = '#/carnet';
    const utilisateur = ouvrir();
    await choisir(utilisateur, new File(['{}'], 'autre.json', { type: 'application/json' }));
    expect(await screen.findByText(/n’est pas une sauvegarde du carnet/)).toBeTruthy();
    const perdu = new File([''], 'perdu.json', { type: 'application/json' });
    perdu.text = () => Promise.reject(new DOMException('', 'NotReadableError'));
    await choisir(utilisateur, perdu);
    expect(await screen.findByText(/n’est pas une sauvegarde du carnet/)).toBeTruthy();
    expect(carnetReel().lister().plongees).toEqual([plongeeInventee()]);
    // Fermer le sélecteur sans rien choisir ne fait rien.
    screen.getByLabelText('Fichier de sauvegarde').dispatchEvent(new Event('change', { bubbles: true }));
  });

  it('compte les plongées illisibles et celles que le téléphone refuse', async () => {
    window.location.hash = '#/carnet';
    const bilan = { ajoutees: 1, remplacees: 0, inchangees: 0, illisibles: 2, echecs: 3 };
    const utilisateur = ouvrir(undefined, undefined, { ...carnetReel(), importer: () => bilan });
    await choisir(utilisateur, fichierDe());
    expect(await screen.findByText(/illisibles dans le fichier, ignorées : 2/)).toBeTruthy();
    expect(page()).toContain('refusé d’écrire : 3.');
  });
});

describe('à part de la planification', () => {
  it('ne change ni les plans ni la consommation proposée', async () => {
    depotReel().enregistrer(planEnregistre());
    const plans = depotReel().lister();
    carnetReel().enregistrer(plongeeInventee());
    const utilisateur = ouvrir();
    await allerASaisie(utilisateur);
    expect(screen.getByLabelText('Consommation en surface')).toHaveProperty('value', '20');
    expect(depotReel().lister()).toEqual(plans);
  });

  it('reste lisible quand le calcul des plans est bloqué', async () => {
    vi.mocked(moteur.autotest).mockReturnValueOnce(['écart']);
    carnetReel().enregistrer(plongeeInventee());
    const utilisateur = ouvrir();
    await titre('Calcul bloqué');
    await utilisateur.click(lien('Carnet'));
    await titre('Carnet');
    expect(lien(/Rocher imaginaire/)).toBeTruthy();
  });
});

it('signale les plongées abîmées et le stockage refusé', () => {
  window.localStorage.setItem('no-die-dive:carnet:x', '{');
  window.location.hash = '#/carnet/x';
  ouvrir();
  expect(page()).toContain('Plongées abîmées, impossibles à afficher : 1.');
  fermer();
  ouvrir(undefined, undefined, {
    ...carnetReel(),
    lister: () => ({ plongees: [], illisibles: 0, accessible: false }),
  });
  expect(page()).toContain('Le navigateur refuse l’accès au carnet');
  expect(page()).not.toContain('Aucune plongée notée');
});
