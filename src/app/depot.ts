import { BORNES, type Plan, type Saisie } from '../moteur/index.ts';
import { CHAMPS_RETENUS, type ChampsRetenus, RETENUS_PAR_DEFAUT } from './champs.ts';
import { lireNombre } from './formatage.ts';

/** Un plan enregistré garde le résultat complet : il n'est jamais recalculé. */
export interface PlanEnregistre {
  readonly format: 1;
  readonly id: string;
  readonly nom: string;
  /** Date ISO. */
  readonly creeLe: string;
  readonly saisie: Saisie;
  readonly plan: Plan;
}

export interface Contenu {
  /** Du plus récent au plus ancien. */
  readonly plans: readonly PlanEnregistre[];
  /** Plans abîmés, laissés en place mais jamais affichés. */
  readonly illisibles: number;
  /** Faux si le navigateur refuse l'accès au stockage. */
  readonly accessible: boolean;
}

export interface Depot {
  lister(): Contenu;
  /** Rend faux si le plan n'a pas pu être écrit. */
  enregistrer(plan: PlanEnregistre): boolean;
  supprimer(id: string): boolean;
  lireRetenus(): ChampsRetenus;
  ecrireRetenus(champs: ChampsRetenus): boolean;
}

const PREFIXE_PLAN = 'no-die-dive:plan:';
const CLE_RETENUS = 'no-die-dive:reglages';

export function objet(valeur: unknown): Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null ? (valeur as Record<string, unknown>) : {};
}

export function lireJson(texte: string | null): Record<string, unknown> {
  try {
    return objet(JSON.parse(texte ?? 'null'));
  } catch {
    return {};
  }
}

/**
 * Contrôle la structure, pas les valeurs : un plan fait avec d'autres bornes que celles de la
 * version actuelle doit rester lisible.
 */
function lirePlan(cle: string, texte: string | null): PlanEnregistre | undefined {
  const brut = lireJson(texte);
  const lu = objet(brut.plan);
  // Les plans de secours n'existent plus depuis la version 0.3.0 : leurs alertes non plus.
  const alertes = Array.isArray(lu.alertes) ? lu.alertes.filter((a) => objet(a).code !== 'secours-gaz') : undefined;
  const plan: Record<string, unknown> = { ...lu, alertes };
  const ancienne = objet(brut.saisie);
  // Avant la version 0.3.0, on saisissait un temps au fond. Le plan donne la durée totale. Le texte
  // enregistré, lui, ne change pas.
  const saisie = 'duree' in ancienne ? ancienne : { ...ancienne, duree: plan.dureeTotale };
  const valide =
    brut.format === 1 &&
    PREFIXE_PLAN + String(brut.id) === cle &&
    typeof brut.nom === 'string' &&
    typeof brut.creeLe === 'string' &&
    !Number.isNaN(Date.parse(brut.creeLe)) &&
    Object.keys(BORNES).every((champ) => typeof objet(saisie)[champ] === 'number') &&
    (plan.statut === 'realisable' || plan.statut === 'non-realisable') &&
    [plan.paliers, plan.etapes, plan.alertes].every(Array.isArray) &&
    typeof objet(plan.gaz).pressionQuitterFond === 'number' &&
    typeof objet(plan.reglages).version === 'string';
  return valide ? ({ ...brut, saisie, plan } as unknown as PlanEnregistre) : undefined;
}

/** `ouvrir` peut lever une erreur : Safari refuse le stockage quand les cookies sont bloqués. */
export function creerDepot(ouvrir: () => Storage): Depot {
  function essayer(action: (stockage: Storage) => void): boolean {
    try {
      action(ouvrir());
      return true;
    } catch {
      return false;
    }
  }

  return {
    lister() {
      const plans: PlanEnregistre[] = [];
      let illisibles = 0;
      const accessible = essayer((stockage) => {
        for (const cle of Object.keys(stockage).filter((c) => c.startsWith(PREFIXE_PLAN))) {
          const plan = lirePlan(cle, stockage.getItem(cle));
          if (plan) plans.push(plan);
          else illisibles++;
        }
      });
      plans.sort((a, b) => b.creeLe.localeCompare(a.creeLe));
      return { plans, illisibles, accessible };
    },
    enregistrer: (plan) => essayer((s) => s.setItem(PREFIXE_PLAN + plan.id, JSON.stringify(plan))),
    supprimer: (id) => essayer((s) => s.removeItem(PREFIXE_PLAN + id)),
    lireRetenus() {
      let brut: Record<string, unknown> = {};
      essayer((s) => {
        brut = lireJson(s.getItem(CLE_RETENUS));
      });
      const retenus = { ...RETENUS_PAR_DEFAUT };
      for (const nom of CHAMPS_RETENUS) {
        const texte = brut[nom];
        const valeur = typeof texte === 'string' ? lireNombre(texte) : undefined;
        if (valeur !== undefined && valeur >= BORNES[nom].min && valeur <= BORNES[nom].max) {
          retenus[nom] = texte as string;
        }
      }
      return retenus;
    },
    ecrireRetenus: (champs) => essayer((s) => s.setItem(CLE_RETENUS, JSON.stringify(champs))),
  };
}

/** `crypto.randomUUID` n'existe qu'en HTTPS ; ceci marche partout. */
export function nouvelId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (o) => o.toString(16).padStart(2, '0')).join('');
}
