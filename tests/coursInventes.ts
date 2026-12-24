import type { SourceCours } from '../src/app/cours/bibliotheque.ts';

/** Cours inventés : aucun vrai cours, ni extrait, ni titre, ne doit entrer dans ce répo public. */
export const QCM = {
  format: 1,
  questions: [
    {
      id: 'q1',
      question: 'Combien de bras ?',
      choix: [
        { texte: 'Sept', juste: true },
        { texte: 'Huit', juste: false },
      ],
      explication: 'Il en a sept.',
    },
  ],
};

export const COURS_INVENTE: SourceCours = {
  cle: 'bio/01-animal-invente',
  texte: '# Le zorglub\n\nTexte du cours.\n\n![Un zorglub de profil](zorglub.jpg)',
  qcm: JSON.stringify(QCM),
  images: { 'zorglub.jpg': './assets/abc.jpg' },
};

export const ESPECES = {
  format: 1,
  especes: [
    {
      id: 'glouglou',
      nom: 'Glouglou rouge',
      acceptes: ['glouglou'],
      tropVagues: ['bestiole'],
      photos: ['a.webp', 'b.webp'],
      explication: 'Il est rouge.',
      fiche: { reconnaitre: ['Tout rouge.'], particularites: ['Il glougloute.'] },
    },
    { id: 'zig', nom: 'Zig', acceptes: [], tropVagues: [], photos: ['b.webp'] },
  ],
};
