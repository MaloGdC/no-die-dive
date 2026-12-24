// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import EXEMPLES from 'virtual:cours';
import { expect, it } from 'vitest';
import type { SourceCours } from '../../../src/app/cours/bibliotheque.ts';
import { ESPECES } from '../../coursInventes.ts';
import { bouton, depotReel, ouvrir, preparer, titre } from '../outils.tsx';

preparer();

function ouvrirJeu(sources: readonly SourceCours[], adresse = '#/jeux/especes') {
  window.location.hash = adresse;
  return ouvrir(depotReel(), Promise.resolve('pret'), undefined, sources);
}

const source = (especes: unknown): SourceCours => ({
  cle: 'bio/01-a',
  texte: '# Animaux',
  especes: JSON.stringify(especes),
  images: { 'a.webp': 'a', 'b.webp': 'b' },
});
const champ = () => screen.getByLabelText('Nom de l’espèce');
const statut = () => screen.getByRole('status').textContent!.replaceAll('\u00a0', ' ');

it('se joue du menu au résultat, et repropose l’espèce ratée', async () => {
  const utilisateur = ouvrirJeu(EXEMPLES, '#/jeux');
  await titre('Jeux');
  await utilisateur.click(screen.getByRole('link', { name: /Qui suis-je/ }));

  for (let i = 1; i <= 2; i++) {
    const h1 = await titre(`Qui suis-je ? ${i} sur 2`);
    if (i === 2) expect(document.activeElement).toBe(h1);
    expect(bouton('Valider')).toHaveProperty('disabled', true);
    // Rien ne trahit la réponse, pas même la description lue par un lecteur d'écran.
    expect(document.querySelector('main')!.textContent).not.toMatch(/zorglub|blipoton/i);
    const photos = screen.getAllByRole('img', { name: /espèce à trouver/ });
    if (photos.length === 2) {
      // L'auteur est cité tout de suite, mais le lien, qui nomme l'espèce, attend la réponse.
      expect(screen.getByText('Photo 2 : Jeanne Inventée, CC BY 4.0')).toBeTruthy();
      expect(screen.queryByRole('link', { name: /Jeanne Inventée/ })).toBeNull();
      await utilisateur.type(champ(), 'animal{Enter}');
      expect(statut()).toContain('Trop vague');
      await utilisateur.clear(champ());
      expect(statut()).toBe('');
      await utilisateur.type(champ(), 'Zorglub{Enter}');
      expect(statut()).toBe('Juste : Zorglub des sablesSept bras et des rayures bleues et jaunes.');
      expect(screen.getByRole('link', { name: /Jeanne Inventée/ }).getAttribute('href')).toBe(
        'https://example.org/photo-inventee',
      );
    } else {
      await utilisateur.type(champ(), 'zorglub');
      await utilisateur.click(bouton('Valider'));
      expect(statut()).toBe('Faux : Blipoton rouge');
    }
    expect(screen.queryByRole('button', { name: 'Comment la reconnaître ?' }) !== null).toBe(photos.length === 1);
    expect(champ().closest('fieldset')).toHaveProperty('disabled', true);
    expect(screen.queryByRole('button', { name: 'Je ne sais pas' })).toBeNull();
    await utilisateur.click(bouton(i === 1 ? 'Espèce suivante' : 'Voir le résultat'));
  }

  async function rateZorglub() {
    await utilisateur.click(bouton('Je ne sais pas'));
    expect(screen.queryByRole('region', { name: /^Fiche/ })).toBeNull();
    // Sans fiche, la phrase courte reste.
    expect(statut()).toBe('Faux : Zorglub des sablesSept bras et des rayures bleues et jaunes.');
  }

  await titre('1 sur 2');
  // Toutes les réponses, dans l'ordre joué : les justes sans détail, les ratées avec ce qui a été écrit.
  const lignes = screen.getAllByRole('listitem').map((li) => li.textContent!.replaceAll('\u00a0', ' '));
  expect(lignes.sort()).toEqual([
    'Faux : Blipoton rougeTa réponse : zorglubRouge, avec un museau pointu.',
    'Juste : Zorglub des sables',
  ]);
  await utilisateur.click(bouton('Recommencer'));
  await titre('Qui suis-je ? 1 sur 2');
  // L'ordre est tiré au sort : on passe le zorglub s'il sort en premier.
  const zorglubDabord = screen.getAllByRole('img', { name: /espèce à trouver/ }).length === 2;
  if (zorglubDabord) {
    await rateZorglub();
    await utilisateur.click(bouton('Espèce suivante'));
  }
  await utilisateur.click(bouton('Je ne sais pas'));
  expect(statut()).toBe('Faux : Blipoton rouge');
  const brique = bouton('Comment la reconnaître ?');
  expect(brique.textContent).toBe('?');
  expect(screen.queryByRole('region', { name: 'Fiche : Blipoton rouge' })).toBeNull();
  await utilisateur.click(brique);
  expect(brique.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByRole('region', { name: 'Fiche : Blipoton rouge' }).textContent).toBe(
    'Comment la reconnaîtreCorps rouge vif.Museau en pointe.Ses particularitésIl ronfle quand il dort.Il n’existe pas.',
  );
  // Elle ne reste pas ouverte pour l'espèce suivante.
  if (!zorglubDabord) {
    await utilisateur.click(bouton('Espèce suivante'));
    await titre('Qui suis-je ? 2 sur 2');
    await rateZorglub();
  }
  await utilisateur.click(bouton('Tous les jeux'));
  await titre('Jeux');
});

it('montre aussi les réponses justes, et « Je ne sais pas »', async () => {
  const utilisateur = ouvrirJeu([source({ format: 1, especes: [ESPECES.especes[0]] })]);
  await titre('Qui suis-je ? 1 sur 1');
  await utilisateur.type(champ(), 'glouglou{Enter}');
  await utilisateur.click(bouton('Voir le résultat'));
  await titre('1 sur 1');
  expect(screen.getByRole('listitem').textContent).toMatch(/^Juste.*Glouglou rouge$/);
  await utilisateur.click(bouton('Recommencer'));
  await titre('Qui suis-je ? 1 sur 1');
  await utilisateur.click(bouton('Je ne sais pas'));
  await utilisateur.click(bouton('Voir le résultat'));
  await titre('0 sur 1');
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(screen.getByText('Tu ne savais pas.')).toBeTruthy();
});

it('signale des espèces mal formées, sans proposer le jeu', async () => {
  ouvrirJeu([source({})]);
  await titre('Jeux');
  expect(screen.getByText(/espèces mal formées/).textContent).toContain('Animaux');
  expect(screen.queryByRole('link', { name: /Qui suis-je/ })).toBeNull();
});

it('ne reprend pas la série précédente quand le stock suffit', async () => {
  const especes = Array.from({ length: 20 }, (_, i) => ({ ...ESPECES.especes[0]!, id: `zig-${i}`, nom: `Zig ${i}` }));
  const utilisateur = ouvrirJeu([source({ format: 1, especes })]);
  const sorties = [new Set<string>(), new Set<string>()];
  for (const noms of sorties) {
    for (let i = 1; i <= 10; i++) {
      await titre(`Qui suis-je ? ${i} sur 10`);
      await utilisateur.click(bouton('Je ne sais pas'));
      noms.add(/Zig \d+/.exec(statut())![0]);
      await utilisateur.click(bouton(i < 10 ? 'Espèce suivante' : 'Voir le résultat'));
    }
    await utilisateur.click(bouton('Recommencer'));
  }
  expect(new Set([...sorties[0]!, ...sorties[1]!]).size).toBe(20);
});
