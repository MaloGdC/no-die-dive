import { describe, expect, it } from 'vitest';
import {
  type Profil,
  calculerRemontee,
  limiteSansPalier,
  paliersObligatoires,
  plafond,
  respecteLesLimites,
  tensionMax,
  tissusApres,
} from '../../src/moteur/decompression.ts';
import { COMPARTIMENTS, exposer, tissusEnSurface } from '../../src/moteur/tissus.ts';

const profil = (modifs: Partial<Profil> = {}): Profil => ({
  profondeur: 40,
  tempsFond: 20,
  gradients: { bas: 0.8, haut: 0.8 },
  vitesseRemontee: 10,
  ...modifs,
});

describe('tensions maximales', () => {
  it('valent la pression ambiante à GF 0 et la limite de Bühlmann à GF 1', () => {
    const compartiment = COMPARTIMENTS[4]!;
    expect(tensionMax(compartiment, 2, 0)).toBe(2);
    expect(tensionMax(compartiment, 2, 1)).toBeCloseTo(0.62 + 2 / 0.8126, 12);
  });

  it('sont l’inverse du plafond', () => {
    const tensions = COMPARTIMENTS.map((c) => tensionMax(c, 1.9, 0.8));
    expect(plafond(tensions, 0.8)).toBeCloseTo(1.9, 12);
  });
});

describe('calculerRemontee', () => {
  it('ajoute 3 min à 5 m quand aucun palier n’est obligatoire', () => {
    const { paliers, dtr } = calculerRemontee(profil({ profondeur: 20, tempsFond: 20 }));
    expect(paliers).toEqual([{ type: 'securite', profondeur: 5, duree: 3, complement: 3 }]);
    // 15 m à 10 m/min, 3 min, puis 5 m à 6 m/min.
    expect(dtr).toBeCloseTo(1.5 + 3 + 5 / 6, 10);
  });

  it('complète à 3 min des paliers obligatoires plus courts', () => {
    const court = profil({ profondeur: 30, tempsFond: 14 });
    expect(paliersObligatoires(court)).toEqual([[3, 1]]);
    expect(calculerRemontee(court).paliers).toEqual([
      { type: 'obligatoire', profondeur: 3, duree: 3, complement: 2 },
    ]);
  });

  it('ne complète pas au-delà de 3 min, et garde un total égal à celui de Bühlmann', () => {
    const long = profil();
    const { paliers } = calculerRemontee(long);
    expect(paliers.map((p) => [p.profondeur, p.duree])).toEqual(paliersObligatoires(long));
    expect(paliers.every((p) => p.complement === 0 && p.type === 'obligatoire')).toBe(true);
  });

  it('enchaîne les étapes sans trou, du départ à la surface', () => {
    const { segments, dtr } = calculerRemontee(profil({ profondeur: 38 }));
    expect(segments.slice(0, 2).map((s) => s.type)).toEqual(['descente', 'fond']);
    // 38 m à 20 m/min, puis les 20 min demandées, entières, au fond.
    expect(segments[0]!.fin).toBeCloseTo(1.9, 10);
    expect(segments[1]!.fin - segments[1]!.debut).toBeCloseTo(20, 10);
    expect(segments[0]!.profondeurDebut).toBe(0);
    expect(segments.at(-1)!.profondeurFin).toBe(0);
    for (let i = 1; i < segments.length; i++) {
      expect(segments[i]!.debut).toBe(segments[i - 1]!.fin);
      expect(segments[i]!.profondeurDebut).toBe(segments[i - 1]!.profondeurFin);
    }
    expect(segments.at(-1)!.fin - 21.9).toBeCloseTo(dtr, 10);
  });

  it('remonte à la vitesse choisie jusqu’au premier palier, puis à 6 m/min', () => {
    const { segments } = calculerRemontee(profil({ vitesseRemontee: 12 }));
    const vitesses = segments
      .filter((s) => s.type === 'remontee')
      .map((s) => (s.profondeurDebut - s.profondeurFin) / (s.fin - s.debut));
    expect(vitesses[0]).toBeCloseTo(12, 8);
    expect(vitesses.length).toBeGreaterThan(1);
    for (const vitesse of vitesses.slice(1)) expect(vitesse).toBeCloseTo(6, 8);
  });

  it('refuse un temps au fond nul ou invalide', () => {
    expect(() => calculerRemontee(profil({ tempsFond: 0 }))).toThrow(RangeError);
    expect(() => calculerRemontee(profil({ tempsFond: Number.NaN }))).toThrow(RangeError);
  });

  it('s’arrête au lieu de chercher sans fin quand la remontée est impossible', () => {
    const satures = tissusEnSurface().map(() => 9);
    expect(() => calculerRemontee(profil(), { tissus: satures })).toThrow('Remontée impossible');
  });
});

describe('respecteLesLimites', () => {
  it('accepte le plan calculé et rejette le même plan sans ses paliers', () => {
    const { segments } = calculerRemontee(profil());
    const { gradients } = profil();
    expect(respecteLesLimites(segments, gradients)).toBe(true);
    const directe = [
      ...segments.slice(0, 2),
      { type: 'remontee', profondeurDebut: 40, profondeurFin: 0, debut: 22, fin: 26 },
    ] as const;
    expect(respecteLesLimites(directe, gradients)).toBe(false);
  });

  it('rejette chaque palier raccourci d’une minute', () => {
    const { segments } = calculerRemontee(profil({ tempsFond: 25 }));
    const paliers = segments.filter((s) => s.type === 'palier');
    expect(paliers.length).toBeGreaterThan(1);
    for (const palier of paliers) {
      const raccourci = segments.map((s) => (s === palier ? { ...s, fin: s.fin - 1 } : s));
      expect(respecteLesLimites(raccourci, profil().gradients)).toBe(false);
    }
  });
});

describe('limiteSansPalier', () => {
  it('est la dernière minute de départ sans palier obligatoire, descente comprise', () => {
    const { tempsFond: _, ...sansTemps } = profil({ profondeur: 30 });
    const limite = limiteSansPalier(sansTemps);
    // La limite compte 1 min 30 de descente à 30 m.
    expect(paliersObligatoires({ ...sansTemps, tempsFond: limite - 1.5 })).toEqual([]);
    expect(paliersObligatoires({ ...sansTemps, tempsFond: limite - 0.5 })).not.toEqual([]);
  });

  it('s’arrête au maximum demandé', () => {
    const { tempsFond: _, ...sansTemps } = profil({ profondeur: 10 });
    expect(limiteSansPalier(sansTemps, 60)).toBe(60);
  });
});

it('tissusApres suit toute la plongée', () => {
  const { segments } = calculerRemontee(profil({ profondeur: 20 }));
  const attendues = segments.reduce(
    (t, s) => exposer(t, s.profondeurDebut, s.profondeurFin, s.fin - s.debut),
    tissusEnSurface(),
  );
  expect(tissusApres(segments)).toEqual(attendues);
});
