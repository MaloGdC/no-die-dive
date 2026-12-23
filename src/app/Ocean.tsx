/** La surface de l'eau, sous le bandeau. Décor seulement. */
export function Surface() {
  return (
    <svg className="surface" viewBox="0 0 800 40" preserveAspectRatio="none" aria-hidden="true">
      <path className="vague-loin" d="M0 0H1600V22Q1550 38 1500 22T1400 22T1300 22T1200 22T1100 22T1000 22T900 22T800 22T700 22T600 22T500 22T400 22T300 22T200 22T100 22T0 22Z" />
      <path className="vague-pres" d="M0 0H1600V14Q1500 32 1400 14T1200 14T1000 14T800 14T600 14T400 14T200 14T0 14Z" />
    </svg>
  );
}

const ALGUES = [
  { x: 26, hauteur: 92 },
  { x: 44, hauteur: 62 },
  { x: 58, hauteur: 78 },
  { x: 318, hauteur: 58 },
  { x: 334, hauteur: 84 },
];

const POISSONS = [
  { x: 214, y: 34, taille: 1 },
  { x: 246, y: 48, taille: 0.7 },
  { x: 188, y: 54, taille: 0.6 },
];

/** Le fond de l'eau, en bas de page. Décor seulement. */
export function FondMarin() {
  return (
    <svg className="fond-marin" viewBox="0 0 390 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path className="relief-loin" d="M0 92Q70 58 150 88T300 78T390 90V140H0Z" />
      {POISSONS.map(({ x, y, taille }) => (
        <path
          className="poisson"
          key={x}
          transform={`translate(${x} ${y}) scale(${taille})`}
          d="M0 0Q12 -10 26 0L35 -7V7L26 0Q12 10 0 0Z"
        />
      ))}
      {ALGUES.map(({ x, hauteur: h }) => (
        <path
          className="algue"
          key={x}
          d={`M${x} 130q-9 ${-h / 4} 0 ${-h / 2}t0 ${-h / 2}q9 ${h / 4} 3 ${h / 2}t5 ${h / 2}Z`}
        />
      ))}
      <path className="relief-pres" d="M0 116Q90 98 190 118T390 108V140H0Z" />
    </svg>
  );
}
