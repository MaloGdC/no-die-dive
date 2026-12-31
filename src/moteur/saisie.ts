export interface Saisie {
  /** Plongée dans les 12 dernières heures. */
  readonly plongeeRecente: boolean;
  /** Site en mer, au niveau de la mer. */
  readonly enMer: boolean;
  /** Mètres. */
  readonly profondeur: number;
  /** Minutes, de l'immersion à la sortie de l'eau. Un maximum : la plongée peut être plus courte. */
  readonly duree: number;
  /** Litres. */
  readonly volumeBloc: number;
  /** Bar. */
  readonly pressionDepart: number;
  /** Mètres. */
  readonly limitePersonnelle: number;
  /** Litres par minute, en équivalent surface. */
  readonly consommation: number;
  /** Bar. */
  readonly reserve: number;
  /** Pour cent. */
  readonly gfBas: number;
  readonly gfHaut: number;
  /** Mètres par minute. */
  readonly vitesseRemontee: number;
  /** Consommation du binôme en partage de gaz, en multiple de `consommation`. */
  readonly facteurPartage: number;
}

type ChampNumerique = Exclude<keyof Saisie, 'plongeeRecente' | 'enMer'>;

export const VALEURS_PAR_DEFAUT = {
  consommation: 20,
  reserve: 50,
  gfBas: 80,
  gfHaut: 80,
  vitesseRemontee: 10,
  facteurPartage: 3,
} as const satisfies Partial<Saisie>;

export const BORNES: Readonly<
  Record<ChampNumerique, { readonly nom: string; readonly min: number; readonly max: number; readonly unite: string }>
> = {
  profondeur: { nom: 'Profondeur max', min: 10, max: 60, unite: 'm' },
  // La remontée, forcément plus courte, reste dans le domaine testé : 60 min au plus.
  duree: { nom: 'Durée max', min: 5, max: 60, unite: 'min' },
  volumeBloc: { nom: 'Volume du bloc', min: 6, max: 30, unite: 'L' },
  pressionDepart: { nom: 'Pression de départ', min: 100, max: 300, unite: 'bar' },
  limitePersonnelle: { nom: 'Limite de profondeur personnelle', min: 10, max: 60, unite: 'm' },
  consommation: { nom: 'Consommation en surface', min: 10, max: 40, unite: 'L/min' },
  reserve: { nom: 'Réserve à la sortie', min: 30, max: 100, unite: 'bar' },
  gfBas: { nom: 'GF bas', min: 20, max: 85, unite: '%' },
  gfHaut: { nom: 'GF haut', min: 70, max: 85, unite: '%' },
  vitesseRemontee: { nom: 'Vitesse de remontée', min: 6, max: 12, unite: 'm/min' },
  facteurPartage: { nom: 'Facteur de partage de gaz', min: 3, max: 5, unite: '× ta consommation' },
};

export interface MotifRefus {
  readonly code: 'plongee-recente' | 'hors-mer' | 'saisie' | 'ppo2' | 'duree' | 'gaz';
  /** Champ en cause, quand il y en a un. */
  readonly champ?: keyof Saisie;
  readonly message: string;
}

/** Contrôle une saisie venue de l'extérieur, sans rien supposer de son contenu. */
export function verifierSaisie(brute: Readonly<Partial<Record<keyof Saisie, unknown>>>): MotifRefus[] {
  const motifs: MotifRefus[] = [];
  if (brute.plongeeRecente !== false) {
    motifs.push({
      code: 'plongee-recente',
      champ: 'plongeeRecente',
      message:
        brute.plongeeRecente === true
          ? 'Plongée dans les 12 dernières heures : l’appli ne calcule pas les successives.'
          : 'Indique si tu as plongé dans les 12 dernières heures.',
    });
  }
  if (brute.enMer !== true) {
    motifs.push({
      code: 'hors-mer',
      champ: 'enMer',
      message:
        brute.enMer === false
          ? 'L’appli ne calcule que les plongées en mer, au niveau de la mer.'
          : 'Indique si le site est en mer.',
    });
  }

  for (const champ of Object.keys(BORNES) as ChampNumerique[]) {
    const { nom, min, max, unite } = BORNES[champ];
    const valeur = brute[champ];
    if (typeof valeur !== 'number' || !(valeur >= min && valeur <= max)) {
      motifs.push({
        code: 'saisie',
        champ,
        message: `${nom} : entre une valeur de ${min} à ${max} ${unite}.`,
      });
    }
  }
  if (motifs.length > 0) return motifs;

  const saisie = brute as Saisie;
  if (saisie.gfBas > saisie.gfHaut) {
    motifs.push({ code: 'saisie', champ: 'gfBas', message: 'Le GF bas ne peut pas dépasser le GF haut.' });
  }
  if (saisie.reserve >= saisie.pressionDepart) {
    motifs.push({
      code: 'saisie',
      champ: 'reserve',
      message: 'La réserve doit être inférieure à la pression de départ.',
    });
  }
  return motifs;
}
