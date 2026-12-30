# Cours et QCM

Les cours de l'onglet « Réviser », les QCM et les photos de l'onglet « Jeux » sont écrits dans un répo privé, `MaloGdC/dive-lessons`, et ajoutés à l'appli au moment de la mise en ligne. Il n'y a rien à configurer sur le téléphone.

**Ce répo-ci est public : aucun vrai cours, extrait ou titre ne doit y entrer**, même dans un test, un commit ou une PR. En revanche, une fois en ligne, les cours sont lisibles par toute personne qui ouvre l'appli.

## Format

Un dossier par cours, `cours/<matière>/<cours>/`, avec `bio` ou `n3` comme matière, en minuscules sans accent, chiffres et tirets. L'ordre d'affichage est celui des noms. `exemples/cours` contient des exemples inventés.

- `cours.md` : `# Titre` à la première ligne, puis du Markdown simple (`##`, `###`, paragraphes, listes sans sous-liste, citations, tableaux, images seules sur leur ligne, gras, italique). Le reste s'affiche comme du texte, HTML compris.
- `qcm.json`, facultatif : `{ "format": 1, "questions": [...] }`. Chaque question a `id`, `question`, `choix` (`texte` et `juste`), `explication`, et si besoin `image` avec `descriptionImage`. Une seule question mal formée retire tout le QCM : une correction fausse serait pire.
- `especes.json`, facultatif : les espèces du jeu « Qui suis-je ? », `{ "format": 1, "especes": [...] }`. Chaque espèce a `id`, `nom`, `acceptes` (les autres noms justes), `tropVagues` (l'appli demande alors de préciser, sans compter faux), `photos` (des images du même dossier) et si besoin `explication` (une phrase) et `fiche` (`reconnaitre` et `particularites`, deux listes de phrases que le bouton « ? » ouvre après une erreur). Une photo sous licence libre a une ligne dans `credits` (`photo`, `auteur`, `licence`, `source` en https), affichée sous les photos ; le lien vers la source, qui nomme l'espèce, n'apparaît qu'après la réponse. Majuscules, accents, article, « poisson » au début et petites fautes de frappe sont ignorés. Une seule espèce mal formée, ou une photo absente, retire toutes celles du cours. Le jeu mélange les espèces de tous les cours : tout le stock passe avant qu'une espèce réussie revienne, trois ratées au plus se glissent dans chaque série de dix, et la série précédente n'est pas reprise tant que le stock le permet.
- `support-01.webp`, `support-02.webp`… , facultatif : les pages du PDF d'origine, en images. Elles remplacent alors le texte de `cours.md`, qui ne sert plus qu'au titre. L'iPhone n'affiche que la première page d'un vrai PDF dans une appli de l'écran d'accueil.
- Images jpg, png ou webp. Tout fichier de plus de 1 Mo est ignoré. Toutes les images se téléchargent à l'installation : les garder légères. Une mise à jour ne retélécharge que les nouvelles.

## Construction

`outils/cours.ts` lit le dossier donné par la variable `COURS` et l'inclut dans l'appli. Sans elle, ce sont les exemples inventés : les tests, la CI des PR et le développement ne voient jamais les vrais cours.

Pour essayer de vrais cours en local : `COURS=../dive-lessons/cours npm run dev`.

## Mise en ligne

- Elle part à chaque fusion dans `main`, chaque nuit, ou à la demande : Actions, CI, « Run workflow » sur `main`. Une modification dans `dive-lessons` arrive donc en ligne au plus tard la nuit suivante.
- GitHub arrête le passage de nuit après 60 jours sans activité dans ce répo. Il se réactive dans l'onglet Actions.
- Seuls les jobs « Mise en ligne » et « Version d'essai » lisent les cours. Le second construit le code d'une PR de Claude, jamais d'un fork, et ce code ne tourne pas dans le job qui met en ligne. Leur journal est public : il ne cite aucun nom de cours, et les images y portent un nom tiré de leur contenu.
- La clé est le secret `COURS_CLE` de l'environnement `github-pages`, qui doit rester réservé à la branche `main`. C'est une clé GitHub à accès limité : le seul répo `dive-lessons`, `Contents` en lecture seule. La CI d'une PR, même venue d'un fork, ne peut pas la lire.
- Si la clé manque ou a expiré, la mise en ligne échoue et la version précédente reste en place.
