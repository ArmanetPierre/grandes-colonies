/**
 * Le cadrage, et les gestes qui le changent.
 *
 * La caméra tourne autour d'un point posé sur la carte. Trois nombres la
 * décrivent entièrement : la distance à ce point, l'azimut — de quel côté on
 * regarde — et l'inclinaison. Les gestes ne déplacent jamais la caméra
 * directement, ils modifient ces trois nombres ; c'est ce qui permet de
 * borner chacun séparément et de garantir qu'aucun geste, si maladroit
 * soit-il, ne fasse passer le joueur sous le plateau ou derrière l'horizon.
 *
 * Le plateau se lit à plat. On autorise donc l'inclinaison à varier, mais
 * jamais au point de raser la carte : au-delà, les tuiles du fond se
 * chevauchent et les jetons deviennent illisibles — le rendu serait plus
 * spectaculaire et le jeu injouable.
 */

import { type PerspectiveCamera, Vector3 } from 'three';

import type { Point3 } from './geometrie.js';

/** Inclinaison, mesurée depuis la verticale. Zéro : à la verticale du plateau. */
const POLAIRE_MIN = 0.05;
const POLAIRE_MAX = 1.22;
/**
 * Les inclinaisons de lecture, et ce qu'on leur préfère.
 *
 * Assez pour voir le relief, assez peu pour lire. Une carte étalée en
 * largeur laisse de la hauteur libre : la regarder de plus haut déplie ses
 * tuiles et ne coûte rien. Une carte serrée en hauteur gagne au contraire à
 * être regardée de plus bas. Le poids départage les cas où l'écart ne se
 * verrait pas, en faveur de celle qui montre le mieux les pièces debout.
 */
const INCLINAISONS: readonly (readonly [number, number])[] = [
  [0.62, 1], [0.5, 0.88], [0.72, 1.04],
];

/**
 * Un tour complet, par douzièmes.
 *
 * Trente degrés et pas moins : c'est l'angle qui laisse aux hexagones un côté
 * ou une pointe d'aplomb avec l'écran. Entre deux, la maille penche, et une
 * carte penchée se lit comme une carte mal posée.
 */
const PAS_AZIMUT = Math.PI / 6;

/** Ce que dure un recadrage en douceur, en secondes. */
const DUREE_GLISSE = 0.6;

/**
 * La zone que l'interface recouvre, en pixels depuis chaque bord.
 *
 * Le plateau passe plein écran sous les panneaux. Il ne les évite pas, il
 * sait où ils sont : la mer continue derrière eux, et les terres se rangent
 * dans ce qui reste.
 */
export interface Marges {
  readonly haut: number;
  readonly droite: number;
  readonly bas: number;
  readonly gauche: number;
}

export const SANS_MARGES: Marges = { haut: 0, droite: 0, bas: 0, gauche: 0 };

/** La part de l'écran laissée libre, en coordonnées normalisées (−1 à 1). */
export interface ZoneLibre {
  readonly centreX: number;
  readonly centreY: number;
  readonly demiLargeur: number;
  readonly demiHauteur: number;
}

/**
 * En deçà, la zone libre ne sert plus à rien.
 *
 * Un tiroir ouvert sur un téléphone couché peut recouvrir presque tout
 * l'écran. Y faire tenir l'archipel entier le réduirait à un timbre-poste ;
 * on accepte alors qu'il passe en partie sous le panneau.
 */
const PART_MINIMALE = 0.34;

/** Ce qui reste d'écran une fois les marges ôtées. */
export function zoneLibre(marges: Marges, largeur: number, hauteur: number): ZoneLibre {
  const axe = (avant: number, apres: number, taille: number): readonly [number, number] => {
    if (taille <= 0) return [0, 1];
    const a = Math.max(0, avant);
    const b = Math.max(0, apres);
    // Trop gourmandes, les deux marges cèdent dans la même proportion : la
    // zone garde sa place relative au lieu de sauter au milieu de l'écran.
    const cede = Math.min(1, (taille * (1 - PART_MINIMALE)) / Math.max(1e-6, a + b));
    const debut = (a * cede) / taille;
    const fin = 1 - (b * cede) / taille;
    return [debut + fin - 1, fin - debut];
  };
  const [centreX, demiLargeur] = axe(marges.gauche, marges.droite, largeur);
  // L'écran compte ses pixels vers le bas, la projection compte vers le haut.
  const [versLeBas, demiHauteur] = axe(marges.haut, marges.bas, hauteur);
  return { centreX, centreY: versLeBas === 0 ? 0 : -versLeBas, demiLargeur, demiHauteur };
}

/**
 * L'angle bas droit que prennent les commandes de cadrage, en pixels.
 *
 * Elles flottent dans la zone libre, donc sur la carte. On ne leur réserve
 * pas une marge entière pour autant : on préfère seulement, à taille presque
 * égale, l'orientation qui ne met aucune tuile dessous.
 */
const COMMANDES = { largeur: 64, hauteur: 108 };

/** Tout ce qui décrit un point de vue. */
interface PointDeVue {
  readonly x: number;
  readonly z: number;
  readonly distance: number;
  readonly azimut: number;
  readonly polaire: number;
  /** Où tombe, à l'écran, le point que la caméra regarde. */
  readonly centreX: number;
  readonly centreY: number;
}

const PLEIN_ECRAN: ZoneLibre = { centreX: 0, centreY: 0, demiLargeur: 1, demiHauteur: 1 };

const melange = (a: number, b: number, t: number): number => a + (b - a) * t;

export class Cadrage {
  private readonly cible = new Vector3();
  private azimut = 0;
  private polaire = INCLINAISONS[0]![0];
  private distance = 20;
  private centreX = 0;
  private centreY = 0;

  private zone: ZoneLibre = PLEIN_ECRAN;
  /** Où commence le coin des commandes, dans la zone libre (−1 à 1). */
  private coin = { x: Infinity, y: -Infinity };
  /** Un plateau a-t-il déjà été cadré ? Décide de l'attachement à l'azimut. */
  private cadre = false;
  private distanceMin = 3;
  private distanceMax = 120;
  private repos: PointDeVue = this.vue();

  private glisse: { de: PointDeVue; vers: PointDeVue; debut: number | undefined } | undefined;

  private vue(): PointDeVue {
    return {
      x: this.cible.x, z: this.cible.z, distance: this.distance,
      azimut: this.azimut, polaire: this.polaire,
      centreX: this.centreX, centreY: this.centreY,
    };
  }

  private adopter(vue: PointDeVue): void {
    this.cible.set(vue.x, 0, vue.z);
    this.distance = vue.distance;
    this.azimut = vue.azimut;
    this.polaire = vue.polaire;
    this.centreX = vue.centreX;
    this.centreY = vue.centreY;
  }

  /** Déclare la zone où le prochain cadrage devra faire tenir le plateau. */
  reserver(marges: Marges, largeur: number, hauteur: number): void {
    this.zone = zoneLibre(marges, largeur, hauteur);
    this.coin = {
      x: 1 - (2 * COMMANDES.largeur) / Math.max(1, largeur * this.zone.demiLargeur),
      y: -1 + (2 * COMMANDES.hauteur) / Math.max(1, hauteur * this.zone.demiHauteur),
    };
  }

  /**
   * Cadre pour que tous ces points restent visibles dans la zone libre.
   *
   * On ne calcule pas le point de vue, on le cherche : les points sont
   * projetés, la cible est ramenée au milieu de ce qu'ils couvrent, et la
   * distance est corrigée du dépassement mesuré. Quelques tours suffisent.
   *
   * Une formule fermée aurait semblé plus propre et se serait trompée deux
   * fois. D'abord parce que, vue de biais, une carte ne se projette pas comme
   * un rectangle : son bord proche occupe bien plus de place que le bord
   * lointain, et aucun facteur en cosinus ne rend compte de cette asymétrie.
   * Ensuite parce qu'un plateau n'est pas un rectangle : le cadrer sur son
   * rectangle englobant réserve de la place pour quatre coins vides et
   * rapetisse tout le reste d'autant.
   *
   * D'où la liste de points plutôt que des bornes. L'appelant y met ce qui
   * doit tenir à l'écran — les tuiles, mais aussi les panneaux de port qui
   * flottent au large et qu'une emprise calculée sur les seuls hexagones
   * laissait dépasser du cadre.
   */
  cadrer(
    points: readonly Point3[],
    centre: Point3,
    rayon: number,
    camera: PerspectiveCamera,
    marge = 1.06,
  ): void {
    this.glisse = undefined;

    /*
     * L'orientation du plateau suit celle de l'écran.
     *
     * Un archipel a une direction principale, et l'écran aussi. Couché en
     * travers d'un téléphone tenu debout, il recule jusqu'à tenir entre les
     * bords et laisse deux grandes bandes de mer vide ; sur un écran large,
     * un chapelet d'îles gagne souvent à suivre la diagonale. On ne devine
     * pas : on essaie le tour complet et l'on garde le meilleur.
     *
     * Le critère est la taille moyenne des tuiles à l'écran. Ce n'est ni la
     * distance atteinte — on peut s'approcher d'un bandeau — ni le rectangle
     * couvert, qu'une carte en diagonale remplit de mer. C'est ce que le
     * joueur doit lire, donc c'est ce qu'on mesure.
     *
     * Trois préférences, toutes légères. Le nord en haut, parce que douze
     * joueurs se désignent les îles à voix haute. À défaut, pas la tête en
     * bas. Et surtout l'orientation déjà à l'écran : ouvrir un panneau change
     * la zone libre, et une carte qui pivoterait pour si peu ferait perdre
     * ses repères à qui cherchait une route.
     */
    const essais: { vue: PointDeVue; note: number }[] = [];
    const essayer = (azimut: number, polaire: number, poids: number): void => {
      const { vue, taille } = this.ajuster(points, centre, rayon, camera, azimut, polaire, marge);
      essais.push({ vue, note: taille * poids });
    };
    const poidsDe = (azimut: number): number => {
      if (this.cadre && Math.abs(azimut - this.repos.azimut) < 1e-6) return 1.2;
      if (Math.abs(azimut) < 1e-6) return 1.06;
      return Math.cos(azimut) > 0 ? 1.02 : 1;
    };
    const meilleur = (): PointDeVue =>
      essais.reduce((a, b) => (b.note > a.note ? b : a)).vue;

    const [inclinaison] = INCLINAISONS[0]!;
    for (let k = -5; k <= 6; k++) essayer(k * PAS_AZIMUT, inclinaison, poidsDe(k * PAS_AZIMUT));
    const { azimut } = meilleur();
    for (const [polaire, poids] of INCLINAISONS.slice(1)) {
      essayer(azimut, polaire, poids * poidsDe(azimut));
    }

    this.adopter(meilleur());
    this.repos = this.vue();
    this.cadre = true;

    /*
     * Les deux bouts de la course de zoom.
     *
     * Ils étaient calculés larges — un dix-huitième du rayon d'un côté, huit
     * fois de l'autre — et les deux extrémités étaient inexploitables : on ne
     * savait plus où l'on était au plus près, et le plateau flottait,
     * minuscule, au milieu de la mer au plus loin.
     *
     * Ils se resserrent donc autour du cadrage d'ensemble. Le joueur peut
     * toujours examiner un carrefour et toujours prendre du recul, mais aucun
     * des deux gestes ne le perd. La butée arrière se mesure sur la distance
     * trouvée, et non sur le seul rayon : un écran étroit ou très encombré
     * oblige à reculer davantage, et elle l'en empêchait sans rien dire.
     */
    this.distanceMin = Math.min(Math.max(6, rayon * 0.5), this.distance);
    this.distanceMax = Math.max(26, rayon * 3, this.distance * 1.5);

    this.appliquer(camera);
  }

  /**
   * Le meilleur point de vue pour une orientation donnée, et la taille
   * moyenne qu'y prennent les tuiles.
   *
   * La projection est écrite à la main plutôt que demandée à la caméra. Dans
   * le repère de la cible, elle tient en trois lignes : un point à `d` sur la
   * droite et `f` vers l'avant est à la profondeur `D + f·sin φ`, et se voit
   * à `f·cos φ` au-dessus du centre. Quatorze points de vue essayés sur
   * trois cents points n'y coûtent qu'une milliseconde.
   */
  private ajuster(
    points: readonly Point3[], centre: Point3, rayon: number, camera: PerspectiveCamera,
    azimut: number, polaire: number, marge: number,
  ): { vue: PointDeVue; taille: number } {
    const cosA = Math.cos(azimut);
    const sinA = Math.sin(azimut);
    const sinP = Math.sin(polaire);
    const cosP = Math.cos(polaire);
    const champ = Math.tan((camera.fov * Math.PI) / 360);
    const demiH = champ * this.zone.demiHauteur;
    const demiL = champ * (camera.aspect || 1) * this.zone.demiLargeur;

    // `deplacer()` fixe la convention : la droite de l'écran vaut
    // (cos azimut, −sin azimut) et son haut (−sin azimut, −cos azimut).
    let droite = 0;
    let avant = 0;
    let distance = Math.max(rayon * 2, 6);
    let taille = 0;
    let masque = false;

    for (let tour = 0; tour < 10; tour++) {
      let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
      let somme = 0;
      masque = false;
      for (const point of points) {
        const px = point.x - centre.x;
        const pz = point.z - centre.z;
        const d = px * cosA - pz * sinA - droite;
        const f = -px * sinA - pz * cosA - avant;
        const profondeur = Math.max(0.1, distance + f * sinP);
        const x = d / (profondeur * demiL);
        const y = (f * cosP) / (profondeur * demiH);
        if (x < xMin) xMin = x;
        if (x > xMax) xMax = x;
        if (y < yMin) yMin = y;
        if (y > yMax) yMax = y;
        if (x > this.coin.x && y < this.coin.y) masque = true;
        // Une tuile au sol rétrécit comme le cube de son éloignement, et
        // d'autant qu'on la regarde en biais.
        somme += (distance * cosP) / profondeur ** 3;
      }
      if (points.length === 0) break;
      taille = somme / points.length;

      droite += ((xMin + xMax) / 2) * distance * demiL;
      avant += (((yMin + yMax) / 2) * distance * demiH) / cosP;
      const etendue = Math.max(xMax - xMin, yMax - yMin) / 2;
      if (etendue <= 1e-4) break;
      distance = Math.max(6, distance * etendue * marge);
    }

    return {
      taille: masque ? taille * 0.88 : taille,
      vue: {
        x: centre.x + droite * cosA - avant * sinA,
        z: centre.z - droite * sinA - avant * cosA,
        distance, azimut, polaire,
        centreX: this.zone.centreX, centreY: this.zone.centreY,
      },
    };
  }

  /**
   * Rejoue le dernier changement de point de vue en douceur.
   *
   * L'appelant donne d'où l'on vient ; l'arrivée est là où l'on est. C'est ce
   * qui laisse `cadrer()` instantané et juste : le mouvement s'ajoute après
   * coup, et l'ôter — sous `prefers-reduced-motion` — ne change rien au
   * cadrage obtenu.
   */
  glisserDepuis(de: PointDeVue): void {
    const vers = this.vue();
    // Le plus court chemin d'un azimut à l'autre : sans quoi passer de 170°
    // à −170° ferait faire à la carte un tour presque complet.
    const ecart = Math.atan2(Math.sin(de.azimut - vers.azimut), Math.cos(de.azimut - vers.azimut));
    const depart = { ...de, azimut: vers.azimut + ecart };
    this.glisse = { de: depart, vers, debut: undefined };
    this.adopter(depart);
  }

  /** Le point de vue courant, à rendre plus tard à `glisserDepuis`. */
  get pointDeVue(): PointDeVue { return this.vue(); }

  /** Avance un recadrage en cours. Renvoie `true` tant qu'il dure. */
  animer(temps: number): boolean {
    const g = this.glisse;
    if (!g) return false;
    g.debut ??= temps;
    const u = Math.min(1, (temps - g.debut) / DUREE_GLISSE);
    if (u >= 1) {
      this.glisse = undefined;
      this.adopter(g.vers);
      return false;
    }
    const t = u * u * (3 - 2 * u);
    this.adopter({
      x: melange(g.de.x, g.vers.x, t),
      z: melange(g.de.z, g.vers.z, t),
      distance: melange(g.de.distance, g.vers.distance, t),
      azimut: melange(g.de.azimut, g.vers.azimut, t),
      polaire: melange(g.de.polaire, g.vers.polaire, t),
      centreX: melange(g.de.centreX, g.vers.centreX, t),
      centreY: melange(g.de.centreY, g.vers.centreY, t),
    });
    return true;
  }

  /** Revient au cadrage d'origine, sans toucher à ce que le joueur regarde. */
  recentrer(): void {
    this.glisse = undefined;
    // On revient à l'orientation choisie pour cet écran, pas à zéro : sur un
    // téléphone tenu debout, zéro est justement celle qui gaspille l'écran.
    this.adopter(this.repos);
  }

  /** Le joueur a-t-il bougé la caméra ? Décide de l'offre de recentrage. */
  get deplace(): boolean {
    // Une carte qui glisse vers son cadrage n'a été déplacée par personne.
    if (this.glisse) return false;
    return this.azimut !== this.repos.azimut
      || this.polaire !== this.repos.polaire
      || Math.abs(this.distance - this.repos.distance) > 0.01
      || Math.abs(this.cible.x - this.repos.x) > 0.01
      || Math.abs(this.cible.z - this.repos.z) > 0.01;
  }

  /** L'azimut du cadrage d'ensemble : de quel côté la carte se lit. */
  get azimutDeLecture(): number { return this.repos.azimut; }
  /** L'azimut du moment, pour tourner vers le joueur ce qui porte du texte. */
  get azimutCourant(): number { return this.azimut; }

  /**
   * Fait glisser la carte sous le doigt.
   *
   * Le point visé reste sous le doigt : c'est la seule façon de déplacer une
   * carte qui ne demande pas d'apprentissage. Le déplacement vertical est
   * corrigé de l'inclinaison — vu de biais, un pixel d'écran couvre d'autant
   * plus de terrain que la caméra est basse.
   */
  deplacer(dx: number, dy: number, hauteurPixels: number, camera: PerspectiveCamera): void {
    this.glisse = undefined;
    const fov = (camera.fov * Math.PI) / 180;
    const parPixel = (2 * this.distance * Math.tan(fov / 2)) / Math.max(1, hauteurPixels);
    const droite = { x: Math.cos(this.azimut), z: -Math.sin(this.azimut) };
    const avant = { x: -Math.sin(this.azimut), z: -Math.cos(this.azimut) };
    const raccourci = Math.max(0.3, Math.cos(this.polaire));

    this.cible.x -= droite.x * dx * parPixel;
    this.cible.z -= droite.z * dx * parPixel;
    this.cible.x += (avant.x * dy * parPixel) / raccourci;
    this.cible.z += (avant.z * dy * parPixel) / raccourci;
  }

  zoomer(facteur: number): void {
    this.glisse = undefined;
    this.distance = Math.min(this.distanceMax, Math.max(this.distanceMin, this.distance / facteur));
  }

  tourner(dAzimut: number, dPolaire: number): void {
    this.glisse = undefined;
    this.azimut += dAzimut;
    this.polaire = Math.min(POLAIRE_MAX, Math.max(POLAIRE_MIN, this.polaire + dPolaire));
  }

  /**
   * Reporte le point de vue sur la caméra.
   *
   * Le décalage vers la zone libre passe par la projection, et non par la
   * cible. Viser à côté du plateau l'aurait aussi amené dans la zone, mais
   * zoomer ou tourner aurait alors pivoté autour d'un point de mer. Décentrer
   * la projection garde la cible au milieu de ce qu'on voit — et comme le
   * lancer de rayon, la chute des dés et `projeterHex` passent tous par la
   * matrice de projection, ils restent justes sans rien savoir des marges.
   */
  appliquer(camera: PerspectiveCamera): void {
    const sin = Math.sin(this.polaire);
    camera.position.set(
      this.cible.x + this.distance * sin * Math.sin(this.azimut),
      this.cible.y + this.distance * Math.cos(this.polaire),
      this.cible.z + this.distance * sin * Math.cos(this.azimut),
    );
    camera.lookAt(this.cible);

    const { aspect, view } = camera;
    const dx = (-this.centreX * aspect) / 2;
    const dy = this.centreY / 2;
    if (!view && dx === 0 && dy === 0) return;
    if (view && view.offsetX === dx && view.offsetY === dy && view.fullWidth === aspect) return;
    camera.setViewOffset(aspect, 1, dx, dy, aspect, 1);
  }

  /** La distance courante — l'échelle à laquelle dimensionner ce qui doit rester lisible. */
  get eloignement(): number { return this.distance; }
}
