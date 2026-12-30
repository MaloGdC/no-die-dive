# No-die-dive

Planificateur de plongée pour iPhone. Répondre et documenter en français. Présentation et commandes : `README.md`.

## Façon de travailler

La méthode est dans `docs/METHODE-PLANNING.md`, le planning dans `docs/PLANNING.md`.

1. Lire la dernière entrée de `docs/JOURNAL.md` et l'objectif de la session en cours dans le planning.
2. Ne travailler que sur cette session. Une idée hors sujet, dont les idées de jeux, va dans le journal.
3. Une seule pull request par session, vers `main` (`develop` ne sert plus), avec l'objectif, le résultat des tests et la liste « À essayer ce soir ».
4. Ne jamais fusionner soi-même et ne pas commencer la session suivante avant la fusion.
5. Ne jamais changer un objectif, un seuil ou un test pour le faire passer.
6. Dire clairement ce qui n'a pas pu être vérifié dans le cloud.

Seules exceptions au point 4 : les attentes en parallèle décrites dans le planning.

## Règles du projet

- Dans le doute, toujours arrondir au plus sécuritaire. Les écrans affichent les valeurs du moteur telles quelles.
- L'appli ne dit jamais qu'une plongée est « sûre ». L'avertissement « Ne pas utiliser pour plonger » ne se retire que sur décision écrite dans le journal.
- Chaque fonctionnalité a des tests unitaires et d'intégration. La CI exige 100 % de couverture et bloque sur une faille élevée ou critique.
- Ce répo est public : aucun contenu ni titre de cours (voir `docs/cours.md`), ni nom, ni lieu de plongée, y compris dans une PR, un commit ou le journal.
- Fusionner dans `main` met l'appli en ligne.
- Ne jamais conseiller de supprimer l'appli de l'iPhone : les plans et le carnet seraient perdus.
