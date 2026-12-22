import type { Plan, Saisie } from '../../moteur/index.ts';
import { nombre, resumePaliers } from '../formatage.ts';

const LARGEUR = 360;
const HAUTEUR = 132;
const HAUT = 8;
const BAS = 24;

/** Le profil prévu. Les mêmes valeurs sont dans le tableau des étapes. */
export function Profil({ saisie, plan }: { readonly saisie: Saisie; readonly plan: Plan }) {
  const x = (minutes: number) => 4 + (minutes / plan.etapes.at(-1)!.fin) * (LARGEUR - 8);
  const y = (metres: number) => HAUT + (metres / saisie.profondeur) * (HAUTEUR - HAUT - BAS);
  const points = plan.etapes.map((e) => `L${x(e.fin)} ${y(e.profondeurFin)}`).join('');
  const trace = `M${x(0)} ${y(0)}${points}`;
  const dureePaliers = plan.paliers.reduce((somme, { duree }) => somme + duree, 0);

  return (
    <svg
      className="profil"
      viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}
      role="img"
      aria-label={`Profil : ${nombre(saisie.profondeur)} m pendant ${nombre(saisie.tempsFond)} min, paliers ${resumePaliers(plan.paliers)}`}
    >
      <path className="eau" d={`${trace}Z`} />
      <path className="surface" d={`M0 ${y(0)}H${LARGEUR}`} />
      <path className="trace" d={trace} />
      {plan.etapes
        .filter(({ type }) => type === 'palier')
        .map((e) => (
          <path className="arret" key={e.debut} d={`M${x(e.debut)} ${y(e.profondeurFin)}H${x(e.fin)}`} />
        ))}
      <text x={x(plan.etapes[0]!.fin)} y={HAUTEUR - 6}>
        {nombre(saisie.profondeur)} m, {nombre(saisie.tempsFond)} min
      </text>
      <text x={LARGEUR - 4} y={HAUTEUR - 6} textAnchor="end">
        paliers {dureePaliers} min
      </text>
    </svg>
  );
}
