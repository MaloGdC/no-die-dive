// SPDX-License-Identifier: GPL-2.0
//
// Interroge le vrai planificateur de Subsurface. Ce programme est lié au code de
// Subsurface (GPL) : il reste un outil de vérification, jamais inclus dans l'appli.
//
// Entrée : une ligne par profil « profondeur(m) tempsFond(min) gfBas gfHaut vitesse(m/min) pas(s) ».
// Le temps au fond commence à l'arrivée au fond : la descente s'y ajoute.
// Un temps de 0 demande la limite sans palier, en minutes entières depuis l'immersion : descente comprise.
// Sortie : une ligne JSON par profil, dans le même ordre.
#include "core/deco.h"
#include "core/dive.h"
#include "core/divecomputer.h"
#include "core/planner.h"
#include "core/pref.h"
#include "core/sample.h"
#include "core/subsurfacestartup.h"
#include <cstdio>
#include <vector>

static constexpr int DESCENTE_S_PAR_M = 3;	// 20 m/min
static constexpr int DERNIER_PALIER_MM = 3000;
static int premier_palier_mm = DERNIER_PALIER_MM;
static int vitesse_mm_s = 167;

// Remplace la règle de vitesse de Subsurface par celle du cahier des charges :
// la vitesse choisie jusqu'au premier palier, puis 6 m/min. Subsurface compte en mm/s entiers
// et avance par pas de 2 s : 167 mm/s donne 3 m en 9 pas, soit exactement 10 m/min. Avec 166,
// il faudrait un pas de plus tous les 3 m.
int ascent_velocity(depth_t depth, depth_t, int)
{
	return depth.mm > premier_palier_mm ? vitesse_mm_s : 100;
}

struct resultat {
	planner_error_t erreur;
	std::vector<decostop> paliers;
	int dtr_s;
};

static resultat une_passe(int prof_m, int fond_s, int gf_bas, int gf_haut, int pas_s)
{
	struct dive d;
	d.surface_pressure = 1_atm;
	cylinder_t *bloc = d.get_or_create_cylinder(0);
	bloc->gasmix = gasmix { 0_percent, 0_percent };	// 0 = air pour Subsurface
	bloc->type.size = 15_l;
	bloc->type.workingpressure = 232_bar;
	reset_cylinders(&d, true);

	diveplan p;
	p.salinity = 10300;
	p.surface_pressure = 1_atm;
	p.gflow = gf_bas;
	p.gfhigh = gf_haut;
	p.bottomsac = prefs.bottomsac;
	p.decosac = prefs.decosac;
	int descente = prof_m * DESCENTE_S_PAR_M;
	depth_t prof { .mm = prof_m * 1000 };
	plan_add_segment(p, descente, prof, 0, 0, true, OC);
	plan_add_segment(p, fond_s, prof, 0, 0, true, OC);

	struct deco_state etat;
	deco_state_cache cache;
	std::vector<decostop> table;
	resultat r;
	r.erreur = plan(&etat, p, &d, 0, pas_s, cache, true, false, &table);
	for (auto &s: table)
		if (s.time > 0)
			r.paliers.push_back(s);
	r.dtr_s = p.dp.back().time - descente - fond_s;
	return r;
}

static resultat calcule(int prof_m, int fond_s, int gf_bas, int gf_haut, int pas_s)
{
	premier_palier_mm = DERNIER_PALIER_MM;
	resultat r = une_passe(prof_m, fond_s, gf_bas, gf_haut, pas_s);
	if (r.paliers.empty())
		return r;
	premier_palier_mm = r.paliers.front().depth;
	return une_passe(prof_m, fond_s, gf_bas, gf_haut, pas_s);
}

int main()
{
	prefs = default_prefs;
	prefs.unit_system = METRIC;
	prefs.units.length = units::METERS;
	prefs.planner_deco_mode = BUEHLMANN;
	prefs.last_stop = false;
	prefs.surface_segment = 0;

	int prof, fond, bas, haut, vitesse, pas;
	while (scanf("%d %d %d %d %d %d", &prof, &fond, &bas, &haut, &vitesse, &pas) == 6) {
		vitesse_mm_s = (vitesse * 1000 + 59) / 60;
		if (fond == 0) {
			int t = 0;
			int descente = prof * DESCENTE_S_PAR_M;
			for (int d = descente / 60 + 1; d <= 400; d++) {
				if (!calcule(prof, d * 60 - descente, bas, haut, pas).paliers.empty())
					break;
				t = d;
			}
			printf("{\"limite\":%d}\n", t);
			continue;
		}
		resultat r = calcule(prof, fond * 60, bas, haut, pas);
		printf("{\"ok\":%s,\"dtr\":%d,\"paliers\":[", r.erreur == PLAN_OK ? "true" : "false", r.dtr_s);
		const char *sep = "";
		for (auto &s: r.paliers) {
			printf("%s[%d,%d]", sep, s.depth / 1000, s.time);
			sep = ",";
		}
		printf("]}\n");
	}
	return 0;
}
