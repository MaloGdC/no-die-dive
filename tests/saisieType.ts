import { type Plan, type Refus, type Saisie, VALEURS_PAR_DEFAUT, planifier } from '../src/moteur/index.ts';

/** Une plongée facile et valide, à modifier champ par champ. */
export const SAISIE: Saisie = {
  ...VALEURS_PAR_DEFAUT,
  plongeeRecente: false,
  enMer: true,
  profondeur: 20,
  tempsFond: 20,
  volumeBloc: 15,
  pressionDepart: 200,
  limitePersonnelle: 40,
};

export function planOuEchec(modifs: Partial<Saisie> = {}): Plan {
  const resultat = planifier({ ...SAISIE, ...modifs });
  if (resultat.statut === 'refus') throw new Error(`Refus inattendu : ${resultat.motifs[0]!.message}`);
  return resultat;
}

export function refusOuEchec(modifs: Partial<Record<keyof Saisie, unknown>>): Refus {
  const resultat = planifier({ ...SAISIE, ...modifs });
  if (resultat.statut !== 'refus') throw new Error('Un refus était attendu');
  return resultat;
}
