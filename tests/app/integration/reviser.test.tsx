// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Bibliotheque, creerBibliotheque } from '../../../src/app/cours/bibliotheque.ts';
import { ACCES, CLE, COURS_INVENTE } from '../../coursInventes.ts';
import { fauxCaches, fauxGithub } from '../fauxGithub.ts';
import { type Utilisateur, bouton, depotReel, ouvrir, preparer, titre } from '../outils.tsx';

preparer();
beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:image');
  URL.revokeObjectURL = vi.fn();
});

const page = () => document.querySelector('main')!.textContent!.replaceAll('\u00a0', ' ');
const nouvelle = () => creerBibliotheque(() => window.localStorage, fauxCaches());

function ouvrirReviser(bibliotheque: Bibliotheque = nouvelle(), adresse = '#/reviser') {
  window.location.hash = adresse;
  return ouvrir(depotReel(), Promise.resolve('pret'), undefined, bibliotheque);
}

/** Un téléphone où les cours ont déjà été téléchargés. */
async function dejaConnecte(fichiers: Record<string, string> = COURS_INVENTE) {
  const github = fauxGithub(fichiers);
  const bibliotheque = nouvelle();
  await bibliotheque.mettreAJour(ACCES);
  return { bibliotheque, ...github };
}

async function saisirCle(utilisateur: Utilisateur, repo: string, cle: string) {
  await utilisateur.clear(screen.getByLabelText('Répo des cours'));
  await utilisateur.type(screen.getByLabelText('Répo des cours'), repo);
  await utilisateur.clear(screen.getByLabelText('Clé GitHub'));
  await utilisateur.type(screen.getByLabelText('Clé GitHub'), cle);
  await utilisateur.click(bouton('Télécharger les cours'));
}

describe('exemple, sans clé', () => {
  it('se lit, puis son QCM se corrige et repropose les questions ratées', async () => {
    const utilisateur = ouvrirReviser();
    await titre('Réviser');
    expect(screen.getByRole('link', { name: 'Réviser' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Nouveau plan' }).getAttribute('aria-current')).toBeNull();
    await utilisateur.click(await screen.findByRole('link', { name: /zorglub/ }));
    await titre('Le zorglub des sables');
    expect(screen.getByRole('table')).toBeTruthy();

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

describe('clé', () => {
  it('refuse une saisie mal écrite sans rien envoyer', async () => {
    const { fetch } = fauxGithub(COURS_INVENTE);
    const utilisateur = ouvrirReviser();
    await utilisateur.click(bouton('Ajouter ma clé'));
    await titre('Clé des cours');
    await saisirCle(utilisateur, 'sans-proprietaire', CLE);
    expect(screen.getByRole('alert').textContent).toContain('propriétaire/nom');
    await saisirCle(utilisateur, ACCES.repo, 'ghp_ancienne');
    expect(screen.getByRole('alert').textContent).toContain('github_pat_');
    expect(fetch).not.toHaveBeenCalled();
    await utilisateur.click(bouton('Retour'));
    await titre('Réviser');
  });

  it('télécharge les cours, puis les efface avec la clé', async () => {
    fauxGithub(COURS_INVENTE);
    const persist = vi.fn(async () => true);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { storage: { persist } }));
    const utilisateur = ouvrirReviser(undefined, '#/reviser/cle');
    await saisirCle(utilisateur, ACCES.repo, 'github_pat_mauvaise');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('GitHub refuse la clé'));
    await saisirCle(utilisateur, ` ${ACCES.repo} `, CLE);
    await titre('Réviser');
    expect(persist).toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Bio' })).toBeTruthy();
    expect(page()).not.toContain('sables');
    expect(page()).toMatch(/Cours mis à jour le/);

    await utilisateur.click(screen.getByRole('link', { name: /Le zorglub/ }));
    expect((await screen.findByRole('img', { name: 'Un zorglub de profil' })).getAttribute('src')).toBe('blob:image');
    await utilisateur.click(bouton('Tous les cours'));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:image');

    await utilisateur.click(bouton('Gérer la clé'));
    // La clé enregistrée n'est jamais réaffichée.
    expect(screen.getByLabelText('Clé GitHub')).toHaveProperty('value', '');
    await utilisateur.click(bouton('Effacer la clé et les cours'));
    await utilisateur.click(bouton('Annuler'));
    await utilisateur.click(bouton('Effacer la clé et les cours'));
    await utilisateur.click(bouton('Oui, effacer'));
    await titre('Réviser');
    expect(page()).toContain('Le zorglub des sables');
    expect(JSON.stringify(window.localStorage)).not.toContain(CLE);
  });

  it('dit quand l’effacement a échoué', async () => {
    const { bibliotheque } = await dejaConnecte();
    const utilisateur = ouvrirReviser({ ...bibliotheque, effacer: async () => false }, '#/reviser/cle');
    await utilisateur.click(bouton('Effacer la clé et les cours'));
    await utilisateur.click(bouton('Oui, effacer'));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Supprime aussi la clé sur GitHub'));
  });
});

describe('mise à jour', () => {
  it('sans réseau, garde les cours et le dit', async () => {
    const { bibliotheque } = await dejaConnecte();
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('hors ligne');
    });
    const utilisateur = ouvrirReviser(bibliotheque);
    await screen.findByRole('link', { name: /Le zorglub/ });
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Tu gardes les cours'));
    fauxGithub({ ...COURS_INVENTE, 'cours/ma-matiere/01-a/cours.md': '# Nouveau' });
    await utilisateur.click(bouton('Chercher les nouveautés'));
    await screen.findByRole('link', { name: /Nouveau$/ });
    expect(screen.getByRole('heading', { name: 'Ma matiere' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('');
  });

  it('signale une clé expirée, un cours et un QCM mal formés', async () => {
    const { bibliotheque } = await dejaConnecte({
      ...COURS_INVENTE,
      'cours/bio/02-casse/cours.md': 'Sans titre',
      'cours/bio/03-qcm/cours.md': '# QCM cassé',
      'cours/bio/03-qcm/qcm.json': '{}',
    });
    vi.stubGlobal('fetch', async () => new Response('', { status: 401 }));
    ouvrirReviser(bibliotheque);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('expiré'));
    expect(page()).toContain('impossibles à afficher : bio/02-casse');
    expect(page()).toContain('QCM mal formé');
  });

  it('affiche l’échec même si aucun cours n’est encore là', async () => {
    const { bibliotheque } = await dejaConnecte();
    vi.stubGlobal('fetch', async () => new Response('', { status: 500 }));
    ouvrirReviser({ ...bibliotheque, charger: async () => undefined });
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('GitHub a répondu par une erreur. Réessaie plus tard.'));
  });

  it('ne signale rien quand tout a été effacé pendant un téléchargement', async () => {
    const { bibliotheque, fetch } = await dejaConnecte();
    let repondre!: (r: Response) => void;
    fetch.mockImplementationOnce(() => new Promise((r) => (repondre = r)));
    const utilisateur = ouvrirReviser(bibliotheque, '#/reviser/cle');
    await waitFor(() => expect(fetch).toHaveBeenLastCalledWith(expect.stringContaining('trees'), expect.anything()));
    await waitFor(() => expect(repondre).toBeTruthy());
    await utilisateur.click(bouton('Effacer la clé et les cours'));
    await utilisateur.click(bouton('Oui, effacer'));
    await titre('Réviser');
    repondre(
      Response.json({ tree: [{ path: 'cours/bio/01-a/cours.md', sha: 'nouveau', size: 1 }], truncated: false }),
    );
    fetch.mockImplementation(async () => new Response('# Fantôme'));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(''));
    expect(screen.getByRole('alert').textContent).toBe('');
    expect(page()).not.toContain('Fantôme');
  });
});

describe('contenu', () => {
  it('affiche chaque sorte de bloc, et le HTML reste du texte', async () => {
    const { bibliotheque } = await dejaConnecte({
      'cours/bio/01-a/cours.md':
        '# Tout\n## Partie\n### Détail\n1. *un*\n\n- deux\n\n> Attention\n\n<img src=x>\n\n![Absente](absente.png)',
    });
    ouvrirReviser(bibliotheque, '#/reviser/cours/bio/01-a');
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
    const qcm = JSON.parse(COURS_INVENTE['cours/bio/01-animal-invente/qcm.json']);
    Object.assign(qcm.questions[0], { image: 'zorglub.jpg', descriptionImage: 'Un animal' });
    const { bibliotheque } = await dejaConnecte({
      ...COURS_INVENTE,
      'cours/bio/01-animal-invente/qcm.json': JSON.stringify(qcm),
    });
    const utilisateur = ouvrirReviser(bibliotheque, '#/reviser/qcm/bio/01-animal-invente');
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
      ouvrirReviser(undefined, adresse);
      await titre('Réviser');
    },
  );
});
