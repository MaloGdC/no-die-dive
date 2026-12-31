import type { PlanEnregistre } from './depot.ts';
import { dateLisible, detailPalier, finDuFond, horaires, nomEtape, nombre, resumePaliers, titreSecours } from './formatage.ts';
import { AVERTISSEMENT } from './textes.ts';

/** Le plan complet en texte simple : lisible partout, même sans l'appli. */
export function texteDuPlan({ nom, creeLe, saisie, plan }: PlanEnregistre): string {
  const { gaz, reglages } = plan;
  const temps = horaires(plan.etapes);
  let palier = 0;
  const etapes = plan.etapes.map((etape, i) => {
    const detail = etape.type === 'palier' ? `, ${detailPalier(plan.paliers[palier++]!)}` : '';
    const { debut, fin } = temps[i]!;
    return `- ${nomEtape(etape)}${detail} : de ${debut} à ${fin}, bloc à ${etape.pressionFin} bar`;
  });
  const statut =
    plan.statut === 'realisable'
      ? 'Réalisable avec le gaz prévu.'
      : `NON RÉALISABLE : il manque ${gaz.barsManquants} bar au départ.`;

  return [
    AVERTISSEMENT,
    '',
    `No-die-dive : ${nom}`,
    `Calculé le ${dateLisible(creeLe)}, version ${reglages.version}`,
    '',
    statut,
    plan.mention,
    '',
    'PLONGÉE',
    `${nombre(saisie.profondeur)} m, ${nombre(saisie.duree)} min au total, à l’air, en mer`,
    'Valable seulement sans autre plongée dans les 12 h qui précèdent.',
    `Bloc de ${nombre(saisie.volumeBloc)} L à ${nombre(saisie.pressionDepart)} bar`,
    `Consommation ${nombre(saisie.consommation)} L/min, réserve ${nombre(saisie.reserve)} bar`,
    `Quitter le fond à ${finDuFond(plan.etapes)} de plongée ou à ${gaz.pressionQuitterFond} bar, au premier des deux`,
    `Remontée (DTR) ${plan.dtr} min, retour en surface à ${plan.dureeTotale} min`,
    '',
    'ÉTAPES (minutes:secondes)',
    ...etapes,
    '',
    'GAZ',
    `En quittant le fond : ${gaz.pressionFinFond} bar`,
    `En surface : ${gaz.pressionSurface} bar`,
    `Pour remonter à deux sur ce bloc : ${gaz.minimumPartage} bar`,
    `Palier en plus possible, réserve intacte : ${gaz.minutesPalierEnPlus} min`,
    '',
    'ALERTES',
    ...(plan.alertes.length > 0 ? plan.alertes.map(({ message }) => `- ${message}`) : ['Aucune']),
    '',
    'PLANS DE SECOURS (consommation augmentée de 50 %)',
    ...plan.secours.map(
      (s) =>
        `- ${titreSecours(s)}. ${s.depassementAccidentel ? 'Dépassement accidentel. ' : ''}` +
        `Paliers : ${resumePaliers(s.paliers)}. DTR ${s.dtr} min. Sortie à ${s.pressionSurface} bar, ` +
        `gaz ${s.gazSuffisant ? 'suffisant' : 'INSUFFISANT'}.`,
    ),
    '',
    'RÉGLAGES',
    `${reglages.algorithme}, GF ${nombre(reglages.gfBas)}/${nombre(reglages.gfHaut)}`,
    `Descente ${nombre(reglages.vitesseDescente)} m/min, remontée ${nombre(reglages.vitesseRemontee)} m/min, ` +
      `${nombre(reglages.vitesseEntrePaliers)} m/min entre les paliers`,
    `Partage de gaz : ${nombre(saisie.facteurPartage)} fois ta consommation. ` +
      `Limite personnelle : ${nombre(saisie.limitePersonnelle)} m`,
    '',
  ].join('\n');
}

function nomDeFichier(nom: string): string {
  const propre = nom
    .normalize('NFD')
    .replace(/[^\w ,-]/g, '')
    .replace(/[ ,]+/g, '-')
    .toLowerCase();
  return `plan-${propre}.txt`;
}

export function exporter(enregistre: PlanEnregistre): Promise<boolean> {
  return envoyer(new File([texteDuPlan(enregistre)], nomDeFichier(enregistre.nom), { type: 'text/plain' }));
}

/** Feuille de partage de l'iPhone si elle existe, sinon téléchargement. Rend faux en cas d'échec. */
export async function envoyer(fichier: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier] });
      return true;
    } catch (erreur) {
      // Fermer la feuille de partage n'est pas un échec.
      return (erreur as Error).name === 'AbortError';
    }
  }
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(fichier);
  lien.download = fichier.name;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 60_000);
  return true;
}
