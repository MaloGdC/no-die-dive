import type { ReactNode } from 'react';

interface Props {
  readonly titre: string;
  /** Ce qu'il faut savoir sans déplier. */
  readonly resume: string;
  readonly children: ReactNode;
}

export function Repli({ titre, resume, children }: Props) {
  return (
    <details className="carte">
      <summary>
        <h2>{titre}</h2>
        <span className="aide">{resume}</span>
      </summary>
      {children}
    </details>
  );
}
