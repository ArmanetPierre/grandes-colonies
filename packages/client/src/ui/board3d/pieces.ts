/**
 * Les volumes posés sur la carte.
 *
 * Chaque pièce est fabriquée une fois et fusionnée en une géométrie unique,
 * parce que toutes seront rendues par instanciation : une maison n'est pas un
 * objet de la scène mais une matrice dans un tampon, et un tampon ne sait
 * porter qu'une géométrie. C'est ce qui permet d'afficher les deux cents
 * pièces d'une partie à douze en une poignée d'appels de dessin.
 *
 * Les silhouettes comptent plus que le détail. À la distance de lecture, une
 * colonie fait douze pixels de haut : ce qui la distingue d'une ville n'est
 * pas sa texture, c'est sa masse et son profil. Elles sont donc dessinées
 * pour être reconnues de loin, et supporter qu'on s'approche.
 */

import {
  BoxGeometry, type BufferGeometry, CircleGeometry, Color, CylinderGeometry, LatheGeometry,
  Float32BufferAttribute, RingGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * De combien toutes les pièces d'un joueur sont agrandies.
 *
 * Elles sont dessinées à l'échelle d'une tuile, et cette échelle est trop
 * juste : à douze joueurs, vues de la distance où tient l'archipel, les
 * colonies faisaient huit pixels. Un facteur commun garde leurs proportions
 * entre elles, et laisse encore un tiers d'arête libre entre deux voisines.
 */
const GROSSEUR = 1.32;

/**
 * Ce que les murs empruntent au crépi.
 *
 * Toits pleins, murs éclaircis : c'est l'écart entre les deux, plus que la
 * forme, qui fait lire une maison à dix pixels. Assez peu pour que la pièce
 * reste d'une seule couleur — celle de son joueur.
 */
const MURS = 0.34;

interface Morceau {
  readonly geo: BufferGeometry;
  readonly x?: number; readonly y?: number; readonly z?: number;
  readonly rx?: number; readonly ry?: number; readonly rz?: number;
  /** Part de crépi clair dans la teinte du joueur : les murs, jamais les toits. */
  readonly creme?: number;
}

/**
 * Fusionne en plaçant chaque morceau, et abandonne les pièces détachées.
 *
 * `contour` gonfle chaque morceau d'autant, de tous les côtés : rendue par
 * l'envers et en sombre derrière l'original, la même pièce lui fait un trait
 * de cerne. Gonfler morceau par morceau, et non pousser les sommets le long
 * de leurs normales, évite que le trait se déchire aux arêtes vives — une
 * boîte y a trois normales pour un même coin.
 */
function assembler(
  morceaux: readonly Morceau[], contour = 0, grosseur = 1,
): BufferGeometry {
  const places = morceaux.map(({ geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, creme = 0 }) => {
    if (contour > 0) gonfler(geo, contour / grosseur);
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    if (rz) geo.rotateZ(rz);
    geo.translate(x, y, z);
    const nombre = geo.getAttribute('position').count;
    geo.setAttribute('aCreme', new Float32BufferAttribute(new Float32Array(nombre).fill(creme), 1));
    return geo;
  });
  const total = mergeGeometries(places, false);
  for (const geo of places) geo.dispose();
  if (!total) throw new Error('Géométrie impossible à fusionner');
  if (grosseur !== 1) total.scale(grosseur, grosseur, grosseur);
  total.computeVertexNormals();
  return total;
}

/** Agrandit une forme d'une même épaisseur sur ses trois axes. */
function gonfler(geo: BufferGeometry, epaisseur: number): void {
  geo.computeBoundingBox();
  const boite = geo.boundingBox;
  if (!boite) return;
  const taille = boite.getSize(new Vector3());
  const centre = boite.getCenter(new Vector3());
  const facteur = (cote: number): number => (cote > 1e-6 ? (cote + 2 * epaisseur) / cote : 1);
  geo.translate(-centre.x, -centre.y, -centre.z);
  geo.scale(facteur(taille.x), facteur(taille.y), facteur(taille.z));
  geo.translate(centre.x, centre.y, centre.z);
}

/**
 * La colonie : un corps de logis et son toit.
 *
 * La plus petite pièce du jeu, et la plus nombreuse. Son toit en pyramide
 * suffit à la faire lire comme une habitation là où un simple cube se serait
 * confondu avec un jeton.
 */
export function geoColonie(contour = 0): BufferGeometry {
  return assembler([
    { geo: new BoxGeometry(0.30, 0.20, 0.28), y: 0.10, creme: MURS },
    // Le toit déborde légèrement des murs : sans avancée de toiture, la
    // pyramide se lisait comme la pointe d'un cristal, pas comme un toit.
    { geo: new CylinderGeometry(0, 0.25, 0.20, 4), y: 0.30, ry: Math.PI / 4 },
  ], contour, GROSSEUR);
}

/**
 * La ville : deux corps de bâtiment et une tour.
 *
 * Elle double la production d'une colonie, et sa silhouette double son
 * volume. La tour est ce qui la distingue à la distance où le toit d'une
 * colonie n'est plus qu'un point.
 */
export function geoVille(contour = 0): BufferGeometry {
  return assembler([
    { geo: new BoxGeometry(0.42, 0.22, 0.32), y: 0.11, creme: MURS },
    { geo: new BoxGeometry(0.26, 0.20, 0.26), x: 0.07, y: 0.32, creme: MURS },
    { geo: new CylinderGeometry(0, 0.22, 0.16, 4), x: 0.07, y: 0.50, ry: Math.PI / 4 },
    { geo: new CylinderGeometry(0.09, 0.10, 0.44, 8), x: -0.14, y: 0.22, creme: MURS },
    { geo: new CylinderGeometry(0, 0.12, 0.14, 8), x: -0.14, y: 0.51 },
  ], contour, GROSSEUR);
}

/**
 * La métropole : la ville, fortifiée.
 *
 * Un donjon central et quatre tours d'angle. C'est la pièce la plus chère du
 * jeu et elle doit se voir comme telle : à douze joueurs, repérer d'un coup
 * d'œil qui a déjà bâti sa métropole change la façon dont on négocie.
 */
export function geoMetropole(contour = 0): BufferGeometry {
  const tours = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({
    geo: new CylinderGeometry(0.075, 0.085, 0.40, 8),
    x: sx * 0.20, y: 0.20, z: sz * 0.16, creme: MURS,
  })));
  const toits = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({
    geo: new CylinderGeometry(0, 0.10, 0.13, 8),
    x: sx * 0.20, y: 0.465, z: sz * 0.16,
  })));
  return assembler([
    { geo: new BoxGeometry(0.50, 0.16, 0.40), y: 0.08, creme: MURS },
    ...tours,
    ...toits,
    { geo: new BoxGeometry(0.24, 0.34, 0.24), y: 0.33, creme: MURS },
    { geo: new CylinderGeometry(0, 0.21, 0.18, 4), y: 0.59, ry: Math.PI / 4 },
  ], contour, GROSSEUR);
}

/**
 * Le monument : une colonne sur son socle.
 *
 * Il ne produit rien et ne bloque rien — il ne vaut que ses deux points de
 * victoire. Il est donc vertical et sans toit : rien dans sa forme ne
 * suggère qu'on y habite ou qu'on s'y défend.
 */
export function geoMonument(contour = 0): BufferGeometry {
  return assembler([
    { geo: new BoxGeometry(0.30, 0.07, 0.30), y: 0.035 },
    { geo: new BoxGeometry(0.23, 0.05, 0.23), y: 0.095 },
    { geo: new CylinderGeometry(0.075, 0.10, 0.52, 10), y: 0.38, creme: MURS },
    { geo: new CylinderGeometry(0.13, 0.13, 0.05, 10), y: 0.665 },
    { geo: new CylinderGeometry(0, 0.11, 0.16, 10), y: 0.77 },
  ], contour, GROSSEUR);
}

/**
 * La route : une poutre biseautée.
 *
 * Un prisme à six pans couché est la façon la moins chère d'obtenir un
 * chanfrein : la lumière accroche ses arêtes, là où une simple boîte
 * restait un rectangle plat quelle que soit la lumière.
 */
export function geoRoute(contour = 0): BufferGeometry {
  return assembler([
    { geo: new CylinderGeometry(0.085, 0.085, 0.84, 6), rz: Math.PI / 2 },
  ], contour, GROSSEUR);
}

/**
 * La route maritime : un radeau plutôt qu'une poutre.
 *
 * Plus large, plus plate, posée au ras de l'eau. Elle relie les mêmes
 * sommets qu'une route mais ne se confond pas avec elle : sur un archipel où
 * les deux coexistent, savoir laquelle on regarde décide d'un tour.
 */
export function geoRouteMaritime(contour = 0): BufferGeometry {
  const planches = [-1, 0, 1].map((i) => ({
    geo: new BoxGeometry(0.80, 0.045, 0.085),
    z: i * 0.105,
  }));
  return assembler([
    ...planches,
    { geo: new BoxGeometry(0.10, 0.05, 0.34), x: -0.28, y: 0.03 },
    { geo: new BoxGeometry(0.10, 0.05, 0.34), x: 0.28, y: 0.03 },
  ], contour, GROSSEUR);
}

/**
 * Le voleur : un pion tourné.
 *
 * Une révolution plutôt qu'un assemblage — c'est la seule pièce dont la
 * forme n'a pas à évoquer un bâtiment, et un profil au tour donne la
 * silhouette de pion que tout joueur reconnaît sans légende.
 */
export function geoVoleur(contour = 0): BufferGeometry {
  const profil = [
    new Vector2(0.00, 0.00), new Vector2(0.15, 0.00), new Vector2(0.155, 0.045),
    new Vector2(0.11, 0.075), new Vector2(0.085, 0.16), new Vector2(0.095, 0.27),
    new Vector2(0.13, 0.335), new Vector2(0.115, 0.375), new Vector2(0.06, 0.41),
    new Vector2(0.00, 0.425),
  ];
  return assembler([{ geo: new LatheGeometry(profil, 16) }], contour, 1.8);
}

/**
 * Le rayon d'un jeton.
 *
 * Le chiffre est ce qu'on lit le plus sur la carte, et il ne peut pas être
 * plus grand que son disque. Celui-ci s'arrête là où commencent les routes :
 * au-delà, il mordrait sur les pièces qui bordent la tuile.
 */
const RAYON_JETON = 0.47;

/** Le disque d'un jeton : légèrement conique, pour que la tranche accroche. */
export function geoJeton(): BufferGeometry {
  return new CylinderGeometry(RAYON_JETON, RAYON_JETON + 0.03, 0.075, 32);
}

/** La face d'un jeton, où s'imprime le nombre : un simple disque à plat. */
export function geoFaceJeton(): BufferGeometry {
  const geo = new CircleGeometry(RAYON_JETON, 32);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Le liseré d'une tuile qu'on peut choisir.
 *
 * Un hexagone pointe en haut, comme la maille, et collé au bord : c'est la
 * seule partie d'une tuile où le relief est nul, donc la seule où un trait
 * posé à plat ne s'enfonce pas dans une montagne.
 *
 * De l'or entre deux traits de vernis, comme les pastilles et les barres des
 * autres emplacements : l'or seul se fondait dans les blés. Les teintes sont
 * portées par les sommets, chaque bande ayant les siens.
 */
export function geoLisere(): BufferGeometry {
  const bandes = ([
    [0.79, 0.825, '#211713'], [0.825, 0.845, '#fff3d6'],
    [0.845, 0.935, '#ffc94d'], [0.935, 0.97, '#211713'],
  ] as const).map(([dedans, dehors, couleur]) => {
    const geo = new RingGeometry(dedans, dehors, 6, 1, Math.PI / 2);
    const { r, g, b } = new Color(couleur);
    const nombre = geo.getAttribute('position').count;
    geo.setAttribute('color', new Float32BufferAttribute(
      Array.from({ length: nombre }, () => [r, g, b]).flat(), 3,
    ));
    return geo;
  });
  const total = mergeGeometries(bandes);
  bandes.forEach((geo) => geo.dispose());
  total.rotateX(-Math.PI / 2);
  return total;
}

/**
 * La lueur d'une tuile qui vient de produire.
 *
 * Des parois de lumière qui montent du bord et s'éteignent en hauteur, plus
 * un voile au sol. Le dégradé est porté par les sommets : le mélange est
 * additif, donc une arête noire est une arête invisible, et il n'y a ni
 * texture à charger ni transparence à trier.
 */
export function geoLueur(): BufferGeometry {
  const parois = new CylinderGeometry(0.95, 0.95, 0.8, 6, 1, true).toNonIndexed();
  parois.translate(0, 0.4, 0);
  const sol = new CircleGeometry(0.95, 6, Math.PI / 2).toNonIndexed();
  sol.rotateX(-Math.PI / 2);
  sol.translate(0, 0.05, 0);

  const eclairer = (geo: BufferGeometry, lumiere: (y: number) => number): BufferGeometry => {
    const position = geo.getAttribute('position');
    const teintes = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) teintes.fill(lumiere(position.getY(i)), i * 3, i * 3 + 3);
    geo.setAttribute('color', new Float32BufferAttribute(teintes, 3));
    return geo;
  };
  const total = mergeGeometries([
    eclairer(parois, (y) => (y < 0.4 ? 0.85 : 0)),
    eclairer(sol, () => 0.3),
  ], false);
  parois.dispose();
  sol.dispose();
  if (!total) throw new Error('Géométrie impossible à fusionner');
  return total;
}

/** L'onde qui s'élargit sous une pièce tout juste posée, aux couleurs du joueur. */
export function geoOnde(): BufferGeometry {
  const geo = new RingGeometry(0.33, 0.40, 36);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * L'anneau d'une annonce.
 *
 * Plus grand que celui d'un emplacement proposé, et porté à la couleur de
 * qui l'a faite : deux joueurs qui visent le même sommet doivent voir que
 * l'annonce est contestée avant la fin du cycle, pas après.
 */
export function geoAnneauAnnonce(): BufferGeometry {
  const geo = new TorusGeometry(0.30, 0.028, 8, 28);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * La cible d'un clic, plus large que ce qu'elle sert.
 *
 * Un pouce fait dix millimètres, un sommet en fait deux. Ces volumes ne sont
 * jamais dessinés — ils n'existent que pour être touchés, et leur générosité
 * est ce qui rend le plateau jouable sur téléphone.
 */
export function geoCible(): BufferGeometry {
  const geo = new CylinderGeometry(0.34, 0.34, 0.5, 8);
  return geo;
}

/** La cible d'une arête : allongée dans l'axe de la route. */
export function geoCibleArete(): BufferGeometry {
  return new BoxGeometry(0.8, 0.5, 0.34);
}

/**
 * L'anneau de poussière soulevé quand une pièce atterrit.
 *
 * Un disque à plat, qui portera la même image douce que l'écume : c'est le
 * même objet — un halo sans contour — et lui en fabriquer un second n'aurait
 * rien changé à ce qu'on voit.
 */
export function geoPoussiere(): BufferGeometry {
  const geo = new CircleGeometry(0.55, 20);
  geo.rotateX(-Math.PI / 2);
  return geo;
}
