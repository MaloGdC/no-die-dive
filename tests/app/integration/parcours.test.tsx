// @vitest-environment jsdom
import { act, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { detailPalier } from '../../../src/app/formatage.ts';
import { AVERTISSEMENT } from '../../../src/app/textes.ts';
import { MENTION_PERMANENTE, planifier } from '../../../src/moteur/index.ts';
import { SAISIE, planOuEchec } from '../../saisieType.ts';
import {
  PLONGEE,
  allerASaisie,
  bouton,
  calculer,
  depotReel,
  ouvrir,
  planEnregistre,
  preparer,
  remplir,
  repondre,
  titre,
} from '../outils.tsx';

preparer();

const page = () => document.querySelector('main')!.textContent!.replaceAll('\u00a0', ' ');
const motif = (saisie: Partial<Record<keyof typeof SAISIE, unknown>>) => {
  const resultat = planifier({ ...SAISIE, ...saisie });
  if (resultat.statut !== 'refus') throw new Error('Un refus était attendu');
  return resultat.motifs[0]!.message;
};

describe('avant de commencer', () => {
  it('bloque tant que les deux réponses ne conviennent pas', async () => {
    const utilisateur = ouvrir();
    expect(bouton('Continuer')).toHaveProperty('disabled', true);
    expect(page()).not.toContain('Indique');

    await repondre(utilisateur, 'Oui', 'Non');
    expect(page()).toContain(motif({ plongeeRecente: true }));
    expect(page()).toContain(motif({ enMer: false }));
    expect(bouton('Continuer')).toHaveProperty('disabled', true);

    await repondre(utilisateur, 'Non', 'Non');
    expect(bouton('Continuer')).toHaveProperty('disabled', true);
    await repondre(utilisateur, 'Oui', 'Oui');
    expect(bouton('Continuer')).toHaveProperty('disabled', true);
    await repondre(utilisateur, 'Non', 'Oui');
    expect(bouton('Continuer')).toHaveProperty('disabled', false);
  });

  it.each(['#/saisie', '#/plan', '#/inconnu'])('ne se contourne pas par l’adresse %s', async (adresse) => {
    window.location.hash = adresse;
    ouvrir();
    await titre('Avant de commencer');
  });

  it('explique l’installation dans Safari sur iPhone seulement', () => {
    ouvrir();
    expect(page()).not.toContain('Sur l’écran d’accueil');
    vi.stubGlobal('navigator', { standalone: false });
    ouvrir();
    expect(document.body.textContent).toContain('Sur l’écran d’accueil');
  });

  it('repose les questions pour chaque nouveau plan', async () => {
    const utilisateur = ouvrir();
    await allerASaisie(utilisateur);
    await utilisateur.click(screen.getByRole('link', { name: 'Nouveau plan' }));
    await titre('Avant de commencer');
    expect(bouton('Continuer')).toHaveProperty('disabled', true);
  });
});

describe('saisie', () => {
  it('refuse un formulaire vide en nommant chaque champ', async () => {
    const utilisateur = ouvrir();
    await allerASaisie(utilisateur);
    await utilisateur.click(bouton('Calculer le plan'));
    expect(page()).toContain('Pas de plan : 5 champs à corriger.');
    for (const nom of Object.keys(PLONGEE)) {
      expect(screen.getByLabelText(nom).getAttribute('aria-invalid')).toBe('true');
    }
    expect(document.activeElement).toBe(screen.getByLabelText('Profondeur max'));
    await titre('La plongée');
  });

  it('laisse le curseur dans le champ qu’on corrige', async () => {
    const utilisateur = ouvrir();
    await allerASaisie(utilisateur);
    await utilisateur.click(bouton('Calculer le plan'));
    // Au clavier seul, comme sur le téléphone : la frappe suit le curseur.
    await utilisateur.keyboard('42');
    expect(screen.getByLabelText('Profondeur max')).toHaveProperty('value', '42');
    expect(screen.getByLabelText('Durée max')).toHaveProperty('value', '');
  });

  it('retire un refus dès que son champ change', async () => {
    const utilisateur = ouvrir();
    await calculer(utilisateur, { ...PLONGEE, 'Profondeur max': '61', 'Durée max': '4' });
    expect(page()).toContain('De 10 à 60 m');
    expect(page()).toContain('De 5 à 60 min');
    await utilisateur.type(screen.getByLabelText('Profondeur max'), '{Backspace}');
    expect(page()).not.toContain('De 10 à 60 m');
    expect(page()).toContain('De 5 à 60 min');
    // Le dernier refus restant est écrit en entier au-dessus du bouton.
    expect(page()).toContain(motif({ duree: 4 }));
  });

  it('ne demande la limite personnelle qu’une fois, puis la range avec les réglages', async () => {
    const utilisateur = ouvrir();
    await calculer(utilisateur);
    await titre('20 m, 27 min');
    document.body.innerHTML = '';
    window.location.hash = '';
    const ensuite = ouvrir();
    await allerASaisie(ensuite);
    const limite = screen.getByLabelText('Limite de profondeur personnelle');
    expect(limite.closest('details')).not.toBeNull();
    expect(document.querySelector('summary')!.textContent).toContain('Limite 40 m');
    await remplir(ensuite, { ...PLONGEE, 'Limite de profondeur personnelle': '5' });
    await ensuite.click(bouton('Calculer le plan'));
    expect(document.querySelector('details')!.open).toBe(true);
  });

  it('ouvre les réglages quand l’un d’eux est refusé, et sait remettre les défauts', async () => {
    const utilisateur = ouvrir();
    await allerASaisie(utilisateur);
    const reglages = document.querySelector('details')!;
    await remplir(utilisateur, { ...PLONGEE, 'GF bas': '85', 'GF haut': '70' });
    expect(reglages.open).toBe(false);
    await utilisateur.click(bouton('Calculer le plan'));
    expect(reglages.open).toBe(true);
    expect(page()).toContain(motif({ gfBas: 85, gfHaut: 70 }));

    await utilisateur.click(screen.getByRole('button', { name: /valeurs par défaut/, hidden: true }));
    expect(screen.getByLabelText('GF haut')).toHaveProperty('value', '80');
    expect(screen.getByLabelText('Limite de profondeur personnelle')).toHaveProperty('value', '40');
    await utilisateur.click(bouton('Calculer le plan'));
    await titre('20 m, 27 min');
  });

  it('refuse une durée trop courte sans rien afficher du plan', async () => {
    const utilisateur = ouvrir();
    await calculer(utilisateur, { ...PLONGEE, 'Profondeur max': '60', 'Durée max': '10' });
    expect(page()).toContain('Durée max trop courte');
    expect(screen.queryByRole('table')).toBeNull();
    // Changer la profondeur suffit à rendre ce refus périmé.
    await utilisateur.type(screen.getByLabelText('Profondeur max'), '{Backspace}');
    expect(page()).not.toContain('Durée max trop courte');
  });
});

describe('plan', () => {
  it('affiche exactement ce que rend le moteur', async () => {
    const utilisateur = ouvrir();
    await calculer(utilisateur, {
      ...PLONGEE,
      'Profondeur max': '42,5',
      'Durée max': '30',
      'Volume du bloc': '24',
      'Pression de départ': '230',
    });
    const plan = planOuEchec({ profondeur: 42.5, duree: 30, volumeBloc: 24, pressionDepart: 230 });
    await titre(`42,5 m, ${plan.dureeTotale} min`);
    expect(plan.statut).toBe('realisable');
    expect(page()).toContain(`Plongée de ${plan.dureeTotale} min, limitée par ta durée max de 30 min`);

    const lignes = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(lignes).toHaveLength(plan.etapes.length);
    lignes.forEach((ligne, i) => expect(ligne.textContent).toContain(`${plan.etapes[i]!.pressionFin} bar`));
    const paliers = lignes.filter((l) => l.className === 'palier').map((l) => l.querySelector('th')!.textContent);
    expect(paliers).toEqual(plan.paliers.map((p) => `Palier à ${p.profondeur}\u00a0m${p.duree} min`));

    for (const texte of [
      `Quitter le fond, depuis l’immersion${Math.round(plan.etapes[1]!.fin)} min ou ${plan.gaz.pressionQuitterFond} bar`,
      `Remontée (DTR) ${plan.dtr} min, retour en surface à ${plan.dureeTotale} min`,
      `En quittant le fond${plan.gaz.pressionFinFond} bar`,
      `Pour remonter à deux sur ce bloc${plan.gaz.minimumPartage} bar`,
      `Palier en plus possible, réserve intacte${plan.gaz.minutesPalierEnPlus} min`,
      `En surface${plan.gaz.pressionSurface} bar`,
      'Bühlmann ZHL-16C, GF 80/80',
      `version ${plan.reglages.version}`,
      MENTION_PERMANENTE,
      ...plan.alertes.map((a) => a.message),
    ]) {
      expect(page()).toContain(texte);
    }
  });

  it('montre l’essentiel, les alertes et chaque problème sans rien déplier', async () => {
    const utilisateur = ouvrir();
    await calculer(utilisateur, { ...PLONGEE, 'Profondeur max': '42', 'Durée max': '30' });
    const plan = planOuEchec({ profondeur: 42, duree: 30 });
    await titre(`42 m, ${plan.dureeTotale} min`);
    // Ce qui reste à l'écran quand tout est replié.
    for (const repli of document.querySelectorAll('details')) {
      expect(repli.open).toBe(false);
      for (const enfant of repli.querySelectorAll(':scope > :not(summary)')) enfant.remove();
    }
    const paliers = screen.getAllByRole('listitem').filter((li) => li.closest('.paliers'));
    expect(paliers.map((li) => li.querySelector('span')!.textContent)).toEqual(plan.paliers.map(detailPalier));
    for (const texte of [
      'limitée par ton gaz',
      `ou ${plan.gaz.pressionQuitterFond} bar`,
      `Remontée (DTR) ${plan.dtr} min, retour en surface à ${plan.dureeTotale} min`,
      MENTION_PERMANENTE,
      ...plan.alertes.map((a) => a.message),
      `${plan.gaz.minutesPalierEnPlus} min de palier en plus`,
      `Bühlmann ZHL-16C, GF 80/80, 10 m/min, version ${plan.reglages.version}`,
    ]) {
      expect(page()).toContain(texte);
    }
  });

  it('n’affiche aucun plan si même la plongée la plus courte manque de gaz', async () => {
    const utilisateur = ouvrir();
    await calculer(utilisateur, { ...PLONGEE, 'Profondeur max': '60', 'Durée max': '60' });
    expect(page()).toContain(motif({ profondeur: 60, duree: 60 }));
    expect(page()).toContain('respirer à deux sur ton bloc, 2 min au fond puis toute la remontée');
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('La plongée');
  });

  it('dit quand c’est la durée max qui limite', async () => {
    const utilisateur = ouvrir();
    await calculer(utilisateur, { ...PLONGEE, 'Volume du bloc': '30' });
    expect(page()).toContain('Plongée de 27 min, limitée par ta durée max de 27 min');
  });

  it('n’affiche ni alertes vides ni plans de secours', async () => {
    const utilisateur = ouvrir();
    await calculer(utilisateur, { ...PLONGEE, 'Volume du bloc': '30' });
    await titre('20 m, 27 min');
    expect(page()).not.toContain('Alertes');
    expect(page()).not.toMatch(/secours/i);
  });

  it('modifie une saisie, jusqu’à la plus profonde et la plus longue des plongées admises', async () => {
    const utilisateur = ouvrir();
    await calculer(utilisateur);
    await titre('20 m, 27 min');
    await utilisateur.click(bouton('Modifier la saisie'));
    await titre('La plongée');
    await remplir(utilisateur, { 'Profondeur max': '60', 'Durée max': '60', 'Volume du bloc': '30' });
    await utilisateur.click(bouton('Calculer le plan'));
    const plan = planOuEchec({ profondeur: 60, duree: 60, volumeBloc: 30 });
    await titre(`60 m, ${plan.dureeTotale} min`);
  });

  it('dit quand le plan n’a pas pu être enregistré', async () => {
    const utilisateur = ouvrir({ ...depotReel(), enregistrer: () => false });
    await calculer(utilisateur);
    await titre('20 m, 27 min');
    await utilisateur.click(bouton('Enregistrer'));
    expect(page()).toContain('Le plan n’est pas enregistré');
  });
});

describe('mes plans', () => {
  it('enregistre, retrouve après réouverture, puis repart d’une saisie vide avec les mêmes réglages', async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { storage: { persist } }));
    let utilisateur = ouvrir();
    await calculer(utilisateur, { ...PLONGEE, 'Consommation en surface': '17,5' });
    await titre('20 m, 27 min');
    await utilisateur.type(screen.getByLabelText('Nom du plan'), 'Donator');
    await utilisateur.click(bouton('Enregistrer'));
    await titre('Donator');
    expect(persist).toHaveBeenCalled();

    document.body.innerHTML = '';
    window.location.hash = '';
    utilisateur = ouvrir();
    await utilisateur.click(screen.getByRole('link', { name: 'Mes plans' }));
    await titre('Mes plans');
    await utilisateur.click(screen.getByRole('link', { name: /Donator/ }));
    await titre('Donator');
    expect(page()).toContain('17,5 L/min');

    await utilisateur.click(screen.getByRole('link', { name: 'Nouveau plan' }));
    await allerASaisie(utilisateur);
    expect(screen.getByLabelText('Profondeur max')).toHaveProperty('value', '');
    expect(screen.getByLabelText('Consommation en surface')).toHaveProperty('value', '17,5');
  });

  it('nomme le plan d’après la plongée si le nom est vide', async () => {
    const utilisateur = ouvrir();
    await calculer(utilisateur);
    await titre('20 m, 27 min');
    await utilisateur.click(bouton('Enregistrer'));
    await vi.waitFor(() => expect(window.location.hash).toMatch(/^#\/plans\//));
    expect(depotReel().lister().plans[0]!.nom).toBe('20 m, 27 min');
  });

  it('duplique les valeurs mais repose les questions', async () => {
    depotReel().enregistrer(planEnregistre({}, { profondeur: 18.5, gfBas: 40 }));
    window.location.hash = '#/plans/abc';
    const utilisateur = ouvrir();
    await utilisateur.click(bouton('Dupliquer'));
    await allerASaisie(utilisateur);
    expect(screen.getByLabelText('Profondeur max')).toHaveProperty('value', '18,5');
    expect(screen.getByLabelText('GF bas')).toHaveProperty('value', '40');
  });

  it('supprime après confirmation', async () => {
    depotReel().enregistrer(planEnregistre());
    window.location.hash = '#/plans/abc';
    const utilisateur = ouvrir();
    await utilisateur.click(bouton('Supprimer'));
    await utilisateur.click(bouton('Annuler'));
    expect(depotReel().lister().plans).toHaveLength(1);
    await utilisateur.click(bouton('Supprimer'));
    await utilisateur.click(bouton('Oui, supprimer'));
    await titre('Mes plans');
    expect(depotReel().lister().plans).toHaveLength(0);
    expect(page()).toContain('Aucun plan enregistré');
  });

  it('dit quand la suppression ou l’export échoue', async () => {
    depotReel().enregistrer(planEnregistre());
    window.location.hash = '#/plans/abc';
    const share = vi.fn(() => Promise.reject(new Error('refus')));
    const utilisateur = ouvrir({ ...depotReel(), supprimer: () => false });
    Object.assign(navigator, { canShare: () => true, share });
    await utilisateur.click(bouton('Exporter'));
    expect(await screen.findByText(/L’export a échoué/)).toBeTruthy();
    share.mockResolvedValueOnce(undefined as never);
    await utilisateur.click(bouton('Exporter'));
    await vi.waitFor(() => expect(page()).not.toContain('L’export a échoué'));
    await utilisateur.click(bouton('Supprimer'));
    await utilisateur.click(bouton('Oui, supprimer'));
    expect(page()).toContain('n’a pas pu être supprimé');
    Reflect.deleteProperty(navigator, 'canShare');
    Reflect.deleteProperty(navigator, 'share');
  });

  it('garde tel quel un plan d’une ancienne version, et le signale', async () => {
    const actuel = planEnregistre();
    // Avant la version 0.3.0, un plan avait aussi des plans de secours et leurs alertes.
    const alerte = { code: 'secours-gaz', message: 'Pas assez de gaz pour le plan de secours.' };
    const secours = { secours: [{ nom: '5 min plus long' }], alertes: [...actuel.plan.alertes, alerte] };
    const { limite: _limite, ...plan } = actuel.plan;
    const ancien = {
      ...actuel,
      plan: {
        ...plan,
        ...secours,
        statut: 'non-realisable' as const,
        gaz: { ...plan.gaz, barsManquants: 387, pressionQuitterFond: 587 },
        dtr: 99, dureeTotale: 119, reglages: { ...actuel.plan.reglages, version: '0.0.1' } },
    };
    // Avant la version 0.3.0, on saisissait un temps au fond.
    const { duree: _, ...saisie } = ancien.saisie;
    const texte = JSON.stringify({ ...ancien, saisie: { ...saisie, tempsFond: 20 } });
    window.localStorage.setItem('no-die-dive:plan:abc', texte);
    window.location.hash = '#/plans';
    const utilisateur = ouvrir();
    expect(page()).toContain('Fait avec une ancienne version');
    expect(page()).toContain('20 m, 119 min');
    expect(page()).toContain('Non réalisable');
    await utilisateur.click(screen.getByRole('link', { name: /Donator/ }));
    await titre(/Donator/);
    expect(page()).toContain('Plan fait avec la version 0.0.1');
    expect(page()).toContain('Non réalisable : il manque 387 bar au départ');
    expect(page()).not.toContain('587 bar');
    expect(page()).toContain('Remontée (DTR) 99 min');
    expect(page()).toContain('La durée compte maintenant toute la plongée');
    expect(depotReel().lister().plans[0]!.plan).toEqual({ ...ancien.plan, alertes: actuel.plan.alertes });
    expect(page()).not.toMatch(/secours/i);
    expect(window.localStorage.getItem('no-die-dive:plan:abc')).toBe(texte);
    // Dupliqué, il repart de sa durée totale, de l'immersion à la sortie de l'eau.
    await utilisateur.click(bouton('Dupliquer'));
    await allerASaisie(utilisateur);
    expect(screen.getByLabelText('Durée max')).toHaveProperty('value', '119');
  });

  it('signale les plans abîmés et le stockage refusé', async () => {
    window.localStorage.setItem('no-die-dive:plan:x', '{');
    window.location.hash = '#/plans/x';
    ouvrir();
    await titre('Mes plans');
    expect(page()).toContain('Plans abîmés, impossibles à afficher : 1.');
    document.body.innerHTML = '';
    ouvrir({ ...depotReel(), lister: () => ({ plans: [], illisibles: 0, accessible: false }) });
    expect(page()).toContain('Le navigateur refuse l’accès');
    expect(page()).not.toContain('Aucun plan enregistré');
  });
});

describe('sur chaque écran', () => {
  it('dit que l’appli est en test et si elle marche sans réseau', async () => {
    let resoudre!: (etat: 'indisponible') => void;
    ouvrir(depotReel(), new Promise((r) => (resoudre = r)));
    expect(screen.getByText(AVERTISSEMENT)).toBeTruthy();
    expect(page()).toContain('Téléchargement pour l’usage sans réseau');
    await act(async () => resoudre('indisponible'));
    expect(page()).toContain('Ne marchera pas sans réseau');
  });

  it('place le lecteur d’écran sur le titre', async () => {
    const utilisateur = ouvrir();
    await allerASaisie(utilisateur);
    expect(document.activeElement).toBe(await titre('La plongée'));
  });
});
