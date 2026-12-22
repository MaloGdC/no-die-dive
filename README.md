# No-die-dive

Planification de plongées à l'air, hors ligne, sur iPhone.

> **Ne pas utiliser pour plonger.** Le moteur de calcul est vérifié par des tests, mais l'appli n'a pas encore d'écrans et les vérifications humaines ne sont pas faites.

- `src/moteur` : le calcul de décompression et de gaz, sans dépendance. Point d'entrée : `planifier`.
- `tests` : tests unitaires et d'intégration, et plans de référence.
- `outils` : programmes qui produisent les plans de référence avec Subsurface et decotengu. Ils ne font pas partie de l'appli.
- [`docs/verification.md`](docs/verification.md) : ce qui a été vérifié, les écarts et les limites.

## Commandes

Node 22 ou plus récent.

```sh
npm ci
npm run typecheck
npm test                  # tous les tests
npm run test:couverture   # avec la couverture, 100 % exigés
npm audit                 # failles connues dans les dépendances
```
