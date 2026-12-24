// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import EXEMPLES from 'virtual:cours';
import { describe, expect, it } from 'vitest';
import type { SourceCours } from '../../../src/app/cours/bibliotheque.ts';
import { COURS_INVENTE, QCM } from '../../coursInventes.ts';
import { bouton, depotReel, ouvrir, preparer, titre } from '../outils.tsx';

preparer();

const page = () => document.querySelector('main')!.textContent!.replaceAll('\u00a0', ' ');

function ouvrirReviser(sources: readonly SourceCours[], adresse = '#/reviser') {
  window.location.hash = adresse;
  return ouvrir(depotReel(), Promise.resolve('pret'), undefined, sources);
}

describe('cours d’exemple', () => {
  it('se lit, puis son QCM se corrige et repropose les questions ratées', async () => {
    const utilisateur = ouvrirReviser(EXEMPLES);
    await titre('Réviser');
    expect(screen.getByRole('link', { name: 'Réviser' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Nouveau plan' }).getAttribute('aria-current')).toBeNull();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Biologie',
      'Plongée',
      'Exemple',
    ]);
    expect(screen.getAllByText('Pas encore de cours.')).toHaveLength(2);
    await utilisateur.click(await screen.findByRole('link', { name: /zorglub/ }));
    await titre('Le zorglub des sables');
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getByRole('img', { name: /zorglub/ }).getAttribute('src')).toContain('zorglub.png');

    await utilisateur.click(bouton('Tous les cours'));
    await utilisateur.click(await screen.findByRole('link', { name: /en PDF/ }));
    await titre('Un cours en PDF');
    expect(screen.queryByRole('article')).toBeNull();
    expect((await screen.findAllByRole('img', { name: /^Page/ })).map((i) => i.getAttribute('alt'))).toEqual([
      'Page 1 sur 2',
      'Page 2 sur 2',
    ]);
    await utilisateur.click(bouton('Agrandir les pages'));
    expect(bouton('Agrandir les pages').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('region').className).toContain('agrandi');
    await utilisateur.click(bouton('Tous les cours'));
    await utilisateur.click(await screen.findByRole('link', { name: /zorglub/ }));

    await utilisateur.click(await screen.findByRole('button', { name: 'Faire le QCM' }));
    expect(screen.getByRole('link', { name: 'Jeux' }).getAttribute('aria-current')).toBe('page');
    for (let i = 1; i <= 3; i++) {
      await titre(`Question ${i} sur 3`);
      expect(bouton('Valider')).toHaveProperty('disabled', true);
      const enonce = screen.getByRole('group').textContent!;
      if (enonce.includes('couleurs')) {
        // Une seule des deux bonnes réponses et une mauvaise : c'est faux.
        await utilisateur.click(screen.getByLabelText('Bleu'));
        await utilisateur.click(screen.getByLabelText('Rouge'));
        await utilisateur.click(bouton('Valider'));
        expect(screen.getByRole('status').textContent).toMatch(/^Faux/);
        expect(page()).toContain('BleuBonne réponse, cochée');
        expect(page()).toContain('JauneBonne réponse, oubliée');
        expect(page()).toContain('RougeMauvaise réponse');
      } else {
        const bonne = screen.getByLabelText(enonce.includes('bras') ? 'Sept' : 'De 10 à 20 m');
        const autre = screen.getByLabelText(enonce.includes('bras') ? 'Neuf' : 'De 0 à 10 m');
        await utilisateur.click(autre);
        await utilisateur.click(autre);
        await utilisateur.click(bonne);
        await utilisateur.click(bouton('Valider'));
        expect(screen.getByRole('status').textContent).toMatch(/^Juste/);
        expect(bonne.closest('fieldset')).toHaveProperty('disabled', true);
      }
      await utilisateur.click(bouton(i < 3 ? 'Question suivante' : 'Voir le résultat'));
    }

    const resultat = await titre('2 sur 3');
    expect(document.activeElement).toBe(resultat);
    expect(page()).toContain('Quelles couleurs portent ses rayures ?');

    // La question ratée revient en premier.
    await utilisateur.click(bouton('Recommencer'));
    await titre('Question 1 sur 3');
    expect(screen.getByRole('group').textContent).toContain('couleurs');

    await utilisateur.click(bouton('Revoir le cours'));
    await titre('Le zorglub des sables');
    await utilisateur.click(bouton('Tous les cours'));
    await titre('Réviser');
    await utilisateur.click(screen.getByRole('link', { name: 'Jeux' }));
    await titre('Jeux');
    expect(page()).toContain('À revoir : 1');
    await utilisateur.click(screen.getByRole('link', { name: /zorglub/ }));
    await titre('Question 1 sur 3');
    await utilisateur.click(bouton('Tous les jeux'));
    await titre('Jeux');
  });
});

describe('listes', () => {
  const SOURCES: SourceCours[] = [
    { cle: 'ma-matiere/01-qcm', texte: '# QCM cassé', qcm: '{}', images: {} },
    { cle: 'n3/01-gaz', texte: '# Sans QCM', images: { 'support-01.webp': 'a' } },
    COURS_INVENTE,
    { cle: 'bio/02-casse', texte: 'Sans titre', images: {} },
  ];
  const section = (nom: string) => within(screen.getByRole('region', { name: nom })).getAllByRole('listitem').map((l) => l.textContent);

  it('sépare la biologie et la plongée, et signale un cours mal formé', async () => {
    ouvrirReviser(SOURCES);
    await titre('Réviser');
    expect(section('Biologie')).toEqual(['Le zorglub']);
    expect(section('Plongée')).toEqual(['Sans QCM']);
    expect(section('Ma matiere')).toEqual(['QCM cassé']);
    expect(page()).toContain('impossibles à afficher : bio/02-casse.');
  });

  it('ne montre dans « Jeux » que les cours avec un QCM', async () => {
    ouvrirReviser(SOURCES, '#/jeux');
    await titre('Jeux');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'QCM : Biologie',
      'QCM : Ma matiere',
      'Exercices de plongée',
    ]);
    expect(section('QCM : Ma matiere')).toEqual(['QCM casséQCM mal formé, impossible à afficher']);
  });
});

describe('contenu', () => {
  it('affiche chaque sorte de bloc, et le HTML reste du texte', async () => {
    const texte =
      '# Tout\n## Partie\n### Détail\n1. *un*\n\n- deux\n\n> Attention\n\n<img src=x>\n\n![Absente](absente.png)';
    ouvrirReviser([{ cle: 'bio/01-a', texte, images: {} }], '#/reviser/cours/bio/01-a');
    await titre('Tout');
    const article = within(screen.getByRole('article'));
    expect(article.getAllByRole('list').map((l) => l.tagName)).toEqual(['OL', 'UL']);
    expect(article.getByText('un').tagName).toBe('EM');
    expect(article.getByText('Attention').tagName).toBe('BLOCKQUOTE');
    expect(article.getByText('<img src=x>').tagName).toBe('P');
    expect(article.getByRole('heading', { level: 3 }).textContent).toBe('Détail');
    expect(article.getByText('Image : Absente')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Faire le QCM' })).toBeNull();
  });

  it('montre l’image d’une question, et « Tout est juste » sans erreur', async () => {
    const question = { ...QCM.questions[0], image: 'zorglub.jpg', descriptionImage: 'Un animal' };
    const cours = { ...COURS_INVENTE, qcm: JSON.stringify({ format: 1, questions: [question] }) };
    const utilisateur = ouvrirReviser([cours], '#/jeux/qcm/bio/01-animal-invente');
    await screen.findByRole('img', { name: 'Un animal' });
    await utilisateur.click(screen.getByLabelText('Sept'));
    await utilisateur.click(bouton('Valider'));
    await utilisateur.click(bouton('Voir le résultat'));
    await titre('1 sur 1');
    expect(page()).toContain('Tout est juste');
  });

  it.each([
    ['#/reviser/cours/bio/inconnu', 'Réviser'],
    ['#/reviser/inconnu/exemple/zorglub', 'Réviser'],
    ['#/jeux/inconnu/bio/01-animal-invente', 'Jeux'],
  ])('revient à la liste pour une adresse sans contenu : %s', async (adresse, attendu) => {
    ouvrirReviser([...EXEMPLES, COURS_INVENTE], adresse);
    await titre(attendu);
  });
});
