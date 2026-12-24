import type { Cours } from '../cours/bibliotheque.ts';
import type { Bloc, Morceau } from '../cours/markdown.ts';
import { aller } from '../route.ts';

function Texte({ morceaux }: { readonly morceaux: readonly Morceau[] }) {
  return morceaux.map(({ texte, style }, i) => {
    if (style === 'gras') return <strong key={i}>{texte}</strong>;
    return style === 'italique' ? <em key={i}>{texte}</em> : texte;
  });
}

export function ImageCours({ cours, nom, description }: { readonly cours: Cours; readonly nom: string; readonly description: string }) {
  const adresse = cours.images[nom];
  return adresse ? <img src={adresse} alt={description} /> : <p className="aide">Image : {description}</p>;
}

export function VueCours({ cours }: { readonly cours: Cours }) {
  function afficher(bloc: Bloc, i: number) {
    switch (bloc.type) {
      case 'titre': {
        const Titre = bloc.niveau === 2 ? 'h2' : 'h3';
        return (
          <Titre key={i}>
            <Texte morceaux={bloc.texte} />
          </Titre>
        );
      }
      case 'paragraphe':
        return (
          <p key={i}>
            <Texte morceaux={bloc.texte} />
          </p>
        );
      case 'citation':
        return (
          <blockquote key={i}>
            <Texte morceaux={bloc.texte} />
          </blockquote>
        );
      case 'liste': {
        const Liste = bloc.ordonnee ? 'ol' : 'ul';
        return (
          <Liste key={i}>
            {bloc.points.map((point, j) => (
              <li key={j}>
                <Texte morceaux={point} />
              </li>
            ))}
          </Liste>
        );
      }
      case 'image':
        return <ImageCours key={i} {...bloc} cours={cours} />;
      case 'tableau':
        return (
          <table key={i}>
            <thead>
              <tr>
                {bloc.entete.map((cellule, j) => (
                  <th key={j} scope="col">
                    <Texte morceaux={cellule} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bloc.lignes.map((ligne, j) => (
                <tr key={j}>
                  {ligne.map((cellule, k) => (
                    <td key={k}>
                      <Texte morceaux={cellule} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        );
    }
  }

  return (
    <>
      <h1 tabIndex={-1}>{cours.titre}</h1>
      <article className="carte cours">{cours.blocs.map(afficher)}</article>
      {cours.support.length > 0 && (
        <button type="button" onClick={() => aller(`reviser/support/${cours.cle}`)}>
          Voir le PDF
        </button>
      )}
      {cours.questions.length > 0 && (
        <button type="button" className="principal" onClick={() => aller(`jeux/qcm/${cours.cle}`)}>
          Faire le QCM
        </button>
      )}
      <button type="button" onClick={() => aller('reviser')}>
        Tous les cours
      </button>
    </>
  );
}
