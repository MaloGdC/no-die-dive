# Méthode : un planning par sessions validées

Cette méthode transforme un cahier des charges en une suite de sessions courtes. Chaque session a un objectif vérifiable, et la suivante ne commence pas tant qu'il n'est pas rempli.

Elle convient à un projet mené seul avec Claude : Claude code le jour dans le cloud, vous testez le soir.

**Pour l'utiliser :** copiez ce fichier dans `docs/METHODE-PLANNING.md`, puis donnez à Claude la demande prête à l'emploi en bas de page.

## Les cinq principes

1. **On valide un résultat, pas un temps passé.** Une session finie sans objectif rempli n'est pas finie.
2. **Un objectif se constate.** Il contient un nombre, un test ou une action observable. « Améliorer l'IA » devient « 95 victoires sur 100 contre un joueur aléatoire ».
3. **Le plus incertain passe en premier.** Si une idée peut faire échouer le projet, on la teste avant de construire autour.
4. **Chaque étape peut être la dernière.** Elle finit par une question simple : est-ce qu'on continue ?
5. **Les seuils ne bougent pas pour arranger.** On peut changer un objectif, mais en écrivant pourquoi.

## Construire le planning

### 1. Lire le cahier des charges en cherchant ce qui coince

Avant de découper, relever :

- **les contradictions**, par exemple un exemple qui ne respecte pas sa propre limite ;
- **les dépendances à l'envers**, comme un test prévu avant que la fonction testée existe ;
- **les trous**, c'est-à-dire ce qui est cité mais jamais décrit ;
- **les décisions à prendre**, avec la session où chacune devient bloquante.

Corriger le cahier des charges tout de suite, ou noter la question avec sa date limite.

### 2. Poser les étapes

Compter 4 à 8 étapes, chacune avec :

- un résultat utilisable, même modeste ;
- une fourchette d'heures ;
- une condition « On continue si… ».

Ordre conseillé : mise en place, idée la plus risquée, cœur technique, version jouable ou utilisable, contenu, finitions, publication.

### 3. Découper en sessions

- **Taille :** 2 à 7 heures de votre temps. Au-delà, couper en deux.
- **Une session, un sujet.** Si le titre contient « et », vérifier qu'il ne cache pas deux sessions.
- **Session 0 :** dépôt Git, environnement cloud, tests automatiques. Son objectif est qu'une modification de Claude arrive testée jusqu'à votre machine.
- **Tests avec des utilisateurs :** ce sont des sessions à part entière, avec un nombre de personnes et une fiche à remplir.

### 4. Écrire l'objectif

| Trop vague | Vérifiable |
| --- | --- |
| Le moteur marche | 1 000 parties simulées sans plantage |
| C'est rapide | Moins de 5 secondes par réponse sur votre PC |
| Les gens aiment | 8 éléments sur 10 jugés utilisables par au moins 3 testeurs |
| La sauvegarde est faite | Quitter puis relancer redonne exactement le même état |

Trois questions pour contrôler un objectif :

1. Deux personnes différentes diraient-elles la même chose en le vérifiant ?
2. Peut-il échouer ? Sinon, il ne sert à rien.
3. Peut-on le vérifier avec ce qui existe à ce stade ?

### 5. Séparer le jour et le soir

Pour chaque session, écrire ce que Claude fait seul et ce que vous testez.

- **Claude, dans le cloud :** code, tests automatiques, simulations, documentation.
- **Vous, sur votre machine :** ce qui demande un logiciel absent du cloud, des mesures de vitesse réelles, un avis ou un compte personnel.

Si une session technique n'a rien à essayer le soir, ajouter un petit outil de test, comme une page simple ou une commande dans le terminal.

### 6. Vérifier le total

- La somme des sessions correspond à la fourchette de chaque étape.
- La somme des étapes correspond au total annoncé.
- Aucune session n'utilise quelque chose qui est construit plus tard.
- Toutes les fonctions du cahier des charges apparaissent dans une session, ou sont notées comme reportées.

## Faire vivre le planning

1. Claude ouvre une pull request par session, avec l'objectif, le résultat des tests et la liste « À essayer ce soir ».
2. Vous testez et vous notez vos remarques dans la pull request.
3. **Objectif rempli :** vous fusionnez, vous passez la session à « Validée », et la suivante peut commencer.
4. **Objectif manqué :** Claude corrige la même pull request.
5. **Deux fois le temps haut dépassé :** on s'arrête et on choisit entre simplifier le contenu et changer l'objectif, en notant pourquoi.

Après la première étape, comparer les heures prévues et réelles, puis corriger les estimations suivantes.

## Modèles à copier

### Une étape

```markdown
## Étape N : nom

X à Y heures.

| Session | Travail | Objectif à valider | Votre soirée | Heures | Statut |
| --- | --- | --- | --- | --- | --- |
| 0. Dépôt et cloud | Dépôt, environnement, tests automatiques | Une modification de Claude passe les tests et arrive sur votre PC | Fusionner et récupérer le dépôt | 1 | À faire |

**On continue si** condition observable.
```

Statuts : À faire, En cours, Validée.

### Le journal, `docs/JOURNAL.md`

```markdown
## Où on en est

- **Session en cours :**
- **Objectif :**
- **Temps passé au total :**

## Séances

### AAAA-MM-JJ, session N, X h

- Fait :
- Résultat mesuré :
- Objectif rempli : oui / non
- Prochaine action :

## Décisions

| Date | Décision | Raison |
| --- | --- | --- |

## Décisions à prendre

| Question | À trancher avant |
| --- | --- |
```

### Les consignes pour Claude, à ajouter dans `CLAUDE.md`

```markdown
## Façon de travailler

1. Lire la dernière entrée de `docs/JOURNAL.md` et l'objectif de la session en cours dans le planning.
2. Ne travailler que sur cette session. Une idée hors sujet va dans le journal.
3. Une seule pull request par session, avec l'objectif, le résultat des tests et la liste « À essayer ce soir ».
4. Ne jamais fusionner soi-même et ne pas commencer la session suivante avant la fusion.
5. Ne jamais changer un objectif, un seuil ou un test pour le faire passer.
6. Dire clairement ce qui n'a pas pu être vérifié dans le cloud.
```

## Demande prête à l'emploi

```text
Lis docs/METHODE-PLANNING.md, puis applique cette méthode à ce projet.

Cahier des charges : [lien ou fichier]
Mon temps disponible : [heures par semaine]
Ce que je dois faire sur ma machine : [logiciels, matériel, comptes]

1. Liste d'abord les contradictions, les trous et les dépendances à l'envers du cahier des charges.
2. Écris ensuite docs/PLANNING.md et docs/JOURNAL.md avec les modèles de la méthode.
3. Ajoute les consignes de travail à CLAUDE.md.
4. Vérifie les totaux d'heures et termine par les décisions que je dois prendre.

N'écris pas encore de code.
```
