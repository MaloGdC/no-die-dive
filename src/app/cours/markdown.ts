/** Un bout de texte, avec sa mise en forme. */
export interface Morceau {
  readonly texte: string;
  readonly style?: 'gras' | 'italique';
}

export type Bloc =
  | { readonly type: 'titre'; readonly niveau: 2 | 3; readonly texte: readonly Morceau[] }
  | { readonly type: 'paragraphe' | 'citation'; readonly texte: readonly Morceau[] }
  | { readonly type: 'liste'; readonly ordonnee: boolean; readonly points: readonly (readonly Morceau[])[] }
  | { readonly type: 'image'; readonly nom: string; readonly description: string }
  | {
      readonly type: 'tableau';
      readonly entete: readonly (readonly Morceau[])[];
      readonly lignes: readonly (readonly (readonly Morceau[])[])[];
    };

const TITRE_COURS = /^# +(\S.*)$/;
const TITRE = /^(##|###) +(\S.*)$/;
const IMAGE = /^!\[([^\]]+)\]\(([^)]+)\)$/;
const POINT = /^(?:[-*]|(\d+)\.) +(\S.*)$/;
const SEPARATEUR = /^\|[ |:-]+\|$/;

export function lireMorceaux(texte: string): Morceau[] {
  const morceaux: Morceau[] = [];
  let fin = 0;
  for (const trouve of texte.matchAll(/\*\*(?! )([^*]+)\*\*|\*(?! )([^*]+)\*/g)) {
    if (trouve.index > fin) morceaux.push({ texte: texte.slice(fin, trouve.index) });
    const [tout, gras, italique] = trouve;
    morceaux.push(gras ? { texte: gras, style: 'gras' } : { texte: italique!, style: 'italique' });
    fin = trouve.index + tout.length;
  }
  if (fin < texte.length) morceaux.push({ texte: texte.slice(fin) });
  return morceaux;
}

const cellules = (ligne: string) => ligne.slice(1, -1).split('|').map((c) => lireMorceaux(c.trim()));

/**
 * Le Markdown simple décrit dans docs/cours.md. Tout ce qui n'est pas reconnu reste du texte :
 * rien n'est jamais interprété comme du HTML. Rend `undefined` sans titre à la première ligne.
 */
export function lireCours(source: string): { titre: string; blocs: Bloc[] } | undefined {
  const [premiere, ...lignes] = source.replace(/^\uFEFF/, '').split(/\r?\n/).map((l) => l.trim());
  const titre = TITRE_COURS.exec(premiere!)?.[1];
  if (!titre) return undefined;

  const blocs: Bloc[] = [];
  // Lignes de texte qui se suivent : elles forment un seul paragraphe, point de liste ou citation.
  let suite: { type: 'paragraphe' | 'citation' | 'point'; ordonnee: boolean; texte: string } | undefined;
  let listeOuverte = false;

  function fermer() {
    if (!suite) return;
    const { type, ordonnee } = suite;
    const texte = lireMorceaux(suite.texte);
    const precedent = blocs.at(-1);
    if (type !== 'point') blocs.push({ type, texte });
    else if (listeOuverte && precedent?.type === 'liste' && precedent.ordonnee === ordonnee) {
      blocs[blocs.length - 1] = { ...precedent, points: [...precedent.points, texte] };
    } else blocs.push({ type: 'liste', ordonnee, points: [texte] });
    listeOuverte = type === 'point';
    suite = undefined;
  }

  for (let i = 0; i < lignes.length; i++) {
    const ligne = lignes[i]!;
    const point = POINT.exec(ligne);
    const titreBloc = TITRE.exec(ligne);
    const image = IMAGE.exec(ligne);
    if (ligne === '') {
      fermer();
    } else if (point) {
      fermer();
      suite = { type: 'point', ordonnee: point[1] !== undefined, texte: point[2]! };
    } else if (titreBloc) {
      fermer();
      blocs.push({ type: 'titre', niveau: titreBloc[1] === '##' ? 2 : 3, texte: lireMorceaux(titreBloc[2]!) });
    } else if (image) {
      fermer();
      blocs.push({ type: 'image', description: image[1]!, nom: image[2]! });
    } else if (ligne.startsWith('|') && SEPARATEUR.test(lignes[i + 1] ?? '')) {
      fermer();
      const entete = cellules(ligne);
      const corps = [];
      for (i += 2; lignes[i]?.startsWith('|'); i++) corps.push(cellules(lignes[i]!));
      i--;
      blocs.push({ type: 'tableau', entete, lignes: corps });
    } else if (ligne.startsWith('>')) {
      const texte = ligne.slice(1).trim();
      if (suite?.type === 'citation') suite.texte += ` ${texte}`;
      else {
        fermer();
        suite = { type: 'citation', ordonnee: false, texte };
      }
    } else if (suite) {
      suite.texte += ` ${ligne}`;
    } else {
      suite = { type: 'paragraphe', ordonnee: false, texte: ligne };
    }
  }
  fermer();
  return { titre, blocs };
}
