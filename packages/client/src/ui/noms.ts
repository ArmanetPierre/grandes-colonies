/**
 * Le nom d'un joueur, sans son épithète.
 *
 * Les adversaires automatiques s'appellent « Ariane (bâtisse) » : le
 * caractère entre parenthèses renseigne, mais répété à chaque ligne du
 * journal il double la longueur de tout. On le sépare pour pouvoir le dire
 * une fois, en discret, là où il y a la place.
 */
export function nomCourt(complet: string): { readonly nom: string; readonly epithete: string | undefined } {
  const trouve = /^(.+?)\s*\(([^()]+)\)\s*$/.exec(complet);
  return trouve
    ? { nom: trouve[1] as string, epithete: trouve[2] as string }
    : { nom: complet, epithete: undefined };
}
