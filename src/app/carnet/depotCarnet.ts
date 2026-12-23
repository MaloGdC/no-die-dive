import { lireJson, objet } from '../depot.ts';
import { NOMBRES, NOMS_NOMBRES, NOMS_TEXTES, type Plongee, dateValide } from './plongee.ts';

export interface ContenuCarnet {
  /** De la plus récente à la plus ancienne. */
  readonly plongees: readonly Plongee[];
  /** Plongées abîmées, laissées en place mais jamais affichées. */
  readonly illisibles: number;
  /** Faux si le navigateur refuse l'accès au stockage. */
  readonly accessible: boolean;
}

export interface BilanImport {
  readonly ajoutees: number;
  readonly remplacees: number;
  /** Déjà là, dans la même version ou une plus récente. */
  readonly inchangees: number;
  readonly illisibles: number;
  /** Le téléphone a refusé de les écrire. */
  readonly echecs: number;
}

export interface DepotCarnet {
  lister(): ContenuCarnet;
  /** Rend faux si la plongée n'a pas pu être écrite. */
  enregistrer(plongee: Plongee): boolean;
  supprimer(id: string): boolean;
  /** Ajoute les plongées d'une sauvegarde sans rien effacer. `undefined` si ce n'en est pas une. */
  importer(texte: string): BilanImport | undefined;
}

const PREFIXE = 'no-die-dive:carnet:';
const TYPE_SAUVEGARDE = 'no-die-dive-carnet';

/**
 * Contrôle la structure, pas les bornes : une plongée notée avec d'autres bornes doit rester
 * lisible. Ne garde que les champs connus, car une sauvegarde peut venir de n'importe où.
 */
function lirePlongee(valeur: unknown): Plongee | undefined {
  const brut = objet(valeur);
  const nombres = NOMS_NOMBRES.filter((nom) => NOMBRES[nom].requis || brut[nom] !== undefined);
  const valide =
    brut.format === 1 &&
    /^[0-9a-f]{24}$/.test(String(brut.id)) &&
    typeof brut.modifieLe === 'string' &&
    !Number.isNaN(Date.parse(brut.modifieLe)) &&
    NOMS_TEXTES.every((nom) => typeof brut[nom] === 'string') &&
    dateValide(brut.date as string) &&
    nombres.every((nom) => Number.isFinite(brut[nom]) && (brut[nom] as number) >= 0);
  if (!valide) return undefined;
  const noms = ['format', 'id', 'modifieLe', ...NOMS_TEXTES, ...nombres];
  return Object.fromEntries(noms.map((nom) => [nom, brut[nom]])) as unknown as Plongee;
}

const moment = ({ date, heure }: Plongee) => `${date} ${heure}`;

/** `ouvrir` peut lever une erreur : Safari refuse le stockage quand les cookies sont bloqués. */
export function creerDepotCarnet(ouvrir: () => Storage): DepotCarnet {
  function essayer(action: (stockage: Storage) => void): boolean {
    try {
      action(ouvrir());
      return true;
    } catch {
      return false;
    }
  }

  function lister(): ContenuCarnet {
    const plongees: Plongee[] = [];
    let illisibles = 0;
    const accessible = essayer((stockage) => {
      for (const cle of Object.keys(stockage).filter((c) => c.startsWith(PREFIXE))) {
        const plongee = lirePlongee(lireJson(stockage.getItem(cle)));
        if (plongee && PREFIXE + plongee.id === cle) plongees.push(plongee);
        else illisibles++;
      }
    });
    plongees.sort((a, b) => moment(b).localeCompare(moment(a)) || b.modifieLe.localeCompare(a.modifieLe));
    return { plongees, illisibles, accessible };
  }

  const enregistrer = (plongee: Plongee) =>
    essayer((s) => s.setItem(PREFIXE + plongee.id, JSON.stringify(plongee)));

  return {
    lister,
    enregistrer,
    supprimer: (id) => essayer((s) => s.removeItem(PREFIXE + id)),
    importer(texte) {
      const { type, plongees } = lireJson(texte);
      if (type !== TYPE_SAUVEGARDE || !Array.isArray(plongees)) return undefined;
      const connues = new Map(lister().plongees.map((p) => [p.id, p]));
      const bilan = { ajoutees: 0, remplacees: 0, inchangees: 0, illisibles: 0, echecs: 0 };
      for (const brut of plongees) {
        const plongee = lirePlongee(brut);
        if (!plongee) {
          bilan.illisibles++;
          continue;
        }
        const connue = connues.get(plongee.id);
        if (connue && Date.parse(connue.modifieLe) >= Date.parse(plongee.modifieLe)) bilan.inchangees++;
        else if (!enregistrer(plongee)) bilan.echecs++;
        else {
          connues.set(plongee.id, plongee);
          bilan[connue ? 'remplacees' : 'ajoutees']++;
        }
      }
      return bilan;
    },
  };
}

/** Tout le carnet dans un fichier que `importer` sait relire. */
export function sauvegarde(plongees: readonly Plongee[], jour: string): File {
  const contenu = JSON.stringify({ type: TYPE_SAUVEGARDE, plongees }, null, 2);
  return new File([contenu], `carnet-${jour}.json`, { type: 'application/json' });
}
