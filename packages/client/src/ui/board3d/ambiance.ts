/**
 * Ce qui vit autour du plateau sans rien vouloir dire.
 *
 * Des voiliers qui croisent au large, des mouettes, la fumée des villes. Rien
 * de tout cela n'appartient à la partie : aucun de ces objets ne doit donc
 * pouvoir se confondre avec une pièce, attirer l'œil pendant un tour, ni
 * coûter une image à qui joue sur son téléphone. D'où trois règles — ils
 * restent hors des terres ou au-dessus d'elles, ils sont lents, et chaque
 * famille tient en un seul appel de dessin.
 */

import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh, Matrix4,
  MeshBasicMaterial, MeshStandardMaterial, type Object3D, Points, Quaternion,
  ShaderMaterial, Vector3, Euler,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import type { Point3 } from './geometrie.js';

/** Un tour du monde en soixante-douze pas : assez pour que la route soit ronde. */
const PAS_ROUTE = 72;
/** À quelle distance des côtes passent les voiliers — au large des ports. */
const AU_LARGE = 2.5;

/**
 * La route des voiliers : le tour de l'archipel, au large de ses côtes.
 *
 * Dans chaque direction, on va jusqu'à la terre la plus lointaine et l'on
 * ajoute de l'eau. La terre la plus lointaine des directions *voisines*
 * compte aussi, sans quoi un cap ferait une encoche dans la route et un
 * bateau passerait sur son flanc.
 */
export function routeAuLarge(terres: readonly Point3[]): Point3[] {
  if (terres.length === 0) return [];
  const centre = {
    x: terres.reduce((s, t) => s + t.x, 0) / terres.length,
    z: terres.reduce((s, t) => s + t.z, 0) / terres.length,
  };
  const portees = Array.from({ length: PAS_ROUTE }, (_, k) => {
    const angle = (k / PAS_ROUTE) * Math.PI * 2;
    const ux = Math.cos(angle);
    const uz = Math.sin(angle);
    let portee = 0;
    for (const t of terres) {
      const dx = t.x - centre.x;
      const dz = t.z - centre.z;
      const long = dx * ux + dz * uz;
      const travers = Math.abs(dx * uz - dz * ux);
      if (long > 0 && travers < AU_LARGE) portee = Math.max(portee, long + 1);
    }
    return portee + AU_LARGE;
  });
  // Lissée par l'extérieur : la moyenne arrondit, le maximum empêche qu'elle
  // ramène la route sur une terre.
  const lisses = portees.map((p, k) => {
    let somme = 0;
    for (let i = -4; i <= 4; i++) somme += portees[(k + i + PAS_ROUTE) % PAS_ROUTE] as number;
    return Math.max(p, somme / 9);
  });
  return lisses.map((r, k) => {
    const angle = (k / PAS_ROUTE) * Math.PI * 2;
    return { x: centre.x + Math.cos(angle) * r, z: centre.z + Math.sin(angle) * r };
  });
}

/** Peint toute une géométrie d'une couleur, pour la fondre avec d'autres. */
function teinter(geo: BufferGeometry, couleur: string): BufferGeometry {
  const c = new Color(couleur);
  const plate = geo.index ? geo.toNonIndexed() : geo;
  const nombre = plate.getAttribute('position').count;
  const teintes = new Float32Array(nombre * 3);
  for (let i = 0; i < nombre; i++) teintes.set([c.r, c.g, c.b], i * 3);
  plate.setAttribute('color', new BufferAttribute(teintes, 3));
  plate.deleteAttribute('uv');
  plate.computeVertexNormals();
  return plate;
}

function triangles(...points: number[]): BufferGeometry {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  return geo;
}

function fondre(morceaux: BufferGeometry[]): BufferGeometry {
  const total = mergeGeometries(morceaux, false);
  for (const geo of morceaux) geo.dispose();
  if (!total) throw new Error('Géométrie impossible à fusionner');
  return total;
}

/** Un voilier : coque effilée, grand-voile écrue, foc couleur d'argile. */
function geoVoilier(): BufferGeometry {
  const coque = new BoxGeometry(0.86, 0.17, 0.28, 4, 1, 1);
  const p = coque.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const t = Math.abs(p.getX(i)) / 0.43;
    // La proue et la poupe se ferment, le fond est plus étroit que le pont.
    p.setZ(i, p.getZ(i) * (1 - 0.85 * t ** 2) * (p.getY(i) < 0 ? 0.55 : 1));
    if (p.getY(i) > 0) p.setY(i, p.getY(i) + 0.06 * t ** 2);
  }
  coque.translate(0, 0.07, 0);
  const mat = new BoxGeometry(0.03, 0.95, 0.03);
  mat.translate(0.05, 0.55, 0);
  return fondre([
    teinter(coque, '#4A2C1C'),
    teinter(mat, '#2B1B12'),
    teinter(triangles(0.02, 0.24, 0, 0.02, 1.02, 0, -0.44, 0.27, 0.13), '#FFF6E2'),
    teinter(triangles(0.08, 0.90, 0, 0.08, 0.24, 0.02, 0.44, 0.22, 0.09), '#D9743A'),
  ]);
}

/** Le sillage : un triangle qui s'ouvre et s'éteint vers l'arrière. */
function geoSillage(): BufferGeometry {
  const geo = triangles(-0.25, 0, 0, -1.9, 0, 0.34, -1.9, 0, -0.34);
  geo.setAttribute('color', new BufferAttribute(new Float32Array([1, 1, 1, 0.4, 1, 1, 1, 0, 1, 1, 1, 0]), 4));
  return geo;
}

/** Une mouette : deux ailes cassées au coude. Aplatir sa hauteur la fait battre. */
function geoMouette(): BufferGeometry {
  const aile = (s: number): number[] => [
    0.07, 0, 0, -0.07, 0, 0, 0.03, 0.12, 0.2 * s,
    -0.07, 0, 0, -0.07, 0.12, 0.2 * s, 0.03, 0.12, 0.2 * s,
    0.03, 0.12, 0.2 * s, -0.07, 0.12, 0.2 * s, -0.1, 0.03, 0.46 * s,
  ];
  return triangles(...aile(1), ...aile(-1), 0.16, 0, 0, -0.14, 0.02, 0.035, -0.14, 0.02, -0.035);
}

/**
 * La fumée : des bouffées qui montent, dérivent et se dissipent.
 *
 * Dessinées en boules franches, claires dessus et bistre dessous, comme le
 * reste du jeu. Un voile réaliste se perdait dans les terres claires : à la
 * vue d'ensemble, seule la forme d'un panache se reconnaît.
 */
function matiereFumee(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTemps: { value: 0 }, uEchelle: { value: 1 } },
    vertexShader: /* glsl */`
      attribute float aPhase;
      uniform float uTemps, uEchelle;
      varying float vAge;
      void main() {
        vAge = fract(uTemps * 0.16 + aPhase);
        vec3 p = position;
        p.y += vAge * 1.35;
        // Le vent vient d'où vient le soleil, et prend la fumée en hauteur.
        p.x += vAge * vAge * 0.55 + sin(vAge * 7.0 + aPhase * 30.0) * 0.045;
        p.z -= vAge * vAge * 0.25;
        vec4 vue = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * vue;
        gl_PointSize = uEchelle * (0.19 + vAge * 0.38) / -vue.z;
      }`,
    fragmentShader: /* glsl */`
      varying float vAge;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.72, d) * smoothstep(0.0, 0.08, vAge) * smoothstep(1.0, 0.45, vAge) * 0.88;
        if (a < 0.01) discard;
        float ombre = smoothstep(0.35, 0.95, gl_PointCoord.y + (gl_PointCoord.x - 0.5) * 0.4);
        gl_FragColor = vec4(mix(vec3(0.99, 0.96, 0.90), vec3(0.62, 0.55, 0.50), ombre), a);
      }`,
  });
}

const BOUFFEES = 5;

export interface Cheminee { readonly x: number; readonly y: number; readonly z: number }

export class Ambiance {
  private readonly voiliers: InstancedMesh;
  private readonly sillages: InstancedMesh;
  private readonly mouettes: InstancedMesh | undefined;
  private readonly fumees: Points<BufferGeometry, ShaderMaterial> | undefined;
  private route: Point3[] = [];
  private longueurs: number[] = [];
  private centre: Point3 = { x: 0, z: 0 };
  private rayon = 10;
  private foyers = '';

  /**
   * `sobre` est le niveau de détail réduit : deux voiliers, et c'est tout.
   * Ils ne coûtent que deux appels de dessin, et une mer sans personne
   * dessus est ce qui fait le plus ressembler la carte à un fond d'écran.
   */
  constructor(
    private readonly parent: Object3D,
    private readonly surface: number,
    sobre: boolean,
  ) {
    const nombre = sobre ? 2 : 5;
    this.voiliers = new InstancedMesh(
      geoVoilier(),
      new MeshStandardMaterial({
        vertexColors: true, roughness: 0.8, side: DoubleSide, flatShading: true,
        emissive: 0x4a4034,
      }),
      nombre,
    );
    this.sillages = new InstancedMesh(
      geoSillage(),
      new MeshBasicMaterial({
        vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide,
      }),
      nombre,
    );
    this.sillages.renderOrder = 1;
    parent.add(this.voiliers, this.sillages);

    if (!sobre) {
      this.mouettes = new InstancedMesh(
        geoMouette(),
        new MeshBasicMaterial({ color: 0xfffaf0, side: DoubleSide }),
        6,
      );
      this.fumees = new Points(new BufferGeometry(), matiereFumee());
      // Avant les chiffres des jetons : un panache passe derrière un nombre,
      // jamais devant.
      this.fumees.renderOrder = 1;
      this.fumees.visible = false;
      parent.add(this.mouettes, this.fumees);
    }
    for (const objet of [this.voiliers, this.sillages, this.mouettes, this.fumees]) {
      if (objet) objet.frustumCulled = false;
    }
  }

  /** Trace la route des voiliers autour des terres. */
  situer(terres: readonly Point3[]): void {
    this.route = routeAuLarge(terres);
    if (this.route.length === 0) return;
    // La route se parcourt à vitesse constante : on en cumule les longueurs,
    // faute de quoi un bateau filerait dès qu'elle s'éloigne du centre.
    this.longueurs = [0];
    this.route.forEach((p, k) => {
      const q = this.route[(k + 1) % this.route.length] as Point3;
      this.longueurs.push((this.longueurs[k] as number) + Math.hypot(q.x - p.x, q.z - p.z));
    });
    this.centre = {
      x: terres.reduce((s, t) => s + t.x, 0) / terres.length,
      z: terres.reduce((s, t) => s + t.z, 0) / terres.length,
    };
    this.rayon = Math.max(4, ...terres.map((t) => Math.hypot(t.x - this.centre.x, t.z - this.centre.z)));
  }

  /** Allume les cheminées des villes. Sans effet si rien n'a changé. */
  enfumer(cheminees: readonly Cheminee[]): void {
    if (!this.fumees) return;
    const foyers = cheminees.map((c) => `${c.x},${c.y},${c.z}`).join(';');
    if (foyers === this.foyers) return;
    this.foyers = foyers;

    const places = new Float32Array(cheminees.length * BOUFFEES * 3);
    const phases = new Float32Array(cheminees.length * BOUFFEES);
    cheminees.forEach((c, i) => {
      for (let b = 0; b < BOUFFEES; b++) {
        places.set([c.x, c.y, c.z], (i * BOUFFEES + b) * 3);
        phases[i * BOUFFEES + b] = b / BOUFFEES + i * 0.37;
      }
    });
    this.fumees.geometry.dispose();
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(places, 3));
    geo.setAttribute('aPhase', new BufferAttribute(phases, 1));
    this.fumees.geometry = geo;
    this.fumees.visible = cheminees.length > 0;
  }

  /** Où est le bateau qui a parcouru `distance`, et vers où il va. */
  private surLaRoute(distance: number): { x: number; z: number; cap: number } {
    const tour = this.longueurs[this.longueurs.length - 1] as number;
    const d = ((distance % tour) + tour) % tour;
    let k = 0;
    while ((this.longueurs[k + 1] as number) < d) k++;
    const n = this.route.length;
    const [o, a, b, c] = [-1, 0, 1, 2].map((i) => this.route[(k + i + n) % n] as Point3) as
      [Point3, Point3, Point3, Point3];
    const u = (d - (this.longueurs[k] as number))
      / Math.max(1e-6, (this.longueurs[k + 1] as number) - (this.longueurs[k] as number));
    // Le cap se mêle d'un tronçon au suivant : sans quoi la proue tournerait
    // par à-coups, soixante-douze fois par tour.
    const dx = (b.x - o.x) * (1 - u) + (c.x - a.x) * u;
    const dz = (b.z - o.z) * (1 - u) + (c.z - a.z) * u;
    return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, cap: Math.atan2(-dz, dx) };
  }

  /** Avance tout le monde. `hauteurEcran` en pixels réels, pour la taille des bouffées. */
  animer(temps: number, hauteurEcran = 0): void {
    if (this.route.length > 0) {
      const tour = this.longueurs[this.longueurs.length - 1] as number;
      for (let i = 0; i < this.voiliers.count; i++) {
        // Écarts inégaux, allures inégales : une régate, pas un manège.
        const { x, z, cap } = this.surLaRoute(
          tour * ((i * 0.382 + 0.08) % 1) + temps * (0.34 + 0.07 * (i % 3)),
        );
        const houle = Math.sin(temps * 1.1 + i * 2.1);
        _q.setFromEuler(_euler.set(0.1 + houle * 0.07, cap, Math.cos(temps * 0.9 + i) * 0.05, 'YXZ'));
        _m.compose(_p.set(x, this.surface - 0.05 + houle * 0.03, z), _q, _e.setScalar(1.25));
        this.voiliers.setMatrixAt(i, _m);
        _q.setFromEuler(_euler.set(0, cap, 0));
        _m.compose(_p.set(x, this.surface + 0.03, z), _q, _e.setScalar(1.25));
        this.sillages.setMatrixAt(i, _m);
      }
      this.voiliers.instanceMatrix.needsUpdate = true;
      this.sillages.instanceMatrix.needsUpdate = true;
    }

    if (this.mouettes) {
      for (let i = 0; i < this.mouettes.count; i++) {
        // Deux volées de trois, chacune tournant autour d'un point qui dérive.
        const volee = i % 2;
        const lent = temps * 0.05 + volee * 3.1;
        const cx = this.centre.x + Math.sin(lent) * this.rayon * 0.7;
        const cz = this.centre.z + Math.cos(lent * 0.83) * this.rayon * 0.7;
        const angle = temps * (volee ? -0.32 : 0.29) + i * 0.33;
        const r = 2.6 + (i % 3) * 0.7;
        const sens = volee ? -1 : 1;
        // Elles battent des ailes par moments, et planent le reste du temps.
        const effort = Math.max(0, Math.sin(temps * 0.5 + i * 1.3));
        const battement = 0.55 + Math.sin(temps * 9 + i * 2) * 1.05 * effort;
        _q.setFromEuler(_euler.set(0.28 * sens, -angle - (Math.PI / 2) * sens, 0, 'YXZ'));
        _m.compose(
          _p.set(cx + Math.cos(angle) * r, 2.7 + (i % 3) * 0.35 + Math.sin(temps * 0.6 + i) * 0.2,
            cz + Math.sin(angle) * r),
          _q, _e.set(1.15, 1.15 * battement, 1.15),
        );
        this.mouettes.setMatrixAt(i, _m);
      }
      this.mouettes.instanceMatrix.needsUpdate = true;
    }

    if (this.fumees?.visible) {
      const { uTemps, uEchelle } = this.fumees.material.uniforms;
      if (uTemps) uTemps.value = temps;
      if (uEchelle) uEchelle.value = hauteurEcran * 1.3;
    }
  }

  detruire(): void {
    for (const objet of [this.voiliers, this.sillages, this.mouettes, this.fumees]) {
      if (!objet) continue;
      this.parent.remove(objet);
      objet.geometry.dispose();
      (Array.isArray(objet.material) ? objet.material : [objet.material]).forEach((m) => m.dispose());
      if (objet instanceof InstancedMesh) objet.dispose();
    }
  }
}

// Les outils de calcul, partagés d'une image à l'autre : rien n'est alloué
// dans la boucle, donc rien n'est à ramasser.
const _m = new Matrix4();
const _q = new Quaternion();
const _p = new Vector3();
const _e = new Vector3();
const _euler = new Euler();
