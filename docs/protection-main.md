# Protéger `main`

À faire une fois, dans les réglages du répo. Ensuite, GitHub refuse de fusionner une PR tant que ses trois contrôles ne sont pas verts. Les noms des boutons viennent de la [documentation de GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository) et peuvent changer un peu.

1. Ouvrir les [Rulesets du répo](https://github.com/MaloGdC/no-die-dive/settings/rules), dans un navigateur et non dans l'appli GitHub. Toucher « New ruleset », puis « New branch ruleset ».
2. « Ruleset name » : `main`.
3. « Enforcement status » : passer de « Disabled » à **« Active »**. Sinon, rien n'est bloqué.
4. « Bypass list » : laisser vide, pour que la règle vaille aussi pour toi.
5. « Target branches » : « Add target », puis « Include default branch ».
6. Dans « Branch rules », laisser cochés « Restrict deletions » et « Block force pushes ». Cocher « Require a pull request before merging », avec 0 approbation, puis « Require status checks to pass ».
7. Sous ce dernier, « Add checks » : ajouter un par un `Tests et couverture`, `Appli dans WebKit et Chromium` et `Vulnérabilités`. Ne pas cocher « Require branches to be up to date ».
8. Tout en bas, « Create ».

Ne pas ajouter `Mise en ligne` ni `Version d'essai` : ils ne tournent pas sur une PR.

Si un contrôle change de nom dans `.github/workflows/ci.yml`, le changer aussi dans cette règle et dans `outils/essai.ts`. Sinon, plus aucune PR ne peut être fusionnée.
