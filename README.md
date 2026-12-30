# No-die-dive

Planification de plongées à l'air, hors ligne, sur iPhone.

> **Ne pas utiliser pour plonger.** L'appli est en test : le calcul est vérifié par des tests automatiques, mais les essais sur téléphone et les vérifications humaines ne sont pas faits.

- `src/moteur` : le calcul de décompression et de gaz, sans dépendance. Point d'entrée : `planifier`.
- `src/app` : les écrans (React). Ils affichent les valeurs du moteur sans les arrondir de nouveau.
- `src/app/cours` : les cours et QCM, ajoutés à la mise en ligne depuis un répo privé. Voir [`docs/cours.md`](docs/cours.md).
- `src/app/carnet` : le carnet de plongée. Il ne se sert pas du moteur et ne change pas les réglages des plans.
- `src/app/exercices` : les exercices de révision, inventés à chaque question.
- `src/horsligne` : le service worker, qui garde l'appli sur l'appareil.
- `tests` : tests unitaires et d'intégration, et plans de référence.
- `outils` : programmes qui produisent les plans de référence avec Subsurface et decotengu. Ils ne font pas partie de l'appli. `cours.ts` ajoute les cours à l'appli et `construction.ts` prépare le mode sans réseau.
- [`docs/PLANNING.md`](docs/PLANNING.md) : les sessions à venir. L’avancement est dans [`docs/JOURNAL.md`](docs/JOURNAL.md), la méthode dans [`docs/METHODE-PLANNING.md`](docs/METHODE-PLANNING.md).
- [`docs/verification.md`](docs/verification.md) : ce qui a été vérifié, les écarts et les limites.

## Installer sur iPhone

1. Ouvrir <https://malogdc.github.io/no-die-dive/> dans Safari.
2. Toucher Partager, puis « Sur l'écran d'accueil ».
3. Ouvrir l'appli une fois avec du réseau et attendre « Prête à marcher sans réseau ».

Les plans et le carnet restent sur le téléphone. Le carnet peut se sauvegarder dans un fichier, puis se réimporter. L'appli ne contacte aucun autre site. Une mise à jour arrive à l'ouverture ou au retour dans l'appli, s'il y a du réseau : elle s'applique seule tant que rien n'a été touché, sinon l'appli la propose.

Chaque fusion dans `main` met l'appli en ligne, si tous les contrôles de la CI passent. Une mise en ligne part aussi chaque nuit, pour les cours.

## Commandes

Node 22 ou plus récent.

```sh
npm ci
npm start                 # construit l'appli et l'ouvre dans le navigateur
npm run dev               # pour développer, sans mode hors ligne
npm run typecheck
npm test                  # tous les tests
npm run test:couverture   # avec la couverture, 100 % exigés
npm run test:navigateur   # l'appli dans WebKit et Chromium (npx playwright install)
npm audit                 # failles connues dans les dépendances
```
