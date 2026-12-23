import type { Choix } from '../cours/qcm.ts';

interface Props {
  readonly choix: readonly Choix[];
  readonly coches: ReadonlySet<string>;
  readonly corrige: boolean;
  /** Une seule réponse possible : cocher l'une décoche l'autre. */
  readonly unique?: boolean;
  readonly cocher: (coches: ReadonlySet<string>) => void;
}

export function Reponses({ choix, coches, corrige, unique = false, cocher }: Props) {
  function avis({ texte, juste }: Choix) {
    if (!corrige) return '';
    if (juste) return coches.has(texte) ? 'Bonne réponse, cochée' : 'Bonne réponse, oubliée';
    return coches.has(texte) ? 'Mauvaise réponse' : '';
  }

  function basculer(texte: string) {
    if (unique) return cocher(new Set([texte]));
    const suite = new Set(coches);
    if (!suite.delete(texte)) suite.add(texte);
    cocher(suite);
  }

  return (
    <div className="choix reponses">
      {choix.map((c) => (
        <label key={c.texte} className={corrige && c.juste ? 'bonne' : ''}>
          <input
            type={unique ? 'radio' : 'checkbox'}
            name={unique ? 'reponse' : undefined}
            checked={coches.has(c.texte)}
            onChange={() => basculer(c.texte)}
          />
          <span>
            {c.texte}
            {avis(c) && <small>{avis(c)}</small>}
          </span>
        </label>
      ))}
    </div>
  );
}
