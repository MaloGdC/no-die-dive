# Planning par sessions

Écrit le 30 décembre 2026 selon la [méthode](METHODE-PLANNING.md), à partir du [cahier des charges](https://claude.ai/artifact/QAp5pZBunmF7MYBNgmy7CH) validé le 22 décembre, de l'état réel du code et des décisions prises depuis. L'avancement se suit dans le [journal](JOURNAL.md).

- **Reste à faire :** 19 sessions, 39 à 59 heures.
- **À 5 heures par semaine :** 8 à 12 semaines, sans compter l'attente des 10 plongées d'essai.
- **Les heures sont les tiennes :** essais, relevés, relectures et fusions. Ce sont des estimations, à corriger après l'étape 1.

## Déjà construit

Tout ceci est en ligne et couvert par la CI : tests, 100 % de couverture, navigateurs, vulnérabilités. Les heures n'ont pas été notées.

| Partie | Ce qui est mesuré | Ce qui reste à vérifier |
| --- | --- | --- |
| Session 0 : dépôt, cloud, tests | Une modification passe la CI et arrive sur l'iPhone. **Validée** | CI bloquante : session 2 |
| Moteur Bühlmann à l'air | 1 698 profils comparés à Subsurface, 700 à decotengu ([détail](verification.md)) | Raffaello et moniteur : sessions 4 et 6 |
| Écrans du plan, mode sans réseau | Parcours complet dans WebKit et Chromium | Vrai iPhone : session 5 |
| Carnet de plongée | Saisie, consommation, sauvegarde et réimport testés | Vrai iPhone : session 5 |
| Cours, QCM et jeu de reconnaissance | Format contrôlé automatiquement | Relecture humaine : session 17 |
| Exercices N3 | Énoncés et corrections testés | Calcul à la main : session 18 |

## Ce qui coince dans le cahier des charges

Les chiffres viennent du moteur actuel, avec les réglages par défaut (GF 80/80, 20 L/min, réserve de 50 bar, partage à 3 fois la consommation).

### Contradictions

| N° | Constat | Suite |
| --- | --- | --- |
| C1 | La liste s'appelle « Tests à réussir **avant** de plonger avec » et compte 7 étapes, mais l'avertissement « Ne pas utiliser pour plonger » disparaît après la 4e. La comparaison avec le Raffaello et la relecture par un moniteur ne le retiennent pas. | Décision D3 |
| C2 | La relecture demande un plan à 60 m. Avec un bloc de 20 L à 200 bar ou moins, 5 min à 60 m est « non réalisable » : il manque 30 bar à 20 L, 130 bar à 15 L. À 10 min, le plan est refusé quel que soit le bloc, car un plan de secours dépasse 60 min de remontée. | Décision D4 |
| C3 | Le « RGBM approché » équivaut à GF 100/100 pour une première plongée. Il serait donc **moins prudent** que le réglage par défaut : à 40 m pendant 20 min, 15 min de remontée au lieu de 26. Cela contredit la règle « dans le doute, le plus sécuritaire » et la borne de 85 du GF haut. | Décision D6 |
| C4 | « Plus profond ou plus long ne donne jamais une DTR plus courte », mais les tests admettent un recul de 8 s. L'écart est expliqué dans `verification.md`, sans avoir été validé. | Décision D5 |
| C5 | L'alerte à 1,4 bar est annoncée vers 57 m. Le moteur la déclenche dès 56,4 m, du côté prudent. | Texte à corriger, le moteur est bon |

### Dépendances à l'envers

| N° | Constat | Suite |
| --- | --- | --- |
| I1 | La période d'essai, « avant de plonger avec », demande 10 plongées. | Elle devient un suivi après l'étape 2 : session 19 |
| I2 | La comparaison avec le Raffaello porte sur des temps sans palier que l'appli n'affiche nulle part. Elle refuse aussi 9 m, et plus de 60 min au fond alors que la limite est de 108 min à 12 m. | Session 3 avant la session 4 |
| I3 | Les essais se font le soir sur iPhone, mais seule la branche `main` y arrive. Une PR ne peut donc pas être essayée avant sa fusion. | Session 1, décision D2 |
| I4 | L'essai « deux semaines sans ouverture » ne tient pas dans une session. | Commence le jour où la session 1 est validée |

### Trous

| N° | Constat | Suite |
| --- | --- | --- |
| T1 | Successives : rien ne dit d'où vient la plongée précédente, ni l'intervalle minimal, ni le nombre de plongées. Le carnet note une profondeur max et une durée, pas un profil. | Décision D7 |
| T2 | RGBM : certaines constantes de Wienke ne sont données que par plages, et une équation a été lue de deux façons. | Session 7 |
| T3 | Nitrox : pas de mélanges admis, ni de ppO2 maximale choisie, ni de seuil d'exposition à l'oxygène. | Décision D8 |
| T4 | Raffaello : ses temps comptent sans doute la descente, ceux de l'appli non. Et son mode PLAN demande une durée absente des manuels lus. | Session 4 |
| T5 | Le refus à 1,6 bar ne peut pas se déclencher à l'air jusqu'à 60 m. Il ne sera vraiment éprouvé qu'avec le nitrox. | Session 13 |
| T6 | « Lisible en plein soleil » n'a pas de critère. | Fixé en session 5 : lire les paliers à bout de bras, dehors |
| T7 | Le carnet, les cours et les jeux ne sont pas dans le cahier des charges. Ils ont leur propre [plan](https://claude.ai/artifact/5mVgLDeuqzBt3AP23th5Av), dont la partie « clé dans l'appli » est dépassée. | Suivis ici |
| T8 | La CI doit bloquer, mais aucune protection n'est active sur `main` : rien n'empêche de fusionner une PR en échec. | Session 2 |

## Étape 1 : boucle de travail

3 à 4 heures.

| Session | Travail de Claude | Objectif à valider | Ta soirée | Heures | Statut |
| --- | --- | --- | --- | --- | --- |
| 1. Version d'essai | Une seconde adresse pour essayer une PR avant sa fusion, avec des données séparées et sans les cours privés | Une PR non fusionnée s'ouvre sur ton iPhone, et tes vrais plans et ton carnet sont inchangés | Ouvrir l'adresse d'essai, y créer un plan, vérifier qu'il n'est pas dans la vraie appli | 2 à 3 | À faire |
| 2. CI bloquante | Une PR volontairement en échec, la marche à suivre, le tri des mises à jour de dépendances en attente | GitHub refuse la fusion de la PR en échec | Activer la protection de `main` dans les réglages, puis essayer de fusionner | 1 | À faire |

**On continue si** une PR peut être essayée sur l'iPhone avant sa fusion, et si une PR en échec ne peut pas être fusionnée.

## Étape 2 : confiance dans le calcul

8 à 13 heures. C'est le plus risqué : si le moniteur ou le Raffaello contredit le moteur, le reste ne sert à rien.

| Session | Travail de Claude | Objectif à valider | Ta soirée | Heures | Statut |
| --- | --- | --- | --- | --- | --- |
| 3. Temps max sans palier | L'afficher dès la profondeur saisie, et un tableau de 9 à 48 m | Jusqu'à 65 min, 1 min d'écart au plus avec Subsurface ; au-delà, jamais plus long que lui de plus de 1 min | Essayer 5 profondeurs et dire si l'affichage est clair | 2 à 3 | À faire |
| 4. Comparaison avec le Raffaello | Une fiche de relevé, puis le calcul des écarts, descente comprise | 14 temps relevés sur 14, de 9 à 48 m, à l'air en SF0, et la liste des profondeurs où l'ordinateur est plus strict | Relever les 14 temps, photographier la durée demandée par PLAN | 2 à 3 | À faire |
| 5. Essai sur iPhone | Une fiche de 8 essais, puis les corrections | 8 essais réussis sur 8 : mode avion, redémarrage, 14 jours sans ouverture, lecture au soleil, plan enregistré, date du carnet, sauvegarde du carnet, réimport | Remplir la fiche, dehors pour la lecture au soleil | 2 à 3 | À faire |
| 6. Relecture par un moniteur | 5 plans types imprimables, dont 40 m et 60 m, avec une fiche d'avis | 1 moniteur, 5 plans relus sur 5, aucun point jugé dangereux sans correction | Lui montrer les plans et noter ses remarques | 2 à 4 | À faire |

**On continue si** les sessions 3 à 6 sont validées et si aucun écart avec le Raffaello ne reste inexpliqué. La décision D3 dit alors si l'avertissement disparaît.

## Étape 3 : plongées successives

12 à 19 heures. La faisabilité du RGBM passe d'abord : si elle échoue, les sessions 10 et 11 tombent et les successives sortent en Bühlmann seul.

| Session | Travail de Claude | Objectif à valider | Ta soirée | Heures | Statut |
| --- | --- | --- | --- | --- | --- |
| 7. Faisabilité du RGBM | Relire l'article original, écrire chaque équation avec sa page, lister les constantes manquantes | Chaque équation et chaque constante a une source ou est marquée « choix », et 3 exemples calculés à la main donnent le même résultat à 1 % près qu'un script | Refaire un exemple, ajouter tes recherches, dire oui ou non | 2 à 4 | À faire |
| 8. Moteur des successives | Azote résiduel en Bühlmann, avec une petite page d'essai | 200 paires de plongées comparées à Subsurface : 1 min d'écart au plus par palier, 2 min sur la DTR, aucun palier manquant | Calculer 3 paires et vérifier qu'un intervalle plus long ne rallonge jamais les paliers | 2 à 3 | À faire |
| 9. Écran de la plongée précédente | Saisir la plongée précédente et l'intervalle, à la place du refus sous 12 h | 3 plongées successives planifiées sur iPhone, et un refus dès qu'une donnée manque | Planifier une journée à deux plongées | 2 à 3 | À faire |
| 10. Moteur RGBM approché | Les facteurs de la session 7 | Facteurs à 1 : mêmes paliers que Bühlmann au même GF. Sur les 200 paires, jamais une DTR plus courte que sans les facteurs | Lire le tableau des écarts entre les deux algorithmes | 2 à 3 | À faire |
| 11. Choix de l'algorithme | Le choix dans les réglages, le nom affiché partout | Le nom de l'algorithme figure sur le plan, dans « Mes plans » et dans l'export, et les anciens plans ne changent pas | Faire le même plan avec les deux et les reconnaître sans aide | 2 à 3 | À faire |
| 12. Relecture des successives | 3 journées types imprimables, avec une fiche d'avis | 1 moniteur, 3 journées relues sur 3, aucun point jugé dangereux sans correction | Lui montrer les journées types | 2 à 3 | À faire |

**On continue si** une journée à deux plongées se planifie sur l'iPhone et si le moniteur n'y voit rien de dangereux.

## Étape 4 : nitrox

8 à 12 heures.

| Session | Travail de Claude | Objectif à valider | Ta soirée | Heures | Statut |
| --- | --- | --- | --- | --- | --- |
| 13. Moteur nitrox | Mélange variable, profondeur maximale selon la ppO2 | 200 profils comparés à Subsurface aux seuils du cahier des charges, et le refus à 1,6 bar se déclenche juste au-delà du seuil | Vérifier 3 profondeurs maximales à la main | 2 à 3 | À faire |
| 14. Exposition à l'oxygène | Le suivi de l'exposition, avec ses sources | 10 profils à moins de 1 point de pourcentage d'une référence publiée | Lire les sources et les seuils retenus | 2 à 3 | À faire |
| 15. Écrans nitrox | Saisie du mélange analysé, alertes, rappel de vérifier l'analyse | Un plan à l'air est identique avant et après, et un mélange absent bloque le calcul | Planifier la même plongée à l'air puis au nitrox | 2 à 3 | À faire |
| 16. Relecture du nitrox | 3 plans types imprimables, avec une fiche d'avis | 1 moniteur, 3 plans relus sur 3, aucun point jugé dangereux sans correction | Lui montrer les plans | 2 à 3 | À faire |

**On continue si** les plans à l'air n'ont pas changé et si le moniteur n'y voit rien de dangereux.

## Étape 5 : révision du N3

5 à 7 heures. Elle ne dépend d'aucune autre étape après la première : elle peut passer avant l'étape 2 si l'examen approche (décision D9).

| Session | Travail de Claude | Objectif à valider | Ta soirée | Heures | Statut |
| --- | --- | --- | --- | --- | --- |
| 17. Relecture des QCM | Corriger ce que tu signales, remplacer les pages des PDF corrigés | 127 questions relues sur 127 (74 de N3, 53 de bio), aucune réponse contestée restante, et les 3 points signalés dans les PDF de N3 corrigés | Répondre aux QCM et noter les questions douteuses | 3 à 4 | À faire |
| 18. Exercices contrôlés à la main | Corriger les énoncés ambigus | 10 exercices faits sur papier sur 10 donnent la réponse de l'appli, à l'arrondi près | Faire les 10 exercices | 2 à 3 | À faire |

**On continue si** tu t'en sers vraiment pour réviser : au moins 3 fois en deux semaines.

## Étape 6 : période d'essai

3 à 4 heures, réparties sur 10 plongées.

| Session | Travail de Claude | Objectif à valider | Ta soirée | Heures | Statut |
| --- | --- | --- | --- | --- | --- |
| 19. Bilan de 10 plongées | Une fiche par plongée, puis le bilan | 10 plongées sur 10 planifiées aussi avec ta méthode habituelle, le plan le plus prudent retenu, et chaque cas où l'appli était la moins prudente expliqué | Faire les deux plans avant chaque plongée | 3 à 4 | À faire |

**On continue si** aucun écart ne reste inexpliqué. C'est la fin du cahier des charges actuel.

## Deux attentes en parallèle

La méthode interdit de commencer une session avant la validation de la précédente. Deux objectifs dépendent du calendrier, pas du travail. Ils avancent donc à côté, sans bloquer les autres sessions :

- **Les 14 jours sans ouverture** de la session 5 : ils portent sur la vraie appli, à ne pas ouvrir pendant ce temps. L'adresse d'essai reste utilisable.
- **Les 10 plongées** de la session 19 : elles commencent après l'étape 2, si la décision D3 l'autorise. Avant l'étape 3, l'appli refuse toute plongée à moins de 12 h de la précédente, donc seule la première de la journée compte.

## Reporté

- **Dans le cahier des charges, « selon le besoin » :** altitude, profils à plusieurs niveaux, comparaison avec les tables MN90.
- **Hors v1, sans date :** eau douce, gaz de déco, trimix, suivi pendant la plongée.
- **Proposé, sans réponse :** curseur « et si ? », fiche épurée à recopier, sauvegarde et réimport de tous les plans (aujourd'hui, un plan s'exporte en texte mais ne se réimporte pas).
- **À décrire par toi :** les autres jeux.
- **Écarté pour l'instant :** le lien entre le carnet et la planification, sauf si la décision D7 le demande.

## Vérification des totaux

| Étape | Sessions | Heures |
| --- | --- | --- |
| 1. Boucle de travail | 1 et 2 | 3 à 4 |
| 2. Confiance dans le calcul | 3 à 6 | 8 à 13 |
| 3. Plongées successives | 7 à 12 | 12 à 19 |
| 4. Nitrox | 13 à 16 | 8 à 12 |
| 5. Révision du N3 | 17 et 18 | 5 à 7 |
| 6. Période d'essai | 19 | 3 à 4 |
| **Total** | **19** | **39 à 59** |

La session 2 dure 1 heure, sous les 2 heures conseillées : elle reste seule parce qu'elle a son propre sujet.

## Décisions à prendre

Aucune n'est prise à ta place. « Conseil » est l'avis de Claude.

| N° | Question | Conseil | À trancher avant |
| --- | --- | --- | --- |
| D1 | Qui fusionne ? Ta méthode dit « jamais Claude », mais le 23 décembre tu l'avais autorisé à fusionner dans `develop`. | Toi, une PR par session, directement vers `main`. D'ici ta réponse, Claude ne fusionne rien. | Session 1 |
| D2 | Une adresse d'essai, ou fusionner puis essayer ? | L'adresse d'essai. Sinon la session 1 disparaît, et un défaut se découvre dans la vraie appli. | Session 1 |
| D3 | Quand retirer « Ne pas utiliser pour plonger » ? | Après la relecture du moniteur, pas après l'étape « téléphone ». | Fin de l'étape 2 |
| D4 | Quel plan à 60 m montrer au moniteur ? | 5 min avec 24 L à 200 bar, plus un plan refusé, pour qu'il juge aussi les règles de gaz. | Session 6 |
| D5 | Accepter le recul de 8 s de la DTR ? | Oui : même durée de palier, seul le trajet change. | Session 6 |
| D6 | Que faire si le RGBM approché est moins prudent que Bühlmann à tes GF ? | Appliquer ses facteurs à tes GF, au lieu de 100/100. | Session 7 |
| D7 | D'où vient la plongée précédente ? | Une saisie à la main, comptée en profil carré, donc du côté prudent. Le carnet plus tard. | Session 8 |
| D8 | Quels mélanges et quelle ppO2 maximale en nitrox ? | À voir avec le moniteur de la session 6. | Session 13 |
| D9 | Quand passes-tu le N3 ? | Si c'est dans moins de 3 mois, l'étape 5 passe juste après l'étape 1. | Session 3 |
