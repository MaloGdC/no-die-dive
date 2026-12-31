# Vérification du moteur de décompression

Le moteur est dans `src/moteur`. Il ne dépend de rien d'autre que TypeScript. Les tests rejouent toutes les comparaisons ci-dessous à chaque modification.

## Modèle

- On saisit la durée totale, de l'immersion à la sortie de l'eau. Le moteur cherche la dernière minute entière où quitter le fond pour sortir dans cette durée, paliers et palier de sécurité compris. Le plan peut donc finir un peu avant la durée demandée, jamais après.
- Dans les comparaisons ci-dessous, le temps au fond va de l'arrivée au fond au départ du fond. La descente, à 20 m/min, s'y ajoute.
- Bühlmann ZHL-16C, 16 compartiments, le premier en variante « 1b » (5 min).
- Mer à 1,03 kg/L, 1,01325 bar en surface, vapeur d'eau 0,0627 bar, air à 79,1 % d'azote et d'argon.
- Équation de Schreiner pour les déplacements, avec un contrôle des 16 compartiments toutes les 2 s de la remontée. L'azote éliminé pendant ces 2 s ne compte qu'au contrôle suivant, du côté prudent.
- Le GF bas s'applique au plafond en quittant le fond, ou à environ 10 m si ce plafond est moins profond. Entre cette profondeur et la surface, la tension maximale varie en ligne droite. C'est la convention de Subsurface. Celle de Baker, plus répandue, fait varier le GF et donne des paliers profonds un peu plus courts. Avec GF bas = GF haut, le réglage par défaut, les deux sont identiques.

## Comparaison avec Subsurface

Subsurface est compilé depuis ses sources (commit `e6ebf3c`), et son vrai planificateur est interrogé. Une seule ligne est modifiée : la règle de vitesse de remontée, pour appliquer celle du cahier des charges. Aucune ligne de son code n'est reprise dans l'appli.

2 578 profils de 10 à 63 m et de 1 à 65 min au fond, avec 7 réglages de GF, 4 vitesses et une DTR de 60 min au plus. Écarts « moteur moins Subsurface » :

| Comparaison | Paliers | DTR | Paliers manquants |
| --- | --- | --- | --- |
| Paliers calculés à la seconde, 6 à 10 m/min | −11 à +42 s | −4 à +56 s | deux, de 2 et 6 s |
| Paliers calculés à la seconde, 12 m/min | −9 à +44 s | −35 à +28 s | aucun |
| Chacun avec son arrondi à la minute | −90 à +90 s | −59 à +117 s | 54, compensés |

La première ligne est celle qui compare les modèles à hypothèses égales. Elle respecte les écarts de durée du cahier des charges. Elle respecte aussi le critère « mêmes paliers », sauf pour deux profils, expliqués ci-dessous.

Écarts expliqués :

- **Paliers manquants :** à GF 30/85, Subsurface s'arrête 2 s à 9 m pour 50 m et 5 min, et 6 s à 9 m pour 55 m et 4 min. Le moteur s'arrête plus longtemps à 12 m, un cran plus profond : 4 s au lieu de 0, et 26 s au lieu de 19. Les paliers suivants sont les mêmes à 2 s près, et le total du moteur reste plus long.
- **Plus long que Subsurface :** le moteur suppose 79,1 % d'azote dans les tissus au départ, comme dans l'air respiré. Subsurface suppose 78,1 %.
- **12 m/min :** Subsurface avance par pas de 2 s et met 16 s au lieu de 15 pour monter de 3 m. Sa remontée depuis 57 m dure 19 s de plus, d'où une DTR plus longue que celle du moteur.
- **Arrondis :** le moteur arrondit chaque palier à la minute supérieure. Subsurface termine chaque palier sur une minute entière depuis le début de la plongée. Un palier profond allongé par l'arrondi peut raccourcir ou supprimer le suivant. La DTR arrondie du moteur n'est jamais inférieure de plus de 2 s à la DTR exacte de Subsurface, ou de 14 s à 12 m/min, à cause du temps de trajet.

Le dernier moment où quitter le fond sans palier obligatoire, compté depuis l'immersion, est comparé pour 310 cas de 9 à 63 m, dont les 14 profondeurs du tableau à chaque réglage. Jusqu'à 65 min, l'écart est de 1 min au plus ; au-delà, le moteur est plus court de 4 min au plus. Il n'est plus long que Subsurface que dans un cas, de 1 min : 57 m, GF 80/80, à 12 m/min, vitesse à laquelle Subsurface remonte un peu plus lentement. L'appli affiche aussi la durée totale correspondante, celle qu'on saisit : un plan de cette durée n'a pas de palier obligatoire, un plan 1 min plus long en a un.

Pour régénérer les références : `outils/subsurface/generer.sh <dossier de travail>`.

## Seconde référence : decotengu

[decotengu](https://pypi.org/project/decotengu/) 0.14.1 est un autre calculateur Bühlmann, écrit en Python. Le compartiment 1 et les hypothèses physiques sont alignés sur ceux du moteur. Sur 700 profils :

- Les tensions en fin de fond sont identiques à 0,000002 bar près.
- Avec GF bas = GF haut, les paliers concordent à 1 min près et leur total à 2 min près. decotengu est le plus long des deux, car il ne compte pas l'azote éliminé pendant le trajet vers le palier suivant.
- Avec GF bas < GF haut, le total des paliers concorde à 3 min près (convention de Baker).
- Un profil manque (45 m, 5 min, GF 20/70) : decotengu rejette lui-même son plan.

## Cohérence

- Plus profond, plus long ou GF haut plus bas : la DTR ne recule jamais de plus de 8 s. Ces 8 s apparaissent quand on passe du palier de sécurité à 5 m à un palier obligatoire à 3 m, de même durée.
- Après 12 h en surface, les paliers de 131 plongées types à GF 80/80 sont les mêmes que sans antécédent, même après 6 jours à deux plongées par jour.

## Arrondis

Dans le doute, le moteur arrondit toujours du côté prudent :

- **Vers le haut :** durée des paliers, DTR, durée totale, pressions nécessaires et bars manquants.
- **Vers le bas :** pressions restantes dans le bloc et minutes de palier en plus.

Un plan est accepté d'après ces valeurs arrondies. Les heures de début et de fin des étapes restent exactes.

## Choix qui complètent le cahier des charges

Les deux premiers ont été validés le 22 décembre 2026.

- **Moins de 3 min de palier obligatoire :** le dernier palier est complété à 3 min au total. Sinon, une plongée qui demande 1 min à 3 m aurait moins de palier qu'une plongée sans palier obligatoire.
- **Plan de secours au-delà de 60 min de DTR :** tout le plan est refusé, puisque l'appli n'affiche jamais un plan partiel.
- **Gaz suffisant dans un plan de secours :** la réserve doit être intacte à la sortie, même avec 50 % de consommation en plus.
- **Gaz minimum à deux :** les paliers sont ceux d'une plongée allongée des 2 min passées à régler le problème.
- **Minutes de palier en plus :** comptées à la profondeur du premier palier, réserve intacte.

## Ce qui n'est pas vérifié

- Le gaz n'est pas comparé à un autre logiciel. Il est vérifié par calcul direct, avec une table de compressibilité de l'air à 27 °C. Le refroidissement du bloc dans l'eau n'est pas compté.
- Les étapes 4 à 7 du cahier des charges restent à faire : téléphone, comparaison avec le Raffaello, relecture par un moniteur, période d'essai.
