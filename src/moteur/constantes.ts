/** Version de l'appli, inscrite sur chaque plan. Identique à celle de package.json (testé). */
export const VERSION = '0.2.0';

/** Pression atmosphérique au niveau de la mer (bar). */
export const PRESSION_SURFACE = 1.01325;
/** Pression ajoutée par mètre d'eau de mer : 1,03 kg/L × 9,80665 m/s² (bar/m). */
export const BAR_PAR_METRE = 0.1010085;
/** Pression de vapeur d'eau dans les poumons, valeur de Bühlmann (bar). */
export const VAPEUR_EAU = 0.0627;

/** Fractions de l'air. L'argon est compté avec l'azote. */
export const FRACTION_O2_AIR = 0.209;
export const FRACTION_N2_AIR = 1 - FRACTION_O2_AIR;

/** Hypothèses fixes du cahier des charges. Vitesses en m/min, durées en minutes. */
export const VITESSE_DESCENTE = 20;
export const VITESSE_ENTRE_PALIERS = 6;
export const ESPACEMENT_PALIERS = 3;
export const PROFONDEUR_PALIER_SECURITE = 5;
export const DUREE_PALIER_SECURITE = 3;
export const DUREE_RESOLUTION_PROBLEME = 2;

/** Écarts des plans de secours. */
export const SECOURS_PROFONDEUR = 3;
export const SECOURS_DUREE = 5;
export const SECOURS_CONSOMMATION = 1.5;

/** Seuils de refus et d'alerte. */
export const PROFONDEUR_MAX = 60;
export const DTR_MAX = 60;
export const PPO2_REFUS = 1.6;
export const PPO2_ALERTE = 1.4;
export const PROFONDEUR_ALERTE_NARCOSE = 30;
export const PROFONDEUR_ALERTE_ESSOUFFLEMENT = 39;

export const MENTION_PERMANENTE =
  'Suis ton ordinateur. S’il demande plus de paliers que ce plan, fais-les.';

export function pressionAmbiante(profondeur: number): number {
  return PRESSION_SURFACE + profondeur * BAR_PAR_METRE;
}
