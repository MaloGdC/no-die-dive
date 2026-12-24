import { type FichierSw, type Portee, installer } from './sw.ts';

// Remplacés à la construction par outils/construction.ts.
installer(self as unknown as Portee, '__VERSION__', JSON.parse('["__FICHIERS__"]') as FichierSw[]);
