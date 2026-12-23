import { describe, expect, it } from 'vitest';
import paquet from '../../package.json' with { type: 'json' };
import { calculerRemontee } from '../../src/moteur/decompression.ts';
import { airTotal, contenu, pressionBloc } from '../../src/moteur/gaz.ts';
import { MENTION_PERMANENTE, VERSION } from '../../src/moteur/index.ts';
import { ppO2, verifierPpO2 } from '../../src/moteur/planificateur.ts';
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
    // 2 min de descente à 40 m, 20 min au fond.
    expect(plan.etapes[1]!.fin).toBeCloseTo(22, 10);
    expect(plan.dureeTotale).toBe(22 + plan.dtr);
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
    const { segments } = calculerRemontee({
      profondeur: 20,
      tempsFond: 22,
      gradients: { bas: 0.8, haut: 0.8 },
      vitesseRemontee: 10,
    });
    const attente = 60 * (1.01325 + 20 * 0.1010085) * 2;
    const attendu = pressionBloc(attente + airTotal(segments.slice(2), 60), 15);
    expect(planOuEchec().gaz.minimumPartage).toBe(Math.ceil(attendu));
  });

  it('retient la règle la plus exigeante pour quitter le fond', () => {
    const partage = planOuEchec({ reserve: 30 }).gaz;
    expect(partage.pressionQuitterFond).toBe(partage.minimumPartage);
    const reserve = planOuEchec({ volumeBloc: 30, reserve: 100 }).gaz;
    expect(reserve.pressionQuitterFond).toBeGreaterThan(reserve.minimumPartage);
    expect(reserve.pressionQuitterFond).toBeGreaterThan(100);
  });

  it('devient réalisable avec les bars manquants annoncés, et pas avec un de moins', () => {
    for (const volumeBloc of [12, 15, 18]) {
      const { statut, gaz } = planOuEchec({ volumeBloc, pressionDepart: 110 });
      expect(statut).toBe('non-realisable');
      const necessaire = 110 + gaz.barsManquants;
      expect(planOuEchec({ volumeBloc, pressionDepart: necessaire - 1 }).statut).toBe('non-realisable');
      const juste = planOuEchec({ volumeBloc, pressionDepart: necessaire });
      expect(juste.statut).toBe('realisable');
      expect(juste.gaz.barsManquants).toBe(0);
    }
  });

  it('n’accepte jamais un plan dont les chiffres affichés disent le contraire', () => {
    for (let pressionDepart = 100; pressionDepart <= 230; pressionDepart++) {
      const { statut, gaz } = planOuEchec({ pressionDepart });
      if (statut === 'realisable') {
        expect(gaz.pressionFinFond).toBeGreaterThanOrEqual(gaz.pressionQuitterFond);
        expect(gaz.pressionSurface).toBeGreaterThanOrEqual(50);
      } else {
        expect(gaz.barsManquants).toBeGreaterThan(0);
      }
    }
  });

  it('refuse aussi un plan qui entame seulement la réserve', () => {
    const plan = planOuEchec({ volumeBloc: 30, reserve: 100, pressionDepart: 140 });
    expect(plan.gaz.pressionFinFond).toBeGreaterThan(plan.gaz.minimumPartage);
    expect(plan.gaz.pressionSurface).toBeLessThan(100);
    expect(plan.statut).toBe('non-realisable');
  });

  it('donne les minutes de palier en plus sans entamer la réserve', () => {
    const { gaz, paliers, etapes } = planOuEchec({ profondeur: 40, volumeBloc: 24 });
    const parMinute = 20 * (1.01325 + paliers[0]!.profondeur * 0.1010085);
    const enPlus = contenu(200, 24) - airTotal(etapes, 20) - contenu(50, 24);
    expect(gaz.minutesPalierEnPlus).toBeGreaterThan(0);
    expect(gaz.minutesPalierEnPlus).toBe(Math.floor(enPlus / parMinute));
    expect(planOuEchec({ pressionDepart: 100 }).gaz.minutesPalierEnPlus).toBe(0);
  });
});

describe('arrondis', () => {
  it('vont toujours du côté prudent', () => {
    for (const profondeur of [12, 25, 38, 47]) {
      const modifs = { profondeur, tempsFond: 12, volumeBloc: 18, limitePersonnelle: 60 };
      const plan = planOuEchec(modifs);
      const exacte = calculerRemontee({
        profondeur,
        tempsFond: 12,
        gradients: { bas: 0.8, haut: 0.8 },
        vitesseRemontee: 10,
      });
      expect(plan.dtr).toBe(Math.ceil(exacte.dtr - 1e-9));
      let reste = contenu(200, 18);
      plan.etapes.forEach(({ pressionFin }, i) => {
        reste -= airTotal([exacte.segments[i]!], 20);
        expect(pressionFin).toBe(Math.floor(pressionBloc(reste, 18)));
      });
      for (const { dtr, pressionSurface } of plan.secours) {
        expect(Number.isInteger(dtr) && Number.isInteger(pressionSurface)).toBe(true);
      }
      for (const duree of plan.paliers.map((p) => p.duree)) expect(Number.isInteger(duree)).toBe(true);
    }
  });

  it('n’ajoutent pas une minute pour un bruit de calcul', () => {
    // 42 m à 6 m/min partout, soit 7 min de trajet : la DTR tombe sur une minute entière dès qu'il y a un palier à 3 m.
    const { dtr, etapes } = planOuEchec({ profondeur: 42, tempsFond: 12, vitesseRemontee: 6 });
    expect(dtr).toBe(Math.round(etapes.at(-1)!.fin - etapes[1]!.fin));
  });
});

describe('plans de secours', () => {
  it('calcule les trois variantes, avec 50 % de consommation en plus', () => {
    const { secours } = planOuEchec({ profondeur: 30, tempsFond: 15 });
    expect(secours.map((s) => [s.profondeur, s.tempsFond])).toEqual([
      [33, 15],
      [30, 20],
      [33, 20],
    ]);
    const direct = planOuEchec({ profondeur: 33, tempsFond: 15, consommation: 30 });
    expect(secours[0]!.paliers).toEqual(direct.paliers);
    expect(secours[0]!.pressionSurface).toBeCloseTo(direct.gaz.pressionSurface, 8);
  });

  it('alerte quand la réserve ne tient pas', () => {
    const large = planOuEchec({ volumeBloc: 30 });
    expect(large.secours.every((s) => s.gazSuffisant)).toBe(true);
    expect(large.alertes).toEqual([]);
    const juste = planOuEchec({ volumeBloc: 12 });
    const insuffisants = juste.secours.filter((s) => !s.gazSuffisant);
    expect(insuffisants.length).toBeGreaterThan(0);
    expect(juste.alertes.filter((a) => a.code === 'secours-gaz')).toHaveLength(insuffisants.length);
  });

  it('marque un dépassement accidentel au-delà de 60 m seulement', () => {
    const marques = (profondeur: number) =>
      planOuEchec({ profondeur, tempsFond: 5 }).secours.map((s) => s.depassementAccidentel);
    expect(marques(60)).toEqual([true, false, true]);
    expect(marques(57)).toEqual([false, false, false]);
  });
});

describe('alertes', () => {
  const sansGaz = (modifs: object) =>
    codes({ limitePersonnelle: 60, tempsFond: 5, ...modifs }).filter((c) => c !== 'secours-gaz');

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
    // À l'air, même un dépassement accidentel à 63 m reste en dessous.
    expect(verifierPpO2(63)).toEqual([]);
  });

  it('refuse une DTR de plus de 60 min, en disant pour quelle plongée', () => {
    const base = { ...SAISIE, profondeur: 40, limitePersonnelle: 60 };
    const dtr = (tempsFond: number) =>
      calculerRemontee({
        profondeur: 40,
        tempsFond,
        gradients: { bas: 0.8, haut: 0.8 },
        vitesseRemontee: 10,
      }).dtr;
    let temps = 5;
    while (dtr(temps + 1) <= 60) temps++;
    expect(refusOuEchec({ ...base, tempsFond: temps + 1 }).motifs).toMatchObject([
      { code: 'dtr', message: expect.stringContaining('la plongée prévue') },
    ]);
    expect(refusOuEchec({ ...base, tempsFond: temps }).motifs).toMatchObject([
      { code: 'dtr', message: expect.stringContaining('plan de secours') },
    ]);
  });
});
