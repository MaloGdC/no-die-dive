import type { ReactNode } from 'react';

interface Props {
  readonly titre: string;
  /** Ce qu'il faut savoir sans déplier. */
  readonly resume: string;
  /** Le résumé signale un problème. */
  readonly alerte?: boolean;
  readonly children: ReactNode;
}

export function Repli({ titre, resume, alerte = false, children }: Props) {
  return (
    <details className="carte">
      <summary>
        <h2>{titre}</h2>
        <span className={alerte ? 'manque' : 'aide'}>{resume}</span>
      </summary>
      {children}
    </details>
  );
}
