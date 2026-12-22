# Vérification du moteur de décompression

Le moteur est dans `src/moteur`. Il ne dépend de rien d'autre que TypeScript. Les tests rejouent toutes les comparaisons ci-dessous à chaque modification.

## Modèle

- Bühlmann ZHL-16C, 16 compartiments, le premier en variante « 1b » (5 min).
- Mer à 1,03 kg/L, 1,01325 bar en surface, vapeur d'eau 0,0627 bar, air à 79,1 % d'azote et d'argon.
- Équation de Schreiner pour les déplacements, avec un contrôle des 16 compartiments chaque seconde de la remontée.
- Le GF bas s'applique au plafond en quittant le fond, ou à environ 10 m si ce plafond est moins profond. Entre cette profondeur et la surface, la tension maximale varie en ligne droite. C'est la convention de Subsurface. Celle de Baker, plus répandue, fait varier le GF et donne des paliers profonds un peu plus courts. Avec GF bas = GF haut, le réglage par défaut, les deux sont identiques.

## Comparaison avec Subsurface

Subsurface est compilé depuis ses sources (commit `e6ebf3c`), et son vrai planificateur est interrogé. Une seule ligne est modifiée : la règle de vitesse de remontée, pour appliquer celle du cahier des charges. Aucune ligne de son code n'est reprise dans l'appli.

1 769 profils de 10 à 63 m et de 5 à 65 min, avec 7 réglages de GF, 4 vitesses et une DTR de 60 min au plus. Écarts « moteur moins Subsurface » :

| Comparaison | Paliers | DTR | Paliers manquants |
| --- | --- | --- | --- |
| Paliers calculés à la seconde, 6 à 10 m/min | −6 à +46 s | −12 à +56 s | aucun |
| Paliers calculés à la seconde, 12 m/min | −11 à +41 s | −35 à +45 s | un, de 4 s |
| Chacun avec son arrondi à la minute | −102 à +90 s | −60 à +132 s | 27, compensés |

La première ligne est celle qui compare les modèles à hypothèses égales. Elle respecte tous les critères du cahier des charges.

Écarts expliqués :

- **Plus long que Subsurface :** le moteur suppose 79,1 % d'azote dans les tissus au départ, comme dans l'air respiré. Subsurface suppose 78,1 %.
- **12 m/min :** Subsurface avance par pas de 2 s et met 16 s au lieu de 15 pour monter de 3 m. Sa remontée depuis 57 m dure 19 s de plus, d'où un palier de 4 s que le moteur ne demande pas (57 m, 5 min, GF 80/80).
- **Arrondis :** le moteur arrondit chaque palier à la minute supérieure. Subsurface termine chaque palier sur une minute entière depuis le début de la plongée. Un palier profond allongé par l'arrondi peut raccourcir ou supprimer le suivant. La DTR arrondie du moteur n'est jamais inférieure de plus de 2 s à la DTR exacte de Subsurface.

Les limites sans palier concordent à 1 min près jusqu'à 65 min. À 10 m, au-delà de 200 min, le moteur est jusqu'à 2 min plus prudent.

Pour régénérer les références : `outils/subsurface/generer.sh <dossier de travail>`.

## Seconde référence : decotengu

[decotengu](https://pypi.org/project/decotengu/) 0.14.1 est un autre calculateur Bühlmann, écrit en Python. Le compartiment 1 et les hypothèses physiques sont alignés sur ceux du moteur. Sur 713 profils :

- Les tensions en fin de fond sont identiques à 0,000002 bar près.
- Avec GF bas = GF haut, les paliers concordent à 1 min près et leur total à 2 min près. decotengu est le plus long des deux, car il ne compte pas l'azote éliminé pendant le trajet vers le palier suivant.
- Avec GF bas < GF haut, le total des paliers concorde à 3 min près (convention de Baker).
- 20 profils de 5 min entre 48 et 63 m manquent : decotengu rejette lui-même son plan.

## Cohérence

- Plus profond, plus long ou GF haut plus bas : la DTR ne recule jamais de plus de 8 s. Ces 8 s apparaissent quand on passe du palier de sécurité à 5 m à un palier obligatoire à 3 m, de même durée.
- Après 12 h en surface, les paliers de 137 plongées types à GF 80/80 sont les mêmes que sans antécédent, même après 6 jours à deux plongées par jour.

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
