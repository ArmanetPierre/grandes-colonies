/**
 * Les images de la scène qui ne viennent pas d'un fichier.
 *
 * Les tuiles de terrain sont peintes et chargées telles quelles. Tout le
 * reste — jetons numérotés, panneaux de port, écume, croix des emplacements
 * gelés — est dessiné à l'exécution sur un canevas.
 *
 * C'est plus qu'une commodité. Ces motifs doivent rester nets quand le joueur
 * s'approche, et un jeton dessiné à cinq cents pixels de côté le reste
 * jusqu'au zoom maximum ; un fichier aurait figé sa définition et sa couleur.
 * Ils sont aussi les seuls éléments dont le texte doit suivre les données du
 * moteur : un jeton porte son nombre, un port son taux.
 */

import {
  CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace,
  type Texture, TextureLoader,
} from 'three';

/** Côté du canevas des jetons et panneaux : net jusqu'au zoom maximum. */
const DEFINITION = 512;

function canevas(taille = DEFINITION): { toile: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | undefined {
  const toile = document.createElement('canvas');
  toile.width = taille;
  toile.height = taille;
  const ctx = toile.getContext('2d');
  if (!ctx) return undefined;
  return { toile, ctx };
}

function enTexture(toile: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(toile);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Les caractères de la carte.
 *
 * Des chiffres alignés, à fût épais. Georgia, qu'on employait, dessine les
 * siens à l'ancienne : le 3, le 4, le 5 et le 9 y pendent sous la ligne et y
 * perdent un quart de leur taille. C'est charmant dans un livre, et illisible
 * sur un jeton de vingt pixels.
 */
const CHIFFRES = '"Avenir Next", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/**
 * Un jeton numéroté, vu de dessus.
 *
 * Le disque est en terre claire ; le nombre et ses pastilles de probabilité
 * passent au rouge sur 6 et 8, et un cercle de la même encre les entoure.
 * C'est la convention du jeu de plateau, et la seule information de la carte
 * qu'un joueur lit à chaque lancer : elle doit se distinguer sans qu'on ait à
 * s'approcher, et sans compter sur la seule couleur.
 */
export function textureJeton(valeur: number): Texture | undefined {
  const c = canevas();
  if (!c) return undefined;
  const { toile, ctx } = c;
  const m = DEFINITION / 2;
  const chaud = valeur === 6 || valeur === 8;

  // Un dégradé radial plutôt qu'un aplat, pour que le disque paraisse bombé
  // une fois éclairé de biais.
  const terre = ctx.createRadialGradient(m * 0.8, m * 0.75, m * 0.1, m, m, m);
  terre.addColorStop(0, '#FFF9EA');
  terre.addColorStop(0.75, '#F5E8CC');
  terre.addColorStop(1, '#DDC89E');
  ctx.fillStyle = terre;
  ctx.beginPath();
  ctx.arc(m, m, m * 0.97, 0, Math.PI * 2);
  ctx.fill();

  const encre = chaud ? '#C01F12' : '#241811';
  // Le liseré de vernis, et le filet intérieur des nombres qui sortent.
  ctx.strokeStyle = '#34251E';
  ctx.lineWidth = DEFINITION * 0.035;
  ctx.beginPath();
  ctx.arc(m, m, m * 0.95, 0, Math.PI * 2);
  ctx.stroke();
  if (chaud) {
    ctx.strokeStyle = encre;
    ctx.lineWidth = DEFINITION * 0.03;
    ctx.beginPath();
    ctx.arc(m, m, m * 0.84, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = encre;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `800 ${DEFINITION * (valeur >= 10 ? 0.54 : 0.66)}px ${CHIFFRES}`;
  // Centré sur ce que le chiffre occupe vraiment, et non sur la ligne de sa
  // police : d'un système à l'autre, l'écart atteignait un dixième du disque.
  const boite = ctx.measureText(String(valeur));
  const haut = boite.actualBoundingBoxAscent;
  ctx.fillText(String(valeur), m, m - DEFINITION * 0.075 + haut / 2);

  /*
   * Les pastilles de probabilité.
   *
   * Autant que de façons de faire le nombre avec deux dés : six pour le 7,
   * une pour le 2. Elles disent d'un coup d'œil ce que le nombre seul oblige
   * à calculer, et c'est sur elles qu'on choisit une colonie.
   */
  const chances = 6 - Math.abs(7 - valeur);
  const rayon = DEFINITION * 0.034;
  const pas = rayon * 2.7;
  const depart = m - (pas * (chances - 1)) / 2;
  for (let i = 0; i < chances; i++) {
    ctx.beginPath();
    ctx.arc(depart + i * pas, m + DEFINITION * 0.29, rayon, 0, Math.PI * 2);
    ctx.fill();
  }

  return enTexture(toile);
}

/**
 * La marque d'un emplacement où l'on peut bâtir.
 *
 * Un cerne sombre, un filet clair, un cœur d'or plein : trois valeurs qui
 * s'opposent, dont l'une au moins ressort quel que soit le terrain dessous.
 * L'ancien anneau jaune n'en avait qu'une, et disparaissait dans les blés.
 */
export function textureEmplacement(): Texture | undefined {
  const c = canevas(128);
  if (!c) return undefined;
  const { toile, ctx } = c;
  const cercle = (rayon: number, largeur: number, couleur: string): void => {
    ctx.strokeStyle = couleur;
    ctx.lineWidth = largeur;
    ctx.beginPath();
    ctx.arc(64, 64, rayon, 0, Math.PI * 2);
    ctx.stroke();
  };
  ctx.fillStyle = '#FFC94D';
  ctx.beginPath();
  ctx.arc(64, 64, 44, 0, Math.PI * 2);
  ctx.fill();
  cercle(47, 27, 'rgba(33, 23, 19, .9)');
  cercle(47, 14, '#FFF3D6');
  return enTexture(toile);
}

/**
 * La même marque autour d'un bâtiment déjà posé, qu'on peut agrandir.
 *
 * Le bâtiment en cache le milieu : l'or passe donc à l'extérieur, entre deux
 * traits de vernis, là où il reste visible quel que soit le toit.
 */
export function textureCouronne(): Texture | undefined {
  const c = canevas(128);
  if (!c) return undefined;
  const { toile, ctx } = c;
  for (const [rayon, largeur, couleur] of [
    [47, 32, 'rgba(33, 23, 19, .95)'], [47, 24, '#FFF3D6'], [47, 17, '#FFC94D'],
  ] as const) {
    ctx.strokeStyle = couleur;
    ctx.lineWidth = largeur;
    ctx.beginPath();
    ctx.arc(64, 64, rayon, 0, Math.PI * 2);
    ctx.stroke();
  }
  return enTexture(toile);
}

/**
 * La marque d'une arête constructible : la pastille, étirée en barre.
 *
 * Mêmes couleurs et mêmes épaisseurs, pour qu'un tronçon à bâtir se voie
 * autant qu'une colonie : trop fin, il se confondait avec le joint clair qui
 * sépare deux tuiles.
 */
export function textureTroncon(): Texture | undefined {
  const toile = document.createElement('canvas');
  toile.width = 256;
  toile.height = 92;
  const ctx = toile.getContext('2d');
  if (!ctx) return undefined;
  const navette = (retrait: number, couleur: string): void => {
    ctx.fillStyle = couleur;
    ctx.beginPath();
    ctx.roundRect(retrait, retrait, 256 - retrait * 2, 92 - retrait * 2, 46 - retrait);
    ctx.fill();
  };
  navette(1, 'rgba(33, 23, 19, .95)');
  navette(15, '#FFF3D6');
  navette(23, '#FFC94D');
  return enTexture(toile);
}

/** Le halo d'or sous l'emplacement que le pointeur désigne. */
export function textureHalo(): Texture | undefined {
  const c = canevas(128);
  if (!c) return undefined;
  const { toile, ctx } = c;
  const halo = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
  halo.addColorStop(0, 'rgba(255, 214, 110, .95)');
  halo.addColorStop(0.45, 'rgba(255, 190, 70, .5)');
  halo.addColorStop(1, 'rgba(255, 170, 50, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 128, 128);
  return enTexture(toile);
}

/** Ce qu'un port annonce : son taux, et la marchandise s'il en exige une. */
const MARCHANDISE: Readonly<Record<string, string>> = {
  wood: 'Bois', brick: 'Argile', wool: 'Laine', grain: 'Blé', ore: 'Minerai',
  merchant: 'Marchand', generic: 'Tout',
  // Les deux ports à contrat du §11 : leur ligne du bas dit l'échange entier,
  // parce que leur taux seul ne suffit pas à les distinguer d'un 2:1 ordinaire.
  mining: 'Minerai → Or', commercial: 'Deux sortes',
  // Le port royal n'échange rien : il donne de l'Influence (§17).
  royal: 'Influence',
};

/**
 * Le gros chiffre du panneau.
 *
 * Le port générique prend trois cartes, tous les autres deux. Ce n'est donc
 * pas le taux qui distingue les ports à contrat — c'est la ligne du dessous,
 * et c'est pour cela qu'elle porte l'échange en toutes lettres.
 */
const TAUX: Readonly<Record<string, string>> = {
  generic: '3:1',
  // Une couronne plutôt qu'un taux : le port royal ne commerce pas, et
  // afficher « 2:1 » y ferait attendre un échange qui n'existe pas.
  royal: '\u{1F451}',
};

/**
 * Le panneau d'un port.
 *
 * Une planche clouée, lisible de loin : le taux en gros, la marchandise en
 * petit. Un port générique prend trois ressources pour une, les autres deux.
 */
export function texturePort(kind: string): Texture | undefined {
  const c = canevas(256);
  if (!c) return undefined;
  const { toile, ctx } = c;
  const T = 256;
  const taux = TAUX[kind] ?? '2:1';

  ctx.clearRect(0, 0, T, T);
  // La planche n'occupe pas tout le carré : le reste est transparent, ce qui
  // évite un rectangle plein flottant au-dessus de la mer.
  const h = T * 0.56;
  const y = (T - h) / 2;
  ctx.fillStyle = '#8A6A42';
  ctx.strokeStyle = '#3E2E1C';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(T * 0.06, y, T * 0.88, h, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FBF3E2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${T * 0.3}px Georgia, serif`;
  ctx.fillText(taux, T / 2, y + h * 0.36);
  const legende = MARCHANDISE[kind] ?? kind;
  // « Minerai → Or » est deux fois plus long que « Blé » : à taille fixe il
  // débordait de la planche et se faisait couper par la transparence.
  const corps = legende.length > 9 ? T * 0.098 : T * 0.13;
  ctx.font = `600 ${corps}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText(legende, T / 2, y + h * 0.74);

  return enTexture(toile);
}

/**
 * L'écume des côtes.
 *
 * Un anneau clair posé au ras de l'eau sous chaque terre. La mer et la
 * falaise se rencontraient sur une arête nette qui trahissait la maquette ;
 * l'écume donne à cette rencontre l'épaisseur qu'elle a dans le monde.
 */
export function textureEcume(): Texture | undefined {
  const c = canevas(256);
  if (!c) return undefined;
  const { toile, ctx } = c;
  const m = 128;
  const degrade = ctx.createRadialGradient(m, m, m * 0.55, m, m, m);
  degrade.addColorStop(0, 'rgba(255,255,255,0)');
  degrade.addColorStop(0.52, 'rgba(233,247,255,.5)');
  degrade.addColorStop(0.78, 'rgba(255,255,255,.28)');
  degrade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = degrade;
  ctx.fillRect(0, 0, 256, 256);
  return enTexture(toile);
}

/** La croix d'un emplacement gelé — une règle qu'aucun dessin ne dirait. */
export function textureGel(): Texture | undefined {
  const c = canevas(128);
  if (!c) return undefined;
  const { toile, ctx } = c;
  ctx.strokeStyle = '#EDF4FF';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(20,40,70,.9)';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(34, 34); ctx.lineTo(94, 94);
  ctx.moveTo(94, 34); ctx.lineTo(34, 94);
  ctx.stroke();
  return enTexture(toile);
}

/**
 * Les tuiles peintes, chargées une fois pour toutes.
 *
 * Le cache est global au module et non au plateau : une partie qui se
 * relance, ou un plateau qui se remonte après un changement de taille, ne
 * doit pas repayer le chargement de dix images d'un demi-méga-octet.
 */
const chargeur = new TextureLoader();
const cache = new Map<string, Texture>();

export function textureTerrain(terrain: string): Texture {
  const connue = cache.get(terrain);
  if (connue) return connue;
  const texture = chargeur.load(`/assets/tiles/tile_${terrain}.jpg`);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  cache.set(terrain, texture);
  return texture;
}

/**
 * La disposition des points d'une face, en douzièmes de côté.
 *
 * Les mêmes coordonnées que les dés du bandeau (`ui/Dice.tsx`) : le dé qui
 * roule sur le plateau et celui qui reste en haut de l'écran doivent porter
 * le même dessin, sans quoi on croit lire deux jeux différents.
 */
const POINTS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  1: [[6, 6]],
  2: [[3.5, 3.5], [8.5, 8.5]],
  3: [[3.5, 3.5], [6, 6], [8.5, 8.5]],
  4: [[3.5, 3.5], [8.5, 3.5], [3.5, 8.5], [8.5, 8.5]],
  5: [[3.5, 3.5], [8.5, 3.5], [6, 6], [3.5, 8.5], [8.5, 8.5]],
  6: [[3.5, 3.2], [8.5, 3.2], [3.5, 6], [8.5, 6], [3.5, 8.8], [8.5, 8.8]],
};

/**
 * Une face de dé, en os poli.
 *
 * Les points sont creusés plutôt que peints : un disque sombre surmonté d'un
 * croissant clair, qui est tout ce qu'il faut pour que l'œil y voie un trou.
 * À la taille où le dé s'arrête sur la carte — deux centimètres d'écran — la
 * différence entre un point plat et un point creusé est ce qui distingue un
 * dé d'un cube à pois.
 *
 * Les points restent bien à l'intérieur de la face : la boîte est arrondie,
 * et sa texture s'enroule sur le congé des arêtes. Un point posé au bord s'y
 * étirerait.
 */
export function textureFaceDe(valeur: number): Texture | undefined {
  const c = canevas(256);
  if (!c) return undefined;
  const { toile, ctx } = c;
  const T = 256;
  const pas = T / 12;

  const os = ctx.createRadialGradient(T * 0.34, T * 0.3, T * 0.05, T / 2, T / 2, T * 0.78);
  os.addColorStop(0, '#FDF8EC');
  os.addColorStop(0.68, '#F0E6D2');
  os.addColorStop(1, '#DCCEB4');
  ctx.fillStyle = os;
  ctx.fillRect(0, 0, T, T);

  const rayon = pas * 1.05;
  for (const [cx, cy] of POINTS[valeur] ?? []) {
    const x = cx * pas;
    const y = cy * pas;

    ctx.fillStyle = valeur === 1 ? '#A3271B' : '#33291D';
    ctx.beginPath();
    ctx.arc(x, y, rayon, 0, Math.PI * 2);
    ctx.fill();

    // Le croissant de lumière, en haut à gauche comme le soleil de la scène.
    ctx.strokeStyle = 'rgba(255,255,255,.5)';
    ctx.lineWidth = rayon * 0.28;
    ctx.beginPath();
    ctx.arc(x, y, rayon * 0.82, Math.PI * 0.75, Math.PI * 1.75);
    ctx.stroke();
  }

  return enTexture(toile);
}

/**
 * Le total d'un lancer, en grand, tel qu'il s'affiche au-dessus des dés.
 *
 * Pas de plaque sous le chiffre : les dés viennent de se poser juste en
 * dessous, et un cartouche de plus au milieu de la carte ferait un troisième
 * objet là où il n'y a qu'une chose à dire. Le nombre porte donc son propre
 * contraste — une encre claire, un liseré sombre, une ombre portée — ce qui
 * lui permet de rester lisible aussi bien sur la mer que sur le sable.
 *
 * Le sept est rouge. C'est la couleur que les jetons donnent déjà aux
 * nombres qui sortent le plus, et c'est aussi celui qui ne rapporte rien à
 * personne et fait bouger le voleur : les deux lectures disent la même chose,
 * regarde ce nombre-là.
 */
export function textureTotal(valeur: number): Texture | undefined {
  const c = canevas();
  if (!c) return undefined;
  const { toile, ctx } = c;
  const T = DEFINITION;

  ctx.clearRect(0, 0, T, T);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Deux chiffres tiennent dans la même largeur qu'un seul : le dix, le onze
  // et le douze rétrécissent, comme sur les jetons.
  ctx.font = `700 ${T * (valeur >= 10 ? 0.56 : 0.74)}px Georgia, "Times New Roman", serif`;

  // L'ombre d'abord, portée vers le bas comme celle de tout le plateau : elle
  // décolle le nombre du décor sans qu'aucun cadre n'ait à le faire.
  ctx.shadowColor = 'rgba(24, 16, 8, .55)';
  ctx.shadowBlur = T * 0.055;
  ctx.shadowOffsetY = T * 0.02;

  ctx.lineWidth = T * 0.055;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = valeur === 7 ? '#4A1109' : '#2A2118';
  ctx.strokeText(String(valeur), T / 2, T / 2);

  // Le remplissage sans ombre : sinon elle se dépose aussi sous le chiffre et
  // l'encre paraît sale.
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = valeur === 7 ? '#E8654E' : '#FBF3E2';
  ctx.fillText(String(valeur), T / 2, T / 2);

  return enTexture(toile);
}
