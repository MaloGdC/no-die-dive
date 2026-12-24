import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { lireDossierCours, moduleCours } from '../../outils/cours.ts';

let racine: string;
beforeEach(() => (racine = mkdtempSync(join(tmpdir(), 'cours-'))));
afterEach(() => rmSync(racine, { recursive: true }));

function ecrire(chemin: string, contenu: string) {
  mkdirSync(join(racine, chemin, '..'), { recursive: true });
  writeFileSync(join(racine, chemin), contenu);
}

it('prend les cours dans l’ordre, et seulement les fichiers prévus', () => {
  ecrire('n3/01-a/cours.md', '# A');
  ecrire('bio/02-b/qcm.json', '{}');
  ecrire('bio/01-c/cours.md', '# C');
  ecrire('bio/01-c/especes.json', '[]');
  ecrire('bio/01-c/photo.jpg', 'octets');
  ecrire('bio/01-c/enorme.png', 'x'.repeat(1_000_001));
  ecrire('bio/01-c/notes.pdf', 'pdf');
  ecrire('bio/.brouillon/cours.md', '# Caché');
  ecrire('README.md', 'Ignoré');
  symlinkSync(join(racine, 'README.md'), join(racine, 'bio/01-c/lien.jpg'));
  expect(lireDossierCours(racine)).toEqual([
    { cle: 'bio/01-c', texte: '# C', especes: '[]', images: { 'photo.jpg': join(racine, 'bio/01-c/photo.jpg') } },
    { cle: 'bio/02-b', texte: '', qcm: '{}', images: {} },
    { cle: 'n3/01-a', texte: '# A', images: {} },
  ]);
});

it('arrête la construction sans cours, plutôt que de mettre en ligne une appli vide', () => {
  expect(() => lireDossierCours(racine)).toThrow('Aucun cours');
  // Sans citer le chemin : le journal est public.
  expect(() => lireDossierCours(join(racine, 'secret'))).toThrow(/^Dossier des cours introuvable$/);
});

it('importe les images sans les inclure dans le script', () => {
  const code = moduleCours([{ cle: 'a/b', texte: '# "A"\u2028', images: { 'x.jpg': '/d/x.jpg', 'y.png': '/d/y.png' } }]);
  expect(code).toContain('import image0 from "/d/x.jpg?no-inline";\nimport image1 from "/d/y.png?no-inline";');
  expect(code).toContain('images: { "x.jpg": image0, "y.png": image1 }');
  const valeur = new Function('image0', 'image1', code.slice(code.indexOf('export default')).replace('export default', 'return'));
  expect(valeur('u', 'v')).toEqual([{ cle: 'a/b', texte: '# "A"\u2028', images: { 'x.jpg': 'u', 'y.png': 'v' } }]);
});
