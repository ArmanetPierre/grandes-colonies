/**
 * Les douze identités de la table.
 *
 * Douze couleurs réellement distinctes n'existent pas, surtout pour un joueur
 * daltonien et surtout à la taille d'une pastille. L'identité est donc
 * double : une teinte, **et** l'emblème que porte le bouclier. Retirer la
 * couleur laisse encore douze joueurs différents.
 *
 * Elles vivent ici parce que deux écrans les dessinent — celui du joueur et
 * celui de la table — et qu'un emblème qui changerait de l'un à l'autre ne
 * désignerait plus personne. Les tracés sont donc des chaînes, lisibles par
 * React comme par une page écrite à la main.
 */

export const COULEURS_JOUEURS = [
  '#A63A17', '#2D6E8E', '#5F7038', '#B8862B', '#7B3457', '#2E8B7A',
  '#3B4F91', '#C4692A', '#6B3F8F', '#2F7A4A', '#7A4A2E', '#3A3A3A',
] as const;

export interface Embleme {
  readonly nom: string;
  /**
   * Le dessin, sur une grille de 32, en `currentColor`.
   *
   * La teinte `var(--champ)` perce la silhouette : c'est celle du bouclier
   * lui-même, et c'est ainsi que la figure noire détaille ses personnages —
   * par incision, jamais par une seconde couleur.
   */
  readonly trace: string;
}

export const EMBLEMES: readonly Embleme[] = [
  {
    nom: 'la chouette',
    trace: '<path d="M8.6 7.4c2.2 1 4.6 1.3 7.4 1.3s5.2-.3 7.4-1.3c1 2.1.9 4 .2 5.8.9 1.7 1.2 3.6.8 5.7-.7 3.7-3.4 6.1-8.4 7.6-5-1.5-7.7-3.9-8.4-7.6-.4-2.1-.1-4 .8-5.7-.7-1.8-.8-3.7.2-5.8z" fill="currentColor"/><circle cx="12.3" cy="13.4" r="2.7" fill="var(--champ)"/><circle cx="19.7" cy="13.4" r="2.7" fill="var(--champ)"/><circle cx="12.3" cy="13.4" r="1.15" fill="currentColor"/><circle cx="19.7" cy="13.4" r="1.15" fill="currentColor"/><path d="M16 15.4l1.3 2.6L16 19.6 14.7 18z" fill="var(--champ)"/><path d="M12.6 21.6l1.1 1.1 1.1-1.1M17.2 21.6l1.1 1.1 1.1-1.1" fill="none" stroke="var(--champ)" stroke-width="1"/>',
  },
  {
    nom: 'le trident',
    trace: '<path d="M16 26.5V8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M8.8 9.5v4.3c0 3 2.7 4.6 7.2 4.6s7.2-1.6 7.2-4.6V9.5" stroke="currentColor" stroke-width="2.3" fill="none"/><path d="M16 4.5l2.7 5h-5.4zM8.8 6.2l2.3 4.5H6.5zM23.2 6.2l2.3 4.5h-4.6z" fill="currentColor"/><path d="M12.8 22.2h6.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  },
  {
    nom: 'le rameau d’olivier',
    trace: '<path d="M11 26c1.5-7 4-13.5 9.5-19.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/><path d="M12.2 21.5c-3.6.3-5.7-1.3-6.4-4 3.2-.7 5.7.7 6.4 4zM14.3 16c-3.5-.4-5.2-2.4-5.3-5.2 3.2.1 5.2 1.9 5.3 5.2zM17.4 10.8c-2.6-1.3-3.5-3.5-2.9-6 2.7 1 3.8 3.3 2.9 6zM13 21.8c1.7 2.7 4.2 3.4 6.8 2.4-1.3-2.8-3.7-3.8-6.8-2.4zM14.9 16.5c2.2 2.3 4.8 2.5 7.2 1-1.8-2.5-4.4-3-7.2-1zM17.8 11.4c2.7 1.5 5.2 1 7-1-2.3-1.9-4.9-1.7-7 1z" fill="currentColor"/>',
  },
  {
    nom: 'le soleil',
    trace: '<path d="M16 4l2 6.2 5.3-3.7-2 6.2 6.7.1-5.5 3.8 5.4 4-6.7-.1 1.9 6.3-5.2-3.9L16 29l-1.9-6.1-5.2 3.9 1.9-6.3-6.7.1 5.4-4L4 12.8l6.7-.1-2-6.2L14 10.2z" fill="currentColor"/><circle cx="16" cy="16.5" r="4.6" fill="var(--champ)"/><circle cx="16" cy="16.5" r="2.9" fill="currentColor"/>',
  },
  {
    nom: 'le taureau',
    trace: '<path d="M4.8 6.5c-.4 4.3 1.6 7 5.7 7.6l1 .1c.3 5.2 1 9.3 2.1 11.3.5.9 1.3 1.3 2.4 1.3s1.9-.4 2.4-1.3c1.1-2 1.8-6.1 2.1-11.3l1-.1c4.1-.6 6.1-3.3 5.7-7.6-1.3 2.7-3.3 3.9-6 3.9-1.5-.9-3.2-1.3-5.2-1.3s-3.7.4-5.2 1.3c-2.7 0-4.7-1.2-6-3.9z" fill="currentColor"/><path d="M12.4 15.3l1.9 1M19.6 15.3l-1.9 1" stroke="var(--champ)" stroke-width="1.5" stroke-linecap="round"/><circle cx="14.8" cy="23.4" r=".8" fill="var(--champ)"/><circle cx="17.2" cy="23.4" r=".8" fill="var(--champ)"/>',
  },
  {
    nom: 'le dauphin',
    trace: '<path d="M4.5 17.2c1.9-.7 3-1.7 4-3.2C10.3 11 13.3 9 16.8 8.7c.6-1.7 1.7-2.9 3.5-3.6-.2 1.5 0 2.8.7 4 3.7 1.3 5.9 4.4 6 8.7 0 2.2-.5 4.2-1.5 6.1 1.3.5 2.1 1.4 2.4 2.7-1.8-.1-3.1-.5-4.2-1.3-1.2.9-2.7 1.3-4.6 1.1.5-1.4 1.5-2.3 2.9-2.7.7-3.4-.6-5.6-3.6-6.4-1.4 1.2-3 1.8-5 1.8.5-.8.8-1.5.9-2.3-2.8.9-5.9 1.1-9.8.4z" fill="currentColor"/><circle cx="12" cy="13.6" r="1" fill="var(--champ)"/>',
  },
  {
    nom: 'la galère',
    trace: '<path d="M4 20.5c3 1.1 7 1.5 12 1.5 4.5 0 7.7-.7 9.7-2.3 1-1 1.3-2.3.6-3.7 2 .9 2.7 2.7 2 5-1.1 3.4-4.7 5.3-11.3 5.3-6.5 0-10.8-2-13-5.8z" fill="currentColor"/><path d="M8.5 7.2c5 1.5 9.5 1.5 14.5 0 1 3.7.8 7.3-.5 10.8-4.7-1.5-9-1.5-13.5 0 .9-3.7.8-7.2-.5-10.8z" fill="currentColor"/><path d="M15.7 4.5v17" stroke="currentColor" stroke-width="1.5"/><path d="M12.4 9.6v6.1M19.2 9.6v6.1" stroke="var(--champ)" stroke-width="1"/>',
  },
  {
    nom: 'l’amphore',
    trace: '<path d="M12.7 5h6.6v2l-1 1v2.7c3.2 1.4 4.9 3.7 4.7 6.7-.2 3.3-2 6-5 8.2h1.3V28h-6.6v-2.4H14c-3-2.2-4.8-4.9-5-8.2-.2-3 1.5-5.3 4.7-6.7V8l-1-1z" fill="currentColor"/><path d="M13 8.4c-3.9-.3-5.7 2-4.7 6M19 8.4c3.9-.3 5.7 2 4.7 6" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M9.7 15.3h12.6M9.9 19.3h12.2" stroke="var(--champ)" stroke-width="1.1"/>',
  },
  {
    nom: 'la lyre',
    trace: '<path d="M8.3 5.5c-2.1 1.8-2.3 4-1 6.5 1.5 3 1.7 4.7 1.7 7M23.7 5.5c2.1 1.8 2.3 4 1 6.5-1.5 3-1.7 4.7-1.7 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M7.8 18h16.4c.3 5.5-2.9 8.8-8.2 8.8S7.5 23.5 7.8 18z" fill="currentColor"/><path d="M7.5 9.3h17" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M13 9.3v9M16 9.3v9M19 9.3v9" stroke="currentColor" stroke-width="1"/><path d="M12 21.5h8" stroke="var(--champ)" stroke-width="1.3" stroke-linecap="round"/>',
  },
  {
    nom: 'la tortue',
    trace: '<circle cx="16" cy="7" r="2.9" fill="currentColor"/><path d="M8.8 10.3c-2.2-.8-3.7 0-4.3 2l3.6 2.3zM23.2 10.3c2.2-.8 3.7 0 4.3 2l-3.6 2.3zM9 23c-1.9.9-2.5 2.3-1.7 4.1l3.8-1.3zM23 23c1.9.9 2.5 2.3 1.7 4.1l-3.8-1.3z" fill="currentColor"/><ellipse cx="16" cy="17.8" rx="8.2" ry="9" fill="currentColor"/><path d="M16 12.7l4.2 2.5v5L16 22.7l-4.2-2.5v-5zM16 12.7V9.3M20.2 15.2l3-1.7M20.2 20.2l3 1.7M16 22.7v3.6M11.8 20.2l-3 1.7M11.8 15.2l-3-1.7" stroke="var(--champ)" stroke-width="1.2" fill="none"/>',
  },
  {
    nom: 'le temple',
    trace: '<path d="M16 4.8L28 11v2.4H4V11z" fill="currentColor"/><path d="M6.5 14.6h3.3v8.8H6.5zM11.7 14.6H15v8.8h-3.3zM17 14.6h3.3v8.8H17zM22.2 14.6h3.3v8.8h-3.3zM4 24.5h24v2.7H4z" fill="currentColor"/><circle cx="16" cy="9.6" r="1.3" fill="var(--champ)"/>',
  },
  {
    nom: 'la foudre',
    trace: '<path d="M18.8 3.5L8 17.8h6.3L12.5 28.5 24 13.6h-6.7z" fill="currentColor"/>',
  },
];

/** Le rang d'un joueur, seul à décider de son identité. */
function rangDe(joueur: string, ordre: readonly string[]): number {
  return Math.max(0, ordre.indexOf(joueur)) % COULEURS_JOUEURS.length;
}

export function couleurDuJoueur(joueur: string, ordre: readonly string[]): string {
  return COULEURS_JOUEURS[rangDe(joueur, ordre)] as string;
}

export function emblemeDuJoueur(joueur: string, ordre: readonly string[]): Embleme {
  return EMBLEMES[rangDe(joueur, ordre)] as Embleme;
}
