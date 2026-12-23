/** Cours inventés : aucun vrai cours, ni extrait, ni titre, ne doit entrer dans ce répo public. */
export const CLE = 'github_pat_FAUSSE_cle_de_test';
export const ACCES = { repo: 'Quelquun/cours-prives', cle: CLE };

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

export const COURS_INVENTE = {
  'README.md': 'Ignoré',
  'cours/bio/01-animal-invente/cours.md': '# Le zorglub\n\nTexte du cours.\n\n![Un zorglub de profil](zorglub.jpg)',
  'cours/bio/01-animal-invente/qcm.json': JSON.stringify(QCM),
  'cours/bio/01-animal-invente/zorglub.jpg': 'octets',
};
