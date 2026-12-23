# Cours et QCM

La partie « Réviser » lit des cours rangés dans un répo GitHub privé. **Ce répo-ci est public : aucun vrai cours, extrait ou titre ne doit y entrer**, même dans un test, un commit ou une PR. Les exemples sont inventés.

## Format

Un dossier par cours, `cours/<matière>/<cours>/`, en minuscules sans accent, chiffres et tirets. L'ordre d'affichage est celui des noms.

- `cours.md` : `# Titre` à la première ligne, puis du Markdown simple (`##`, `###`, paragraphes, listes sans sous-liste, citations, tableaux, images seules sur leur ligne, gras, italique). Le reste s'affiche comme du texte, HTML compris.
- `qcm.json`, facultatif : `{ "format": 1, "questions": [...] }`. Chaque question a `id`, `question`, `choix` (`texte` et `juste`), `explication`, et si besoin `image` avec `descriptionImage`. Une seule question mal formée retire tout le QCM : une correction fausse serait pire.
- Images jpg, png ou webp. Tout fichier de plus de 1 Mo est ignoré.

## Clé et téléchargement

- L'appli n'accepte que les clés GitHub à accès limité (`github_pat_`). Il faut la limiter au répo des cours, avec `Contents` en lecture seule.
- La clé est dans le `localStorage` du téléphone, jamais dans le code, et ne part que vers `api.github.com`, seul autre site autorisé par la politique de sécurité (`outils/construction.ts`). Elle n'est jamais réaffichée.
- Tout autre site publié sur la même adresse `github.io` pourrait lire ce stockage : n'y publier que des sites de confiance.
- À chaque ouverture de « Réviser », l'appli demande la liste des fichiers et ne télécharge que ceux dont l'empreinte a changé. L'index s'écrit en dernier : un téléchargement coupé laisse les anciens cours intacts.
- Les cours sont dans un cache à part, `cours-no-die-dive`, que le service worker n'efface pas.
- « Effacer la clé et les cours » retire aussi les résultats de QCM. Révoquer la clé sur GitHub n'efface pas les cours déjà téléchargés.
