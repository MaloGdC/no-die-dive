import type { Cours } from './bibliotheque.ts';
import { lireCours } from './markdown.ts';

/** Un animal inventé : le code est public, aucun vrai cours n'y a sa place. */
const TEXTE = `# Le zorglub des sables

Cet animal n’existe pas. Il montre à quoi ressemblera un cours.

## Le reconnaître

- Il a **sept** bras.
- Il est rayé de bleu et de jaune.

## Où il vit

| Profondeur | Présence |
| --- | --- |
| 0 à 10 m | Rare |
| 10 à 20 m | Courant |

> Il ne pique pas, mais on ne le touche pas.`;

export const EXEMPLE: Cours = {
  cle: 'exemple/zorglub',
  matiere: 'exemple',
  ...lireCours(TEXTE)!,
  questions: [
    {
      id: 'bras',
      question: 'Combien de bras a le zorglub des sables ?',
      choix: [
        { texte: 'Cinq', juste: false },
        { texte: 'Sept', juste: true },
        { texte: 'Neuf', juste: false },
      ],
      explication: 'Il a sept bras.',
    },
    {
      id: 'couleurs',
      question: 'Quelles couleurs portent ses rayures ?',
      choix: [
        { texte: 'Bleu', juste: true },
        { texte: 'Jaune', juste: true },
        { texte: 'Rouge', juste: false },
      ],
      explication: 'Ses rayures sont bleues et jaunes. Il fallait cocher les deux.',
    },
    {
      id: 'profondeur',
      question: 'Où le croise-t-on le plus souvent ?',
      choix: [
        { texte: 'De 0 à 10 m', juste: false },
        { texte: 'De 10 à 20 m', juste: true },
      ],
      explication: 'Il est courant de 10 à 20 m, et rare au-dessus.',
    },
  ],
  qcmIllisible: false,
};
