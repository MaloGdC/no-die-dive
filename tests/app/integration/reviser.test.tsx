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
    await utilisateur.click(await screen.findByRole('link', { name: /zorglub/ }));
    await titre('Le zorglub des sables');
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getByRole('img', { name: /zorglub/ }).getAttribute('src')).toContain('zorglub.png');

    await utilisateur.click(bouton('Faire le QCM'));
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
    expect(page()).toContain('À revoir : 1');
  });
});

describe('liste', () => {
  it('range les cours par matière et signale ceux qui sont mal formés', async () => {
    ouvrirReviser([
      COURS_INVENTE,
      { cle: 'bio/02-casse', texte: 'Sans titre', images: {} },
      { cle: 'ma-matiere/01-qcm', texte: '# QCM cassé', qcm: '{}', images: {} },
    ]);
    await titre('Réviser');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Exercices', 'Bio', 'Ma matiere']);
    expect(page()).toContain('impossibles à afficher : bio/02-casse.');
    expect(page()).toContain('QCM mal formé');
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
    const utilisateur = ouvrirReviser([cours], '#/reviser/qcm/bio/01-animal-invente');
    await screen.findByRole('img', { name: 'Un animal' });
    await utilisateur.click(screen.getByLabelText('Sept'));
    await utilisateur.click(bouton('Valider'));
    await utilisateur.click(bouton('Voir le résultat'));
    await titre('1 sur 1');
    expect(page()).toContain('Tout est juste');
  });

  it.each(['#/reviser/cours/bio/inconnu', '#/reviser/inconnu/exemple/zorglub'])(
    'revient à la liste pour une adresse inconnue : %s',
    async (adresse) => {
      ouvrirReviser(EXEMPLES, adresse);
      await titre('Réviser');
    },
  );
});
