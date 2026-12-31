import type { Etape, Palier, Plan, Saisie } from '../moteur/index.ts';

const FORMAT = new Intl.NumberFormat('fr-FR', { useGrouping: false, maximumFractionDigits: 6 });
/** Une microseconde, en secondes : absorbe le bruit de calcul avant un arrondi. */
const BRUIT = 1e-6;

/** Écrit un nombre sans l'arrondir, à part le bruit de calcul (23,200000000000003). */
export function nombre(valeur: number): string {
  return FORMAT.format(valeur);
}

/** Lit un nombre tapé au clavier, avec une virgule ou un point. Rien d'autre n'est accepté. */
export function lireNombre(texte: string): number | undefined {
  const propre = texte.trim();
  return /^\d+([.,]\d+)?$/.test(propre) ? Number(propre.replace(',', '.')) : undefined;
}

/** « 22:54 », en minutes et secondes. */
function horaire(minutes: number, arrondi: (secondes: number) => number): string {
  const secondes = arrondi(minutes * 60);
  return `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, '0')}`;
}

/**
 * Temps écoulé au début et à la fin de chaque étape, à la seconde. Du côté prudent : on quitte le
 * fond plutôt trop tôt, et un palier plutôt trop tard.
 */
export function horaires(etapes: readonly Etape[]): { debut: string; fin: string }[] {
  let debut = '0:00';
  return etapes.map(({ type, fin }) => {
    const ligne = {
      debut,
      fin: horaire(fin, type === 'fond' ? (s) => Math.floor(s + BRUIT) : (s) => Math.ceil(s - BRUIT)),
    };
    debut = ligne.fin;
    return ligne;
  });
}

/**
 * Moment de quitter le fond, en minutes entières depuis l'immersion, plutôt trop tôt. Tiré des
 * étapes, qui ont le même sens dans toutes les versions.
 */
export function finDuFond(etapes: readonly Etape[]): string {
  return `${Math.floor(etapes[1]!.fin + BRUIT)} min`;
}

export function nomEtape({ type, profondeurFin }: Etape): string {
  const profondeur = `${nombre(profondeurFin)} m`;
  if (type === 'descente') return `Descente à ${profondeur}`;
  if (type === 'fond') return `Fond à ${profondeur}`;
  if (type === 'palier') return `Palier à ${profondeur}`;
  return profondeurFin === 0 ? 'Remontée en surface' : `Remontée à ${profondeur}`;
}

/** Ce qu'il faut savoir d'un palier en plus de sa profondeur. */
export function detailPalier({ type, duree, complement }: Palier): string {
  if (type === 'securite') return `${duree} min, palier de sécurité`;
  return complement > 0 ? `${duree} min, dont ${complement} min ajoutées par prudence` : `${duree} min`;
}

export function resumePaliers(paliers: readonly Palier[]): string {
  return paliers
    .map(({ type, profondeur, duree }) => {
      const texte = `${duree} min à ${nombre(profondeur)} m`;
      return type === 'securite' ? `${texte} (sécurité)` : texte;
    })
    .join(', ');
}

/** Pourquoi la plongée ne peut pas être plus longue. */
export function limiteDuPlan({ limite, dureeTotale }: Plan, { duree }: Saisie): string {
  if (limite === 'gaz') return `Plongée de ${dureeTotale} min, limitée par ton gaz`;
  if (limite === 'duree') return `Plongée de ${dureeTotale} min, limitée par ta durée max de ${nombre(duree)} min`;
  return 'Réalisable avec le gaz prévu';
}

const DATE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

export function dateLisible(iso: string): string {
  return DATE.format(new Date(iso));
}
