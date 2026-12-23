import type { Plongee } from '../../src/app/carnet/plongee.ts';

export const ID = 'a'.repeat(24);

/** Une plongée inventée. Conso : 15 × 150 / (45 × 2,2) = 22,73 L/min. */
export function plongeeInventee(modifs: Partial<Plongee> = {}): Plongee {
  return {
    format: 1,
    id: ID,
    modifieLe: '2026-07-14T12:00:00.000Z',
    date: '2026-07-14',
    heure: '09:30',
    lieu: 'Rocher imaginaire',
    binome: 'Camille',
    paliers: '3 min à 5 m',
    notes: 'Deux mérous.\nEau à 19 °C.',
    profondeurMax: 20.5,
    duree: 45,
    profondeurMoyenne: 12,
    volumeBloc: 15,
    pressionDebut: 200,
    pressionFin: 50,
    ...modifs,
  };
}
