# Planning par sessions

Écrit le 30 décembre 2026 selon la [méthode](METHODE-PLANNING.md), à partir du [cahier des charges, version 1](https://claude.ai/artifact/QAp5pZBunmF7MYBNgmy7CH), de l'état réel du code et des décisions prises depuis. Depuis, la [version 2](https://claude.ai/artifact/9i1PnpfuAvnURJAsPgecf6), validée le 30 décembre 2026, remplace la première et fait foi. L'avancement se suit dans le [journal](JOURNAL.md).

- **Reste à faire :** 25 sessions sur 27, 52 à 80 heures sur 55 à 84.
- **À 5 heures par semaine :** 11 à 17 semaines, sans compter les nouveaux cours ni l'attente des 10 plongées d'essai.
- **Les heures sont les tiennes :** essais, relevés, relectures et fusions. Ce sont des estimations, à corriger après l'étape 1.

## Déjà construit

Tout ceci est en ligne et couvert par la CI : tests, 100 % de couverture, navigateurs, vulnérabilités. Les heures n'ont pas été notées.

| Partie | Ce qui est mesuré | Ce qui reste à vérifier |
| --- | --- | --- |
| Session 0 : dépôt, cloud, tests | Une modification passe la CI et arrive sur l'iPhone. **Validée** | Rien |
| Moteur Bühlmann à l'air | 2 578 profils comparés à Subsurface, 700 à decotengu ([détail](verification.md)) | Raffaello et moniteur : sessions 4 et 6 |
| Écrans du plan, mode sans réseau | Parcours complet dans WebKit et Chromium | Vrai iPhone : session 5 |
| Carnet de plongée | Saisie, consommation, sauvegarde et réimport testés | Vrai iPhone : session 5 |
| Cours, QCM et jeu de reconnaissance | Format contrôlé automatiquement | Relecture humaine : session 12 |
| Exercices N3 | Énoncés et corrections testés | Calcul à la main : session 13 |

## Ce qui coinçait dans la version 1 du cahier des charges

La version 2 corrige ces points ou les laisse dans les [décisions à prendre](#décisions-à-prendre).

Les chiffres viennent du moteur actuel, avec les réglages par défaut (GF 80/80, 20 L/min, réserve de 50 bar, partage à 3 fois la consommation).

### Contradictions

| N° | Constat | Suite |
| --- | --- | --- |
| C1 | La liste s'appelle « Tests à réussir **avant** de plonger avec » et compte 7 étapes, mais l'avertissement « Ne pas utiliser pour plonger » disparaît après la 4e. La comparaison avec le Raffaello et la relecture par un moniteur ne le retiennent pas. | Décision D3 |
| C2 | La relecture demande un plan à 60 m. Avec un bloc de 20 L à 200 bar ou moins, 22 min à 60 m, dont 5 au fond, est « non réalisable » : il manque 30 bar à 20 L, 130 bar à 15 L. Plus la plongée est longue, plus il manque de gaz. | Décision D4 |
| C3 | Le « RGBM approché » équivaut à GF 100/100 pour une première plongée. Il serait donc **moins prudent** que le réglage par défaut : à 40 m pendant 20 min, 15 min de remontée au lieu de 26. Cela contredit la règle « dans le doute, le plus sécuritaire » et la borne de 85 du GF haut. | Décision D6 |
| C4 | « Plus profond ou plus long ne donne jamais une DTR plus courte », mais les tests admettent un recul de 8 s. L'écart est expliqué dans `verification.md`, sans avoir été validé. | Décision D5 |
| C5 | L'alerte à 1,4 bar est annoncée vers 57 m. Le moteur la déclenche dès 56,4 m, du côté prudent. | Texte à corriger, le moteur est bon |

### Dépendances à l'envers

| N° | Constat | Suite |
| --- | --- | --- |
| I1 | La période d'essai, « avant de plonger avec », demande 10 plongées. | Elle devient un suivi après l'étape 2 : session 27 |
| I2 | La comparaison avec le Raffaello porte sur des temps sans palier que l'appli n'affiche nulle part. Elle refuse aussi 9 m, et plus de 60 min alors qu'à 12 m on peut quitter le fond à 109 min. | Session 3 avant la session 4 |
| I3 | Les essais se font le soir sur iPhone, mais seule la branche `main` y arrive. Une PR ne peut donc pas être essayée avant sa fusion. | Session 1, décision D2 |
| I4 | L'essai « deux semaines sans ouverture » ne tient pas dans une session. | Commence le jour où la session 1 est validée |

### Trous

| N° | Constat | Suite |
| --- | --- | --- |
| T1 | Successives : rien ne dit d'où vient la plongée précédente, ni l'intervalle minimal, ni le nombre de plongées. Le carnet note une profondeur max et une durée, pas un profil. | Décision D7 |
| T2 | RGBM : certaines constantes de Wienke ne sont données que par plages, et une équation a été lue de deux façons. | Session 17 |
| T3 | Nitrox : pas de mélanges admis, ni de ppO2 maximale choisie, ni de seuil d'exposition à l'oxygène. | Décision D8 |
| T4 | Raffaello : ses temps comptent sans doute la descente mais pas la remontée, comme la colonne « Quitter le fond » du tableau de l'appli. Et son mode PLAN demande une durée absente des manuels lus. | Session 4 |
| T5 | Le refus à 1,6 bar ne peut pas se déclencher à l'air jusqu'à 60 m. Il ne sera vraiment éprouvé qu'avec le nitrox. | Session 23 |
| T6 | « Lisible en plein soleil » n'a pas de critère. | Fixé en session 5 : lire les paliers à bout de bras, dehors |
| T7 | Le carnet, les cours et les jeux ne sont pas dans le cahier des charges. Ils ont leur propre [plan](https://claude.ai/artifact/5mVgLDeuqzBt3AP23th5Av), dont la partie « clé dans l'appli » est dépassée. | Suivis ici |
| T8 | La CI doit bloquer, mais aucune protection n'était active sur `main`. | Fait en session 2 : [règle](protection-main.md) |

## Étape 1 : essayer sans risque

3 à 4 heures.

**Le problème :** aujourd'hui, une nouveauté n'arrive sur ton iPhone qu'une fois fusionnée, donc déjà dans la vraie appli. Tu ne peux pas l'essayer avant de l'accepter. Et GitHub te laisse fusionner même quand les tests échouent.

**Après cette étape :** tu ouvres une seconde adresse, « No-die-dive essai », pour tester la nouveauté du jour. Si elle te plaît, tu fusionnes et elle arrive dans la vraie appli. Sinon, rien n'a changé pour toi. Et si un test échoue, le bouton de fusion est bloqué.

| Session | Travail de Claude | Objectif à valider | Ta soirée | Heures | Statut |
| --- | --- | --- | --- | --- | --- |
| 1. Version d'essai | La seconde adresse, avec ses propres plans et son propre carnet, et les cours pour essayer les jeux | Une nouveauté pas encore fusionnée s'ouvre sur ton iPhone à l'adresse d'essai. Un plan créé là n'apparaît pas dans la vraie appli, où tes plans et ton carnet sont intacts | Ouvrir l'adresse d'essai, y créer un plan, puis regarder « Mes plans » dans la vraie appli | 2 à 3 | Validée |
| 2. Fusion bloquée si un test échoue | Une PR ratée exprès, la marche à suivre, le tri des mises à jour de dépendances en attente | GitHub refuse de fusionner la PR ratée exprès | Activer la protection de `main` en suivant la marche à suivre, puis essayer de fusionner | 1 | Validée |

**On continue si** ces deux essais réussissent.

## Étape 2 : confiance dans le calcul

8 à 13 heures. C'est le plus risqué : si le moniteur ou le Raffaello contredit le moteur, le reste ne sert à rien.

| Session | Travail de Claude | Objectif à valider | Ta soirée | Heures | Statut |
| --- | --- | --- | --- | --- | --- |
| 3. Temps max sans palier | L'afficher dès la profondeur saisie, et un tableau de 9 à 48 m | Jusqu'à 65 min, 1 min d'écart au plus avec Subsurface ; au-delà, jamais plus long que lui de plus de 1 min | Essayer 5 profondeurs et dire si l'affichage est clair | 2 à 3 | En cours |
| 4. Comparaison avec le Raffaello | Une fiche de relevé, puis le calcul des écarts avec la colonne « Quitter le fond » | 14 temps relevés sur 14, de 9 à 48 m, à l'air en SF0, et la liste des profondeurs où l'ordinateur est plus strict | Relever les 14 temps, photographier la durée demandée par PLAN | 2 à 3 | À faire |
| 5. Essai sur iPhone | Une fiche de 8 essais, puis les corrections | 8 essais réussis sur 8 : mode avion, redémarrage, 14 jours sans ouverture, lecture au soleil, plan enregistré, date du carnet, sauvegarde du carnet, réimport | Remplir la fiche, dehors pour la lecture au soleil | 2 à 3 | À faire |
| 6. Relecture par un moniteur | 5 plans types imprimables, dont 40 m et 60 m, avec une fiche d'avis | 1 moniteur, 5 plans relus sur 5, aucun point jugé dangereux sans correction | Lui montrer les plans et noter ses remarques | 2 à 4 | À faire |

**On continue si** les sessions 3 à 6 sont validées et si aucun écart avec le Raffaello ne reste inexpliqué. La décision D3 dit alors si l'avertissement disparaît.

## Étape 3 : interface

11 à 17 heures. On commence par repasser tous les écrans ensemble pour les réimaginer : les sessions 8 à 10 appliquent ce qui en sort. Cette étape passe avant les successives et le nitrox, pour que leurs écrans soient faits une seule fois, dans le nouveau style.

Point de départ, mesuré sur un écran d'iPhone 13 : un plan occupe 2,6 écrans de haut, ses alertes ne sont pas visibles sans défiler, le bouton « Calculer le plan » non plus, et 2 onglets sur 5 servent aux plans. La review complètera cette liste.

| Session | Travail de Claude | Objectif à valider | Ta soirée | Heures | Statut |
| --- | --- | --- | --- | --- | --- |
| 7. Review des écrans | Préparer les captures de tous les écrans, puis dessiner les maquettes au fil de tes remarques | Chaque écran a une décision écrite (garder, changer ou supprimer), et chaque écran à changer a une maquette que tu as validée | Passer les écrans en revue avec Claude et les réimaginer un par un | 3 à 5 | À faire |
| 8. Style commun | Une seule série de titres, boutons, cartes et couleurs, avec la navigation | Tous les écrans utilisent cette série, chaque bouton fait 44 points de haut au moins, et le contrôle d'accessibilité ne relève rien | Parcourir tous les onglets et noter ce qui détonne | 2 à 3 | À faire |
| 9. Écrans du plan | Questions, saisie, plan et « Mes plans » | Pour un plan à 3 paliers, le moment de quitter le fond, les paliers et les alertes tiennent sur le premier écran, et aucune information de sécurité n'a disparu | Faire 3 plans, dont un refusé | 2 à 3 | À faire |
| 10. Écrans du carnet et de la révision | « Carnet », « Réviser » et « Jeux » | Noter une plongée, ouvrir un cours et lancer un jeu prennent chacun 2 touches au plus depuis l'onglet | Faire ces trois actions, puis une série de jeu complète | 2 à 3 | À faire |
| 11. Essai par des plongeurs | Une fiche avec 5 tâches, puis les corrections | 3 personnes, 5 tâches chacune : au moins 13 réussies sur 15 sans aide, et les paliers relus à bout de bras au soleil | Faire passer la fiche sans rien expliquer | 2 à 3 | À faire |

**On continue si** la session 11 est validée. Sinon, on reprend l'écran où les gens se sont trompés.

## Étape 4 : révision, QCM et jeux

10 à 15 heures, pour la bio et le N3. Tu ajoutes les cours quand tu les as suivis : le planning ne porte que sur ce que Claude en tire. Les QCM, les exercices N3 et le jeu « Qui suis-je ? » existent déjà.

| Session | Travail de Claude | Objectif à valider | Ta soirée | Heures | Statut |
| --- | --- | --- | --- | --- | --- |
| 12. Relecture des QCM | Corriger ce que tu signales, remplacer les pages des PDF corrigés | 127 questions relues sur 127 (74 de N3, 53 de bio), aucune réponse contestée restante, et les 3 points signalés dans les PDF de N3 corrigés | Répondre aux QCM et noter les questions douteuses | 3 à 4 | À faire |
| 13. Exercices contrôlés à la main | Corriger les énoncés ambigus | 10 exercices faits sur papier sur 10 donnent la réponse de l'appli, à l'arrondi près | Faire les 10 exercices | 2 à 3 | À faire |
| 14. Règles des deux premiers jeux | Une page par jeu : but, déroulement, fin de partie, questions tirées des cours | 2 de tes idées décrites, chacune jouée une fois sur papier jusqu'au bout | Donner tes idées, jouer sur papier | 1 à 2 | À faire |
| 15. Premier nouveau jeu | Le jeu, alimenté par les cours de bio, de N3 ou les deux | 20 parties de suite sans blocage, et chaque erreur donne la bonne réponse avec une explication | Jouer 3 parties et noter les réponses contestées | 2 à 3 | À faire |
| 16. Deuxième nouveau jeu | Le jeu, alimenté par les cours de bio, de N3 ou les deux | 20 parties de suite sans blocage, et chaque erreur donne la bonne réponse avec une explication | Jouer 3 parties et noter les réponses contestées | 2 à 3 | À faire |

**On continue si** tu t'en sers vraiment pour réviser : au moins 3 fois en deux semaines.

### Tes idées de jeux, au fil de l'eau

Chaque idée est notée dans le journal dès que tu la donnes. S'il n'y en a pas encore quand la session 14 arrive, on passe à l'étape 5, et les sessions 14 à 16 reviennent avec la première idée. À partir du troisième jeu, compter 3 à 5 heures de plus par jeu, hors total.

### À chaque nouveau cours

Une petite session à part, dès que tu déposes un PDF. Elle prend 1 à 2 heures, ne compte pas dans le total et ne bloque pas les autres, car sa date dépend de ton club.

- **Claude :** les pages du cours sans nom de formateur, un QCM, les questions des jeux, les espèces et leurs photos si c'est un cours de bio, et la liste des points douteux du PDF.
- **Objectif à valider :** 20 questions au moins, toutes relues par toi, aucune réponse contestée restante, et le cours présent dans chaque jeu où il a sa place.
- **Ta soirée :** répondre au QCM, jouer une partie, puis fusionner dans le répo des cours.

## Étape 5 : plongées successives

12 à 19 heures. La faisabilité du RGBM passe d'abord : si elle échoue, les sessions 20 et 21 tombent et les successives sortent en Bühlmann seul.

| Session | Travail de Claude | Objectif à valider | Ta soirée | Heures | Statut |
| --- | --- | --- | --- | --- | --- |
| 17. Faisabilité du RGBM | Relire l'article original, écrire chaque équation avec sa page, lister les constantes manquantes | Chaque équation et chaque constante a une source ou est marquée « choix », et 3 exemples calculés à la main donnent le même résultat à 1 % près qu'un script | Refaire un exemple, ajouter tes recherches, dire oui ou non | 2 à 4 | À faire |
| 18. Moteur des successives | Azote résiduel en Bühlmann, avec une petite page d'essai | 200 paires de plongées comparées à Subsurface : 1 min d'écart au plus par palier, 2 min sur la DTR, aucun palier manquant | Calculer 3 paires et vérifier qu'un intervalle plus long ne rallonge jamais les paliers | 2 à 3 | À faire |
| 19. Écran de la plongée précédente | Saisir la plongée précédente et l'intervalle, à la place du refus sous 12 h | 3 plongées successives planifiées sur iPhone, et un refus dès qu'une donnée manque | Planifier une journée à deux plongées | 2 à 3 | À faire |
| 20. Moteur RGBM approché | Les facteurs de la session 17 | Facteurs à 1 : mêmes paliers que Bühlmann au même GF. Sur les 200 paires, jamais une DTR plus courte que sans les facteurs | Lire le tableau des écarts entre les deux algorithmes | 2 à 3 | À faire |
| 21. Choix de l'algorithme | Le choix dans les réglages, le nom affiché partout | Le nom de l'algorithme figure sur le plan, dans « Mes plans » et dans l'export, et les anciens plans ne changent pas | Faire le même plan avec les deux et les reconnaître sans aide | 2 à 3 | À faire |
| 22. Relecture des successives | 3 journées types imprimables, avec une fiche d'avis | 1 moniteur, 3 journées relues sur 3, aucun point jugé dangereux sans correction | Lui montrer les journées types | 2 à 3 | À faire |

**On continue si** une journée à deux plongées se planifie sur l'iPhone et si le moniteur n'y voit rien de dangereux.

## Étape 6 : nitrox

8 à 12 heures.

| Session | Travail de Claude | Objectif à valider | Ta soirée | Heures | Statut |
| --- | --- | --- | --- | --- | --- |
| 23. Moteur nitrox | Mélange variable, profondeur maximale selon la ppO2 | 200 profils comparés à Subsurface aux seuils du cahier des charges, et le refus à 1,6 bar se déclenche juste au-delà du seuil | Vérifier 3 profondeurs maximales à la main | 2 à 3 | À faire |
| 24. Exposition à l'oxygène | Le suivi de l'exposition, avec ses sources | 10 profils à moins de 1 point de pourcentage d'une référence publiée | Lire les sources et les seuils retenus | 2 à 3 | À faire |
| 25. Écrans nitrox | Saisie du mélange analysé, alertes, rappel de vérifier l'analyse | Un plan à l'air est identique avant et après, et un mélange absent bloque le calcul | Planifier la même plongée à l'air puis au nitrox | 2 à 3 | À faire |
| 26. Relecture du nitrox | 3 plans types imprimables, avec une fiche d'avis | 1 moniteur, 3 plans relus sur 3, aucun point jugé dangereux sans correction | Lui montrer les plans | 2 à 3 | À faire |

**On continue si** les plans à l'air n'ont pas changé et si le moniteur n'y voit rien de dangereux.

## Étape 7 : période d'essai

3 à 4 heures, réparties sur 10 plongées.

| Session | Travail de Claude | Objectif à valider | Ta soirée | Heures | Statut |
| --- | --- | --- | --- | --- | --- |
| 27. Bilan de 10 plongées | Une fiche par plongée, puis le bilan | 10 plongées sur 10 planifiées aussi avec ta méthode habituelle, le plan le plus prudent retenu, et chaque cas où l'appli était la moins prudente expliqué | Faire les deux plans avant chaque plongée | 3 à 4 | À faire |

**On continue si** aucun écart ne reste inexpliqué. C'est la fin du cahier des charges actuel.

## Attentes en parallèle

La méthode interdit de commencer une session avant la validation de la précédente. Certaines choses dépendent du calendrier, pas du travail. Elles avancent donc à côté, sans bloquer les autres sessions :

- **Les 14 jours sans ouverture** de la session 5 : ils portent sur la vraie appli, à ne pas ouvrir pendant ce temps. L'adresse d'essai reste utilisable.
- **Les 10 plongées** de la session 27 : elles commencent après l'étape 2, si la décision D3 l'autorise. Avant l'étape 5, l'appli refuse toute plongée à moins de 12 h de la précédente, donc seule la première de la journée compte.
- **Les nouveaux cours et les idées de jeux** de l'étape 4 : ils arrivent quand tu les as.

## Reporté

- **Dans le cahier des charges, « selon le besoin » :** altitude, profils à plusieurs niveaux, comparaison avec les tables MN90.
- **Session possible, sans date :** remettre les plans de secours (3 m plus profond, 5 min plus long, les deux), enlevés le 31 décembre à la demande, avec leur exercice. Leur remontée peut dépasser les 60 min testées : dire alors quoi faire au lieu de refuser tout le plan.
- **Hors v1, sans date :** eau douce, gaz de déco, trimix, suivi pendant la plongée.
- **Proposé, sans réponse :** curseur « et si ? », fiche épurée à recopier, sauvegarde et réimport de tous les plans (aujourd'hui, un plan s'exporte en texte mais ne se réimporte pas).
- **Écarté pour l'instant :** le lien entre le carnet et la planification, sauf si la décision D7 le demande.

## Vérification des totaux

| Étape | Sessions | Heures |
| --- | --- | --- |
| 1. Essayer sans risque | 1 et 2 | 3 à 4 |
| 2. Confiance dans le calcul | 3 à 6 | 8 à 13 |
| 3. Interface | 7 à 11 | 11 à 17 |
| 4. Révision, QCM et jeux | 12 à 16 | 10 à 15 |
| 5. Plongées successives | 17 à 22 | 12 à 19 |
| 6. Nitrox | 23 à 26 | 8 à 12 |
| 7. Période d'essai | 27 | 3 à 4 |
| **Total** | **27** | **55 à 84** |

Les sessions 2 et 14 passent sous les 2 heures conseillées : elles restent seules parce qu'elles ont leur propre sujet.

## Décisions à prendre

D1 (qui fusionne), D2 (adresse d'essai) et D9 (place de la révision) sont tranchées, voir le [journal](JOURNAL.md#décisions). Aucune des autres n'est prise à ta place. « Conseil » est l'avis de Claude.

| N° | Question | Conseil | À trancher avant |
| --- | --- | --- | --- |
| D3 | Quand retirer « Ne pas utiliser pour plonger » ? | Après la relecture du moniteur, pas après l'étape « téléphone ». | Fin de l'étape 2 |
| D4 | Quel plan à 60 m montrer au moniteur ? | 22 min au total, dont 5 au fond, avec 24 L à 200 bar, plus un plan non réalisable, pour qu'il juge aussi les règles de gaz. | Session 6 |
| D5 | Accepter le recul de 8 s de la DTR ? | Oui : même durée de palier, seul le trajet change. | Session 6 |
| D6 | Que faire si le RGBM approché est moins prudent que Bühlmann à tes GF ? | Appliquer ses facteurs à tes GF, au lieu de 100/100. | Session 17 |
| D7 | D'où vient la plongée précédente ? | Une saisie à la main, comptée en profil carré, donc du côté prudent. Le carnet plus tard. | Session 18 |
| D8 | Quels mélanges et quelle ppO2 maximale en nitrox ? | À voir avec le moniteur de la session 6. | Session 23 |
| D10 | Que deviennent les écrans ? | Les revoir un par un, ensemble. | Session 7 |
