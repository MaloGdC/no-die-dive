import { useMemo, useState } from 'react';
import { BORNES, PROFONDEURS_TABLEAU, tempsSansPalier } from '../../moteur/index.ts';
import type { Champs } from '../champs.ts';
import { lireNombre } from '../formatage.ts';

const lireReglages = ({ gfBas, gfHaut, vitesseRemontee }: Champs) => ({
  gfBas: lireNombre(gfBas),
  gfHaut: lireNombre(gfHaut),
  vitesseRemontee: lireNombre(vitesseRemontee),
});

/** La ligne sous la profondeur. Rien tant que la profondeur ou les réglages ne permettent pas de plan. */
export function resumeSansPalier(champs: Champs): string | undefined {
  const profondeur = lireNombre(champs.profondeur);
  if (profondeur === undefined || profondeur < BORNES.profondeur.min) return undefined;
  const temps = tempsSansPalier(profondeur, lireReglages(champs));
  if (temps === undefined) return undefined;
  if (temps === 0) return 'Palier obligatoire dès la première minute au fond.';
  const { min, max } = BORNES.tempsFond;
  const limite = `Sans palier obligatoire : ${temps} min au fond au plus.`;
  if (temps < min) return `${limite} Un plan compte au moins ${min} min.`;
  if (temps > max) return `${limite} Un plan s’arrête à ${max} min.`;
  return limite;
}

export function TempsSansPalier({ champs }: { readonly champs: Champs }) {
  const [ouvert, setOuvert] = useState(false);
  const { gfBas, gfHaut, vitesseRemontee } = champs;
  const lignes = useMemo(() => {
    const reglages = lireReglages(champs);
    return ouvert ? PROFONDEURS_TABLEAU.map((p) => [p, tempsSansPalier(p, reglages)] as const) : [];
    // Seuls ces trois champs comptent : inutile de recalculer 14 temps à chaque autre frappe.
  }, [ouvert, gfBas, gfHaut, vitesseRemontee]);
  const calculable = lignes.every(([, temps]) => temps !== undefined);

  return (
    <details className="carte" open={ouvert} onToggle={(e) => setOuvert(e.currentTarget.open)}>
      <summary>
        <h2>Temps max sans palier</h2>
        <span className="aide">Tableau de 9 à 48 m, avec tes réglages</span>
      </summary>
      {!ouvert ? null : calculable ? (
        <>
          <p className="aide">
            Temps au fond, à partir de l’arrivée au fond : la descente s’y ajoute. À l’air, en mer, sans autre plongée
            dans les 12 h. GF {gfBas}/{gfHaut}, remontée à {vitesseRemontee} m/min. Le palier de sécurité reste à faire.
          </p>
          <table className="etapes">
            <thead>
              <tr>
                <th scope="col">Profondeur</th>
                <th scope="col">Temps max</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map(([profondeur, temps]) => (
                <tr key={profondeur}>
                  <th scope="row">{profondeur} m</th>
                  <td>{temps} min</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p className="refus">Corrige d’abord les GF ou la vitesse de remontée dans les réglages.</p>
      )}
    </details>
  );
}
