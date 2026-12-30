/**
 * La version d'essai vit dans le sous-dossier « essai/ » du site. Un navigateur peut partager le
 * stockage entre les deux adresses : ici, l'essai range ses données à part et ne voit pas les vraies.
 * C'est l'adresse qui décide, pas la construction : une erreur de mise en ligne ne peut pas les mêler.
 */
const PREFIXE = 'essai:';

export function enEssai(chemin: string): boolean {
  return chemin.includes('/essai/');
}

/** Une vue du stockage limitée aux données de l'essai, à rouvrir à chaque usage. */
export function stockageEssai(vrai: Storage): Storage {
  // Les méthodes sont héritées : Object.keys ne rend que les clés enregistrées, comme sur le vrai.
  const vue = Object.create({
    getItem: (cle: string) => vrai.getItem(PREFIXE + cle),
    setItem: (cle: string, valeur: string) => vrai.setItem(PREFIXE + cle, valeur),
    removeItem: (cle: string) => vrai.removeItem(PREFIXE + cle),
  }) as Record<string, string>;
  for (const cle of Object.keys(vrai)) {
    if (cle.startsWith(PREFIXE)) vue[cle.slice(PREFIXE.length)] = vrai.getItem(cle)!;
  }
  return vue as unknown as Storage;
}
