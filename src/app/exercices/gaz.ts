import { type Exercice, type ExerciceNombre, arrondi, auHasard } from './exercice.ts';

/**
 * Calculs de gaz tels qu'on les pose à la main : 1 bar tous les 10 m, et un air qui se comprime
 * sans limite. Le moteur est plus précis : ses résultats diffèrent un peu, et il ne sert pas ici.
 */

const FORMAT = new Intl.NumberFormat('fr-FR', { useGrouping: false, maximumFractionDigits: 2 });
const n = (valeur: number) => FORMAT.format(valeur);
const RESERVE = 50;
const VITESSE = 10;

const pression = (profondeur: number) => profondeur / 10 + 1;

function donnees() {
  return {
    conso: auHasard([15, 18, 20, 22, 25]),
    profondeur: auHasard([15, 20, 25, 30, 35, 40]),
    volume: auHasard([12, 15, 18]),
    depart: auHasard([180, 190, 200, 210, 220, 230]),
  };
}

const lignePression = (profondeur: number) =>
  `Pression à ${profondeur} m : ${profondeur} ÷ 10 + 1 = ${n(pression(profondeur))} bar.`;
const ligneConso = (conso: number, profondeur: number) =>
  `Consommation à ${profondeur} m : ${conso} × ${n(pression(profondeur))} = ${n(conso * pression(profondeur))} L/min.`;

type Resultat = Omit<ExerciceNombre, 'type' | 'enonce' | 'correction'>;

/** Ajoute la dernière ligne de la correction, avec l'arrondi prudent quand il y en a un. */
function exercice(enonce: string, lignes: string[], calcul: string, resultat: Resultat): ExerciceNombre {
  const { exact, sens, unite } = resultat;
  const prudent = n(arrondi(resultat));
  const suite = n(exact) === prudent ? '' : ` On arrondit vers le ${sens}, du côté prudent : ${prudent} ${unite}.`;
  return {
    type: 'nombre',
    enonce,
    correction: [...lignes, `${calcul} = ${n(exact)} ${unite}.${suite}`],
    ...resultat,
  };
}

export function consoAuFond(): Exercice {
  const { conso, profondeur } = donnees();
  return exercice(
    `Tu consommes ${conso} L/min en surface. Combien consommes-tu à ${profondeur} m, en L/min ?`,
    [lignePression(profondeur)],
    `Consommation : ${conso} × ${n(pression(profondeur))}`,
    { exact: conso * pression(profondeur), unite: 'L/min', sens: 'haut', pas: 1 },
  );
}

export function consoEnBars(): Exercice {
  const { conso, profondeur, volume } = donnees();
  const auFond = conso * pression(profondeur);
  return exercice(
    `Tu consommes ${conso} L/min en surface, avec un bloc de ${volume} L. ` +
      `De combien de bars ton manomètre baisse-t-il chaque minute à ${profondeur} m ?`,
    [lignePression(profondeur), ligneConso(conso, profondeur)],
    `Sur un bloc de ${volume} L : ${n(auFond)} ÷ ${volume}`,
    { exact: auFond / volume, unite: 'bar/min', sens: 'haut', pas: 0.1 },
  );
}

export function autonomie(): Exercice {
  const { conso, profondeur, volume, depart } = donnees();
  const auFond = conso * pression(profondeur);
  const air = (depart - RESERVE) * volume;
  return exercice(
    `Bloc de ${volume} L à ${depart} bar, réserve de ${RESERVE} bar, consommation de ${conso} L/min en surface. ` +
      `Quelle est ton autonomie à ${profondeur} m, sans compter la remontée ?`,
    [
      lignePression(profondeur),
      ligneConso(conso, profondeur),
      `Air disponible : (${depart} − ${RESERVE}) × ${volume} = ${air} L.`,
    ],
    `Autonomie : ${air} ÷ ${n(auFond)}`,
    { exact: air / auFond, unite: 'min', sens: 'bas', pas: 1 },
  );
}

export function pressionRestante(): Exercice {
  const { conso, profondeur, volume, depart } = donnees();
  const auFond = conso * pression(profondeur);
  // Jamais au-delà de la réserve : l'énoncé reste une plongée correcte.
  const possible = Math.floor(((depart - RESERVE) * volume) / auFond);
  const duree = auHasard([5, 8, 10, 12, 15, 20, 25].filter((d) => d <= possible));
  const bars = (auFond * duree) / volume;
  return exercice(
    `Bloc de ${volume} L à ${depart} bar en arrivant au fond, consommation de ${conso} L/min en surface. ` +
      `Quelle pression te reste-t-il après ${duree} min à ${profondeur} m ?`,
    [
      lignePression(profondeur),
      ligneConso(conso, profondeur),
      `Air consommé : ${n(auFond)} × ${duree} = ${n(auFond * duree)} L, soit ${n(auFond * duree)} ÷ ${volume} = ${n(bars)} bar.`,
    ],
    `Pression restante : ${depart} − ${n(bars)}`,
    { exact: depart - bars, unite: 'bar', sens: 'bas', pas: 1 },
  );
}

export function consoReelle(): Exercice {
  const { profondeur, volume } = donnees();
  const duree = auHasard([10, 12, 15, 20]);
  // Part d'une consommation plausible, pour un énoncé réaliste en bars entiers.
  const bars = Math.round((auHasard([14, 16, 18, 20, 22, 24]) * pression(profondeur) * duree) / volume);
  const litres = bars * volume;
  return exercice(
    `En ${duree} min à ${profondeur} m, tu as consommé ${bars} bar sur un bloc de ${volume} L. ` +
      'Quelle est ta consommation, ramenée en surface ?',
    [
      lignePression(profondeur),
      `Air consommé : ${bars} × ${volume} = ${litres} L, soit ${litres} ÷ ${duree} = ${n(litres / duree)} L/min à ${profondeur} m.`,
    ],
    `Ramenée en surface : ${n(litres / duree)} ÷ ${n(pression(profondeur))}`,
    { exact: litres / duree / pression(profondeur), unite: 'L/min', sens: 'haut', pas: 1 },
  );
}

export function gazDuPalier(): Exercice {
  const { conso, volume } = donnees();
  const profondeur = auHasard([3, 5, 6]);
  const duree = auHasard([3, 5, 8, 10, 15]);
  const auPalier = conso * pression(profondeur);
  return exercice(
    `Tu consommes ${conso} L/min en surface, avec un bloc de ${volume} L. ` +
      `Combien de bars te faut-il pour un palier de ${duree} min à ${profondeur} m ?`,
    [
      lignePression(profondeur),
      ligneConso(conso, profondeur),
      `Air nécessaire : ${n(auPalier)} × ${duree} = ${n(auPalier * duree)} L.`,
    ],
    `Sur un bloc de ${volume} L : ${n(auPalier * duree)} ÷ ${volume}`,
    { exact: (auPalier * duree) / volume, unite: 'bar', sens: 'haut', pas: 1 },
  );
}

export function quitterLeFond(): Exercice {
  const { conso, profondeur, volume } = donnees();
  const duree = auHasard([3, 5, 8]);
  const montee = profondeur / VITESSE;
  const moyenne = pression(profondeur / 2);
  const airMontee = conso * moyenne * montee;
  const airPalier = conso * pression(3) * duree;
  const bars = (airMontee + airPalier) / volume;
  const { correction, ...reste } = exercice(
    `Tu es à ${profondeur} m avec un bloc de ${volume} L et tu consommes ${conso} L/min en surface. ` +
      `Tu remontes à ${VITESSE} m/min, avec ${duree} min de palier à 3 m, et tu veux sortir avec ${RESERVE} bar. ` +
      'À quelle pression dois-tu quitter le fond, au plus tard ?',
    [
      `Remontée : ${profondeur} ÷ ${VITESSE} = ${n(montee)} min, à ${n(profondeur / 2)} m en moyenne, soit ${n(moyenne)} bar.`,
      `Air de la remontée : ${conso} × ${n(moyenne)} × ${n(montee)} = ${n(airMontee)} L.`,
      `Air du palier : ${conso} × ${n(pression(3))} × ${duree} = ${n(airPalier)} L.`,
      `Total : ${n(airMontee + airPalier)} L, soit ${n(airMontee + airPalier)} ÷ ${volume} = ${n(bars)} bar.`,
    ],
    `Avec la réserve : ${n(bars)} + ${RESERVE}`,
    { exact: bars + RESERVE, unite: 'bar', sens: 'haut', pas: 1 },
  );
  const partage = 'Ce calcul vaut pour une seule personne : pour remonter à deux sur ton bloc, il faut bien plus.';
  return { ...reste, correction: [...correction, partage] };
}

export const EXERCICES_GAZ: readonly (() => Exercice)[] = [
  consoAuFond,
  consoEnBars,
  autonomie,
  pressionRestante,
  consoReelle,
  gazDuPalier,
  quitterLeFond,
];
