"""Seconde référence : les mêmes profils dans decotengu, un calculateur Bühlmann indépendant.

Outil de vérification seulement, jamais inclus dans l'appli (decotengu est sous licence GPL).
Usage : pip install decotengu==0.14.1 && python3 -O outils/decotengu/reference.py

decotengu n'a qu'une vitesse de remontée. On la fixe à 6 m/min, et le moteur est comparé avec le
même réglage. Les hypothèses physiques sont alignées sur celles du moteur.
"""

import json
import pathlib

import decotengu
from decotengu.error import EngineError
from decotengu.model import ZH_L16C_GF

BAR_PAR_METRE = 0.1010085
O2_AIR = 20.9


class ZHL16C1b(ZH_L16C_GF):
    """decotengu utilise le compartiment « 1 » (4 min) ; le cahier des charges, le « 1b » (5 min)."""

    N2_HALF_LIFE = (5.0,) + ZH_L16C_GF.N2_HALF_LIFE[1:]
    N2_A = (1.1696,) + ZH_L16C_GF.N2_A[1:]
    N2_B = (0.5578,) + ZH_L16C_GF.N2_B[1:]
    START_P_N2 = 1 - O2_AIR / 100


def calculer(profondeur, temps_fond, gf_bas, gf_haut):
    moteur = decotengu.create()
    moteur.model = ZHL16C1b()
    moteur.model.gf_low = gf_bas / 100
    moteur.model.gf_high = gf_haut / 100
    moteur._meter_to_bar = BAR_PAR_METRE
    moteur._p3m = 3 * BAR_PAR_METRE
    moteur.descent_rate = 20
    moteur.ascent_rate = 6
    moteur.add_gas(0, O2_AIR)
    # decotengu compte la descente dans le temps au fond, pas le moteur.
    quitter_le_fond = profondeur / moteur.descent_rate + temps_fond
    etapes = list(moteur.calculate(profondeur, quitter_le_fond))
    paliers = [[round(p.depth), round(p.time)] for p in moteur.deco_table]
    fond = next(e for e in etapes if e.phase == "const")
    return etapes[-1].time - quitter_le_fond, paliers, [round(n2, 6) for n2, _ in fond.data.tissues]


def main():
    profils = []
    tensions = []
    rejets = []
    for gf_bas, gf_haut in ((80, 80), (85, 85), (70, 70), (40, 80), (20, 70)):
        for profondeur in (10, *range(12, 64, 3)):
            for temps_fond in range(5, 66, 5):
                try:
                    dtr, paliers, en_quittant_le_fond = calculer(profondeur, temps_fond, gf_bas, gf_haut)
                except EngineError:
                    # decotengu rejette lui-même certains de ses plans, pour des plongées qui
                    # frôlent la limite sans palier.
                    rejets.append((profondeur, temps_fond, gf_bas, gf_haut))
                    continue
                if dtr <= 60:
                    profils.append([profondeur, temps_fond, gf_bas, gf_haut, round(dtr * 60), paliers])
                    if (gf_bas, gf_haut) == (80, 80):
                        tensions.append([profondeur, temps_fond, en_quittant_le_fond])
    sortie = pathlib.Path(__file__).parents[2] / "tests/references/decotengu.json"
    lignes = {
        nom: ",\n".join(json.dumps(v, separators=(",", ":")) for v in valeurs)
        for nom, valeurs in (("profils", profils), ("tensions", tensions))
    }
    sortie.write_text("{" + ",\n".join(f'"{nom}":[\n{texte}\n]' for nom, texte in lignes.items()) + "}\n")
    print(len(profils), "profils ; rejetés par decotengu :", rejets)


main()
