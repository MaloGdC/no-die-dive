import { describe, expect, it } from 'vitest';
import paquet from '../../package.json' with { type: 'json' };
import { calculerRemontee } from '../../src/moteur/decompression.ts';
import { airTotal, contenu, pressionBloc } from '../../src/moteur/gaz.ts';
import { BORNES, MENTION_PERMANENTE, VERSION } from '../../src/moteur/index.ts';
import { planifier, ppO2, verifierPpO2 } from '../../src/moteur/planificateur.ts';
import { SAISIE, planOuEchec, refusOuEchec } from '../saisieType.ts';

const codes = (modifs: Parameters<typeof planOuEchec>[0]) => planOuEchec(modifs).alertes.map((a) => a.code);

describe('contenu du plan', () => {
  it('rappelle les réglages, la version et la mention permanente', () => {
    const plan = planOuEchec();
    expect(plan.reglages).toEqual({
      algorithme: 'Bühlmann ZHL-16C',
      gfBas: 80,
      gfHaut: 80,
      vitesseDescente: 20,
      vitesseRemontee: 10,
      vitesseEntrePaliers: 6,
      version: paquet.version,
    });
    expect(VERSION).toBe(paquet.version);
    expect(plan.mention).toBe(MENTION_PERMANENTE);
  });

  it('donne une durée totale égale à la fin de la dernière étape', () => {
    const plan = planOuEchec({ profondeur: 40 });
    expect(plan.dureeTotale).toBe(Math.ceil(plan.etapes.at(-1)!.fin));
    expect(plan.dureeTotale).toBe(plan.etapes[1]!.fin + plan.dtr);
  });

  it('quitte le fond à la dernière minute entière qui fait sortir dans la durée demandée', () => {
    for (const [gfBas, gfHaut] of [[80, 80], [30, 85]] as const) {
      const gradients = { bas: gfBas / 100, haut: gfHaut / 100 };
      for (const profondeur of [10, 18, 27, 42.5, 50]) {
        let precedent = 0;
        for (const duree of [15, 20, 28.5, 33, 36]) {
          const cas = `${profondeur} m, ${duree} min, GF ${gfBas}/${gfHaut}`;
          const { etapes, dureeTotale } = planOuEchec({ profondeur, duree, gfBas, gfHaut, volumeBloc: 30, pressionDepart: 300 });
          const depart = etapes[1]!.fin;
          expect(depart, cas).toBeCloseTo(Math.round(depart), 9);
          expect(etapes.at(-1)!.fin, cas).toBeLessThanOrEqual(duree + 1e-9);
          expect(dureeTotale, cas).toBeLessThanOrEqual(Math.ceil(duree));
          const { dtr } = calculerRemontee({
            profondeur,
            tempsFond: depart + 1 - profondeur / 20,
            gradients,
            vitesseRemontee: 10,
          });
          expect(depart + 1 + dtr, cas).toBeGreaterThan(duree);
          expect(depart, cas).toBeGreaterThanOrEqual(precedent);
          precedent = depart;
        }
      }
    }
  });

  it('ne fait jamais remonter la pression du bloc', () => {
    const { etapes, gaz } = planOuEchec({ profondeur: 30, volumeBloc: 18, pressionDepart: 230 });
    let precedente = 230;
    for (const { pressionFin } of etapes) {
      expect(pressionFin).toBeLessThanOrEqual(precedente);
      precedente = pressionFin;
    }
    expect(gaz.pressionFinFond).toBe(etapes[1]!.pressionFin);
    expect(gaz.pressionSurface).toBe(precedente);
  });
});

describe('gaz', () => {
  it('compte la remontée à deux : 3 fois la consommation, après 2 min de plus au fond', () => {
    const plan = planOuEchec();
    const { segments } = calculerRemontee({
      profondeur: 20,
      tempsFond: plan.etapes[1]!.fin - 1 + 2,
      gradients: { bas: 0.8, haut: 0.8 },
      vitesseRemontee: 10,
    });
    const attente = 60 * (1.01325 + 20 * 0.1010085) * 2;
    const attendu = pressionBloc(attente + airTotal(segments.slice(2), 60), 15);
    expect(plan.gaz.minimumPartage).toBe(Math.ceil(attendu));
  });

  it('retient la règle la plus exigeante pour quitter le fond', () => {
    const partage = planOuEchec({ reserve: 30 }).gaz;
    expect(partage.pressionQuitterFond).toBe(partage.minimumPartage);
    const reserve = planOuEchec({ volumeBloc: 30, reserve: 100 }).gaz;
    expect(reserve.pressionQuitterFond).toBeGreaterThan(reserve.minimumPartage);
    expect(reserve.pressionQuitterFond).toBeGreaterThan(100);
  });

  it('devient possible avec les bars manquants annoncés, et pas avec un de moins', () => {
    for (const volumeBloc of [8, 10, 12]) {
      const court = { profondeur: 30, volumeBloc, pressionDepart: 100 };
      const motif = refusOuEchec(court).motifs[0]!;
      expect(motif).toMatchObject({ code: 'gaz', champ: 'pressionDepart' });
      const necessaire = 100 + Number(/manque (\d+) bar/.exec(motif.message)![1]);
      const minimum = Number(/profondeur \((\d+) min/.exec(motif.message)![1]);
      expect(refusOuEchec({ ...court, pressionDepart: necessaire - 1 }).motifs[0]!.code).toBe('gaz');
      const juste = planOuEchec({ ...court, pressionDepart: necessaire });
      expect(juste.dureeTotale).toBeGreaterThanOrEqual(minimum);
      expect(juste.limite).toBe('gaz');
    }
  });

  it('dit pourquoi le gaz manque : la remontée à deux, ou la réserve', () => {
    const message = (modifs: object) => refusOuEchec({ duree: 60, ...modifs }).motifs[0]!.message;
    expect(message({ profondeur: 60, limitePersonnelle: 60 })).toBe(
      'Pas assez de gaz pour respirer à deux sur ton bloc, 2 min au fond puis toute la remontée, si ton binôme ' +
        'tombe en panne, même sur la plongée la plus courte à cette profondeur (14 min). Il manque 4 bar au départ.',
    );
    expect(message({ profondeur: 10, volumeBloc: 30, pressionDepart: 101, reserve: 100 })).toContain('garder ta réserve de 100 bar');
  });

  it('ne demande jamais plus de bars que le bloc n’en contient, et garde la réserve', () => {
    for (let pressionDepart = 100; pressionDepart <= 300; pressionDepart += 3) {
      for (const profondeur of [10, 20, 40, 60]) {
        const plan = planifier({ ...SAISIE, profondeur, limitePersonnelle: 60, duree: 60, pressionDepart });
        if (plan.statut === 'refus') continue;
        const { gaz } = plan;
        expect(gaz.pressionFinFond).toBeGreaterThanOrEqual(gaz.pressionQuitterFond);
        expect(gaz.pressionFinFond).toBeLessThan(pressionDepart);
        expect(gaz.pressionSurface).toBeGreaterThanOrEqual(50);
      }
    }
  });

  it('s’arrête à la durée max ou au gaz, au premier des deux, et le dit', () => {
    const base = { profondeur: 40, duree: 60, limitePersonnelle: 60 };
    const limites = new Set<unknown>();
    for (const volumeBloc of [12, 18, 24, 30]) {
      for (const duree of [20, 60]) {
        const plan = planOuEchec({ ...base, volumeBloc, duree });
        limites.add(plan.limite);
        expect(plan.dureeTotale).toBeLessThanOrEqual(duree);
        // Avec beaucoup plus de gaz, seule une plongée limitée par le gaz s'allonge.
        const large = planOuEchec({ ...base, volumeBloc: 30, pressionDepart: 300, consommation: 10, duree });
        const allongee = large.dureeTotale > plan.dureeTotale;
        expect(allongee, `${volumeBloc} L, ${duree} min`).toBe(plan.limite === 'gaz');
      }
    }
    expect(limites).toEqual(new Set(['gaz', 'duree']));
  });

  it('donne les minutes de palier en plus sans entamer la réserve', () => {
    const { gaz, paliers, etapes } = planOuEchec({ profondeur: 40, volumeBloc: 24 });
    const parMinute = 20 * (1.01325 + paliers[0]!.profondeur * 0.1010085);
    const enPlus = contenu(200, 24) - airTotal(etapes, 20) - contenu(50, 24);
    expect(gaz.minutesPalierEnPlus).toBeGreaterThan(0);
    expect(gaz.minutesPalierEnPlus).toBe(Math.floor(enPlus / parMinute));
    expect(planOuEchec({ pressionDepart: 100, reserve: 72 }).gaz.minutesPalierEnPlus).toBe(0);
  });
});

describe('arrondis', () => {
  it('vont toujours du côté prudent', () => {
    for (const profondeur of [12, 25, 38, 47]) {
      const modifs = { profondeur, duree: 30, volumeBloc: 18, limitePersonnelle: 60 };
      const plan = planOuEchec(modifs);
      const exacte = calculerRemontee({
        profondeur,
        tempsFond: plan.etapes[1]!.fin - profondeur / 20,
        gradients: { bas: 0.8, haut: 0.8 },
        vitesseRemontee: 10,
      });
      expect(plan.dtr).toBe(Math.ceil(exacte.dtr - 1e-9));
      let reste = contenu(200, 18);
      plan.etapes.forEach(({ pressionFin }, i) => {
        reste -= airTotal([exacte.segments[i]!], 20);
        expect(pressionFin).toBe(Math.floor(pressionBloc(reste, 18)));
      });
      for (const duree of plan.paliers.map((p) => p.duree)) expect(Number.isInteger(duree)).toBe(true);
    }
  });

  it('n’ajoutent pas une minute pour un bruit de calcul', () => {
    // 42 m à 6 m/min partout, soit 7 min de trajet : la DTR tombe sur une minute entière dès qu'il y a un palier à 3 m.
    const { dtr, etapes } = planOuEchec({ profondeur: 42, duree: 30, vitesseRemontee: 6 });
    expect(dtr).toBe(Math.round(etapes.at(-1)!.fin - etapes[1]!.fin));
  });
});

describe('alertes', () => {
  const sansGaz = (modifs: object) =>
    codes({ limitePersonnelle: 60, duree: 15, ...modifs });

  it('narcose au-delà de 30 m, essoufflement au-delà de 39 m', () => {
    expect(sansGaz({ profondeur: 30 })).toEqual([]);
    expect(sansGaz({ profondeur: 30.1 })).toEqual(['narcose']);
    expect(sansGaz({ profondeur: 39 })).toEqual(['narcose']);
    expect(sansGaz({ profondeur: 39.1 })).toEqual(['essoufflement']);
  });

  it('ppO2 au-delà de 1,4 bar', () => {
    const seuil = (1.4 / 0.209 - 1.01325) / 0.1010085;
    expect(seuil).toBeCloseTo(56.3, 1);
    expect(sansGaz({ profondeur: seuil - 0.01 })).not.toContain('ppo2');
    expect(sansGaz({ profondeur: seuil + 0.01 })).toContain('ppo2');
  });

  it('limite personnelle', () => {
    expect(sansGaz({ profondeur: 20, limitePersonnelle: 20 })).toEqual([]);
    expect(sansGaz({ profondeur: 20.1, limitePersonnelle: 20 })).toEqual(['limite-personnelle']);
  });
});

describe('refus', () => {
  it('ne rend aucun élément de plan', () => {
    expect(Object.keys(refusOuEchec({ profondeur: 61 }))).toEqual(['statut', 'motifs']);
  });

  it('refuse une plongée dans les 12 h et une saisie vide', () => {
    expect(refusOuEchec({ plongeeRecente: true }).motifs[0]!.code).toBe('plongee-recente');
    expect(refusOuEchec({ profondeur: undefined }).motifs[0]!.champ).toBe('profondeur');
  });

  it('refuse juste au-delà d’une ppO2 de 1,6 bar', () => {
    const seuil = (1.6 / 0.209 - 1.01325) / 0.1010085;
    expect(ppO2(seuil)).toBeCloseTo(1.6, 10);
    expect(verifierPpO2(seuil - 0.01)).toEqual([]);
    expect(verifierPpO2(seuil + 0.01)).toMatchObject([{ code: 'ppo2', champ: 'profondeur' }]);
    // À l'air, 63 m reste en dessous.
    expect(verifierPpO2(63)).toEqual([]);
  });

  it('refuse une durée trop courte pour descendre et remonter, en donnant la plus courte possible', () => {
    for (const profondeur of [10, 30, 59, 60]) {
      const motif = refusOuEchec({ profondeur, duree: 5 }).motifs[0]!;
      expect(motif).toMatchObject({ code: 'duree', champ: 'duree' });
      const minimum = Number(/au moins (\d+) min/.exec(motif.message)![1]);
      expect(refusOuEchec({ profondeur, duree: minimum - 0.1 }).motifs[0]!.code).toBe('duree');
      expect(planOuEchec({ profondeur, duree: minimum, volumeBloc: 30, pressionDepart: 300 }).dureeTotale).toBe(minimum);
    }
  });

  it('garde la remontée dans le domaine testé, 60 min au plus, jusqu’à la plus longue plongée', () => {
    for (const reglages of [{}, { gfBas: 20, gfHaut: 70 }]) {
      for (const profondeur of [10, 30, 45, 60]) {
        const plan = planOuEchec({ profondeur, limitePersonnelle: 60, duree: BORNES.duree.max, volumeBloc: 30, pressionDepart: 300, ...reglages });
        expect(plan.dtr).toBeLessThanOrEqual(60);
        expect(plan.dureeTotale).toBeLessThanOrEqual(60);
      }
    }
  });
});
