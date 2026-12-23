import { type Plan, VALEURS_PAR_DEFAUT, planifier } from '../../moteur/index.ts';
import { melanger } from '../cours/qcm.ts';
import { finDuFond, horaires, resumePaliers } from '../formatage.ts';
import { type Exercice, auHasard } from './exercice.ts';

/** Des plongées de la zone 25 à 40 m, avec assez de gaz pour la plupart. */
const PLONGEES = [25, 30, 35, 40].flatMap((profondeur) =>
  [10, 15, 20, 25].flatMap((tempsFond) => [200, 230].map((pressionDepart) => ({ profondeur, tempsFond, pressionDepart }))),
);

/** Un plan calculé par le moteur, réalisable et avec au moins un palier obligatoire. */
function planAuHasard(): Plan {
  for (const plongee of melanger(PLONGEES)) {
    const plan = planifier({
      ...VALEURS_PAR_DEFAUT,
      ...plongee,
      volumeBloc: 18,
      limitePersonnelle: 40,
      plongeeRecente: false,
      enMer: true,
    });
    if (plan.statut === 'realisable' && plan.paliers.some(({ type }) => type !== 'securite')) return plan;
  }
  throw new Error('Aucune plongée réalisable');
}

/** Dans l'ordre des plans de secours du moteur. */
const IMPREVUS = [
  'Finalement, tu as dépassé la profondeur prévue de 3 m.',
  'Finalement, tu es au fond depuis 5 min de trop.',
  'Finalement, tu as dépassé la profondeur de 3 m et le temps de 5 min.',
];

const minutesDuFond = (plan: Plan) => Number.parseInt(finDuFond(plan.etapes), 10);

export function totalPaliers(): Exercice {
  const plan = planAuHasard();
  const durees = plan.paliers.map(({ duree }) => duree);
  const somme = durees.length > 1 ? `${durees.join(' + ')} = ` : '';
  const total = durees.reduce((a, b) => a + b, 0);
  return {
    type: 'nombre',
    plan,
    enonce: 'Combien de minutes de paliers fais-tu en tout ?',
    correction: [`Paliers : ${resumePaliers(plan.paliers)}.`, `Total : ${somme}${total} min.`],
    exact: total,
    unite: 'min',
    sens: 'haut',
    pas: 1,
  };
}

export function dureeRemontee(): Exercice {
  const plan = planAuHasard();
  const temps = horaires(plan.etapes);
  return {
    type: 'nombre',
    plan,
    enonce: 'Quelle est la durée totale de remontée (DTR), à la minute supérieure ?',
    correction: [
      'La DTR va du départ du fond à l’arrivée en surface, paliers compris.',
      `Tu quittes le fond à ${temps[1]!.fin} et tu sors à ${temps.at(-1)!.fin}. À la minute supérieure : ${plan.dtr} min.`,
    ],
    exact: plan.etapes.at(-1)!.fin - plan.etapes[1]!.fin,
    unite: 'min',
    sens: 'haut',
    pas: 1,
  };
}

export function limiteDuFond(): Exercice {
  const plan = planAuHasard();
  const minutes = minutesDuFond(plan);
  const bars = plan.gaz.pressionQuitterFond;
  const cas = auHasard([
    { temps: minutes - 4, reste: bars - 5, raison: `La limite de ${bars} bar est dépassée, même s’il reste du temps.` },
    { temps: minutes, reste: bars + 20, raison: `Les ${minutes} min sont atteintes, même s’il te reste du gaz.` },
    { temps: minutes - 5, reste: bars + 30, raison: '' },
  ]);
  return {
    type: 'choix',
    enonce:
      `Ton plan dit : quitter le fond à ${minutes} min de plongée ou à ${bars} bar, au premier des deux. ` +
      `Tu en es à ${cas.temps} min et ${cas.reste} bar. Que fais-tu ?`,
    choix: [
      { texte: 'Je quitte le fond maintenant', juste: cas.raison !== '' },
      { texte: 'Je peux encore rester un peu', juste: cas.raison === '' },
    ],
    correction: [cas.raison || 'Aucune des deux limites n’est atteinte. Continue à surveiller le temps et la pression.'],
  };
}

export function planDeSecours(): Exercice {
  const plan = planAuHasard();
  const imprevu = auHasard([0, 1, 2]);
  const secours = plan.secours[imprevu]!;
  const bonne = resumePaliers(secours.paliers);
  const propositions = new Set([plan, ...plan.secours].map(({ paliers }) => resumePaliers(paliers)));
  return {
    type: 'choix',
    donnees: [
      `Plan prévu : ${resumePaliers(plan.paliers)}`,
      ...plan.secours.map(({ nom, paliers }) => `Secours, ${nom} : ${resumePaliers(paliers)}`),
    ],
    enonce: `${IMPREVUS[imprevu]} Quels paliers fais-tu, si ton ordinateur n’en demande pas plus ?`,
    choix: melanger([...propositions]).map((texte) => ({ texte, juste: texte === bonne })),
    correction: [`C’est le plan de secours « ${secours.nom} » : ${bonne}.`],
  };
}

export function ordinateurPlusExigeant(): Exercice {
  const { profondeur, duree } = planAuHasard().paliers.at(-1)!;
  const demande = duree + auHasard([2, 3, 4, 5]);
  return {
    type: 'choix',
    enonce:
      `Ton plan prévoit ${duree} min à ${profondeur} m. Au palier, ton ordinateur en demande ${demande}. ` +
      'Combien de temps restes-tu ?',
    choix: melanger([
      { texte: `${demande} min`, juste: true },
      { texte: `${duree} min`, juste: false },
      { texte: `${duree + 1} min`, juste: false },
    ]),
    correction: [
      'Ton ordinateur a mesuré ta vraie plongée, le plan ne faisait que la prévoir. S’il demande plus de paliers, fais-les.',
    ],
  };
}

export const EXERCICES_PLAN: readonly (() => Exercice)[] = [
  totalPaliers,
  dureeRemontee,
  limiteDuFond,
  planDeSecours,
  ordinateurPlusExigeant,
];
