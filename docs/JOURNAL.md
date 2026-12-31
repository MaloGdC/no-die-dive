# Journal

Ce répo est public : ni nom, ni lieu de plongée, ni contenu de cours ici.

## Où on en est

- **Session en cours :** 3, temps max sans palier. À essayer, puis à fusionner.
- **Objectif :** jusqu'à 65 min, 1 min d'écart au plus avec Subsurface ; au-delà, jamais plus long que lui de plus de 1 min.
- **Temps passé au total :** environ 15 min depuis le début du planning. Le temps d'avant n'a pas été noté.

## Séances

### 2026-12-30, session 3 : temps max sans palier

- Fait : le temps max sans palier sous la profondeur, dès qu'elle est saisie, et un tableau de 9 à 48 m. Les deux suivent les GF et la vitesse de remontée.
- Ajouté le 31, à la demande : on saisit la durée max de la plongée, de l'immersion à la sortie. L'appli propose la plongée la plus longue qui y tient avec le gaz prévu, et dit ce qui la limite. Les plans déjà enregistrés ne changent pas.
- Résultat mesuré : 310 temps comparés à Subsurface, dont les 14 du tableau : jusqu'à 65 min, 1 min d'écart au plus ; au-delà, jusqu'à 4 min de moins. Un seul est plus long, de 1 min, à 57 m et 12 m/min. Avec 880 plongées courtes ajoutées à la comparaison, un deuxième palier manque, de 6 s, compensé par un arrêt plus long à 12 m ([détail](verification.md)). En passant, corrigé : l'appli d'essai se rechargeait une fois pour rien à sa première ouverture.
- Premier essai : à 60 m et 60 min, le refus se lisait comme une erreur de calcul. Il venait du plan de secours « 5 min plus long ». À la demande, les plans de secours sont enlevés pour l'instant, avec leurs alertes et leur exercice.
- Deuxième essai : à 60 m avec 15 L à 200 bar, le refus n'expliquait pas pourquoi. Il manque 4 bar pour que deux plongeurs respirent sur le même bloc, 2 min au fond puis toute la remontée. Le message le dit maintenant. Le refus est conservé.
- Objectif rempli : à dire après l'essai de 5 profondeurs
- Prochaine action : essayer, puis fusionner

### 2026-12-30, session 2 : fusion bloquée si un test échoue

- Fait : la [marche à suivre](protection-main.md) pour protéger `main`, et un test raté exprès, retiré une fois le refus constaté. Mises à jour en attente triées : Vite et `upload-artifact` prises, `@types/node` 26 écartée car la CI tourne avec Node 22.
- Résultat mesuré : règle active sur `main`, sans exception possible. GitHub a déclaré la PR 31 « bloquée » tant que son test échouait, puis le test a été retiré.
- Objectif rempli : oui, en une douzaine de minutes
- Étape 1 finie : une quinzaine de minutes au lieu de 3 à 4 h. Les estimations suivantes ne changent pas encore : elles comptent des relevés, des relectures et des essais avec d'autres personnes.
- Prochaine action : fusionner, puis session 3

### 2026-12-30, session 1 : version d'essai

- Fait : une seconde appli à l'adresse `essai/`, avec un bandeau violet, son nom, son icône, ses plans et son carnet. La mise en ligne y place la PR verte la plus récente.
- Résultat mesuré : dans un navigateur, une plongée notée dans une appli n'apparaît pas dans l'autre, même sans réseau. Sur l'iPhone, une PR de démonstration non fusionnée s'est ouverte à l'adresse d'essai, et les vrais plans et le carnet sont intacts.
- Objectif rempli : oui, en 1 min d'essai
- Prochaine action : session 2

### 2026-12-30, préparation du planning

- Fait : méthode, planning, journal et consignes pour Claude. Aucun code.
- Résultat mesuré : 27 sessions, 55 à 84 h, totaux vérifiés. 17 points relevés dans le cahier des charges.
- Objectif rempli : oui, planning validé et fusionné
- Prochaine action : session 1

## Décisions

| Date | Décision | Raison |
| --- | --- | --- |
| 2026-12-22 | Cahier des charges validé | Feu vert pour coder |
| 2026-12-22 | Dans le doute, arrondir au plus sécuritaire | Règle pour toute l'appli |
| 2026-12-22 | RGBM approché livré avec les successives | Identique à Bühlmann sans marge pour une plongée isolée |
| 2026-12-23 | Le temps au fond commence à l'arrivée au fond | C'est ce que veut dire « 5 min au fond » |
| 2026-12-23 | Carnet séparé de la planification, pour l'instant | Demandé |
| 2026-12-24 | Cours dans un répo privé, lisibles dans l'appli | Aucun réglage sur le téléphone |
| 2026-12-30 | Avancer par sessions validées, à 5 h par semaine | Organiser le projet |
| 2026-12-30 | D1 : Claude ne fusionne jamais. Une PR par session, vers `main`, fusionnée après essai. `develop` ne sert plus | Remplace l'accord du 23 décembre |
| 2026-12-30 | D9 : la révision reste après la confiance dans le calcul | L'examen laisse le temps, à revoir si le planning glisse |
| 2026-12-30 | Ajout d'une étape interface et des jeux et QCM. Révision et jeux passent avant les successives | Demandé après relecture. L'interface d'abord évite de refaire les écrans suivants |
| 2026-12-30 | L'étape interface s'ouvre par une review de tous les écrans. Les idées de jeux arrivent au fil de l'eau | Demandé |
| 2026-12-30 | Planning validé | Relu |
| 2026-12-30 | [Version 2 du cahier des charges](https://claude.ai/artifact/9i1PnpfuAvnURJAsPgecf6) validée. Elle remplace la première | Carnet, révision et interface manquaient |
| 2026-12-30 | D2 : une adresse d'essai, conseil suivi à la validation de la version 2 | Voir une nouveauté avant de l'accepter |
| 2026-12-31 | On saisit la durée max de plongée, de l'immersion à la sortie de l'eau. C'est un plafond, pas une durée à remplir : le gaz peut limiter avant. Remplace le temps au fond du 23 décembre | C'est la seule information dont on est sûr avant de plonger |
| 2026-12-31 | Plus de plans de secours pour l'instant. Une autre session les remettra si besoin | Ils faisaient refuser une plongée qui tenait dans la durée demandée |
| 2026-12-31 | Une plongée est refusée si le gaz ne suffit pas pour respirer à deux sur un bloc, 2 min au fond puis toute la remontée | Règle conservée après l'essai, avec un message qui l'explique |

## Décisions à prendre

Le détail et les conseils sont dans le [planning](PLANNING.md#décisions-à-prendre).

| Question | À trancher avant |
| --- | --- |
| D4. Quel plan à 60 m montrer au moniteur ? | Session 6 |
| D5. Accepter le recul de 8 s de la DTR ? | Session 6 |
| D3. Quand retirer « Ne pas utiliser pour plonger » ? | Fin de l'étape 2 |
| D6. Que faire si le RGBM approché est moins prudent ? | Session 17 |
| D7. D'où vient la plongée précédente ? | Session 18 |
| D10. Que deviennent les écrans ? | Session 7 |
| D8. Quels mélanges et quelle ppO2 en nitrox ? | Session 23 |

## Idées hors session

Rien pour l'instant.
