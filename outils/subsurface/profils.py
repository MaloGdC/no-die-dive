"""Interroge le programme de référence et écrit tests/references/subsurface.json.

Usage : profils.py <programme ReferencePlans> <commit de Subsurface>
"""

import json
import pathlib
import subprocess
import sys

PROFONDEURS = (10, 12, 15, 17, 20, 22, 25, 28, 30, 33, 35, 38, 40, 43, 45, 47, 50, 53, 55, 57, 60, 63)
# Le tableau des temps sans palier de l'appli, comme celui du Raffaello.
PROFONDEURS_TABLEAU = range(9, 49, 3)
# 1 à 4 min : à 60 m, une plongée courte ne laisse que quelques minutes au fond.
TEMPS = (1, 2, 3, 4, *range(5, 66, 5))
GRADIENTS = ((80, 80), (85, 85), (70, 70), (60, 80), (40, 80), (30, 85), (20, 70))
DTR_MAX_S = 60 * 60


def interroger(programme, lignes):
    entree = "\n".join(" ".join(map(str, ligne)) for ligne in lignes) + "\n"
    sortie = subprocess.run([programme], input=entree, capture_output=True, text=True, check=True).stdout
    reponses = [json.loads(ligne) for ligne in sortie.splitlines()]
    assert len(reponses) == len(lignes)
    return reponses


def main():
    programme, commit = sys.argv[1:]
    # 6, 9 et 10 m/min se traduisent exactement en pas de 2 s chez Subsurface. À 12 m/min, il lui
    # faut 16 s au lieu de 15 pour monter de 3 m.
    reglages = [(bas, haut, 10) for bas, haut in GRADIENTS] + [(80, 80, v) for v in (6, 9, 12)]
    demandes = [(p, t, *r) for r in reglages for p in PROFONDEURS for t in TEMPS]
    # Deux résolutions : à la seconde pour comparer les modèles, à la minute comme sur un plan.
    exacts = interroger(programme, [(*d, 1) for d in demandes])
    minutes = interroger(programme, [(*d, 60) for d in demandes])
    profils = [
        [*demande, exact["dtr"], exact["paliers"], minute["dtr"], minute["paliers"]]
        for demande, exact, minute in zip(demandes, exacts, minutes)
        if exact["ok"] and exact["dtr"] <= DTR_MAX_S
    ]
    demandes = [(p, 0, *r) for r in reglages for p in sorted({*PROFONDEURS, *PROFONDEURS_TABLEAU})]
    limites = [
        [p, bas, haut, vitesse, reponse["limite"]]
        for (p, _, bas, haut, vitesse), reponse in zip(demandes, interroger(programme, [(*d, 60) for d in demandes]))
    ]

    def lignes(valeurs):
        return ",\n".join(json.dumps(v, separators=(",", ":")) for v in valeurs)

    sortie = pathlib.Path(__file__).parents[2] / "tests/references/subsurface.json"
    sortie.write_text(
        f'{{"commit":"{commit}",\n"profils":[\n{lignes(profils)}\n],\n"limites":[\n{lignes(limites)}\n]}}\n'
    )
    print(len(profils), "profils,", len(limites), "limites sans palier")


main()
