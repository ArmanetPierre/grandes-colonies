/**
 * L'océan.
 *
 * Un plan très large, animé d'une houle calme. Il remplace les tuiles de mer
 * de l'ancien plateau : dessiner l'eau comme un pavage d'hexagones obligeait
 * à répéter la même image quarante-sept fois, et la répétition se voyait. Une
 * seule nappe continue, qui bouge, coûte moins cher et ment moins.
 *
 * Le matériau n'est pas écrit de zéro. On part du matériau standard de
 * Three.js et on greffe la houle dans son shader : l'éclairage, les ombres
 * reçues et la brume de distance restent ceux du moteur, et continueront de
 * fonctionner si la scène change d'éclairage. Un shader entièrement à soi
 * aurait fallu tout réimplémenter pour gagner une vague.
 */

import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial,
  PlaneGeometry, RedFormat, RepeatWrapping, RGBAFormat, Vector4,
} from 'three';

import type { Point3 } from './geometrie.js';

/**
 * Le paramètre que Three.js passe au greffon de shader.
 *
 * Son nom a changé d'une version à l'autre — `Shader`, puis
 * `WebGLProgramParametersWithUniforms`. On le déduit de la signature du
 * matériau plutôt que de l'importer : la greffe survit ainsi à la prochaine
 * mise à jour sans qu'on ait à courir après un nom de type.
 */
type ParametresShader = Parameters<MeshStandardMaterial['onBeforeCompile']>[0];

/**
 * Les trois trains de vagues.
 *
 * Décrits ici, en TypeScript, et non dans le shader : leur amplitude totale
 * décide de la hauteur à laquelle il faut poser tout ce qui flotte, et cette
 * hauteur doit se lire depuis le reste du programme. Les avoir écrits en
 * dur dans le GLSL les rendait invisibles au code qui en dépendait — les
 * panneaux de port disparaissaient sous les crêtes puis réapparaissaient,
 * ce qui ressemblait à un défaut d'affichage et n'était qu'un chiffre
 * augmenté d'un côté sans l'être de l'autre.
 */
const HOULES = [
  { direction: [1.0, 0.35], nombreDOnde: 0.55, amplitude: 0.065, vitesse: 0.75 },
  { direction: [-0.55, 1.0], nombreDOnde: 0.95, amplitude: 0.034, vitesse: 1.15 },
  { direction: [0.75, -0.9], nombreDOnde: 2.10, amplitude: 0.012, vitesse: 1.90 },
] as const;

/**
 * La hauteur maximale d'une crête au-dessus du niveau moyen.
 *
 * Ce que la mer peut atteindre au pire. Tout ce qui doit rester visible sur
 * l'eau — écume, panneaux de port, voies maritimes — se pose au-dessus.
 */
export const CRETE = HOULES.reduce((somme, h) => somme + h.amplitude, 0);

/** Le shader de houle, engendré depuis la description ci-dessus. */
function glslHoule(): string {
  const directions = HOULES.map(({ direction: [x, z] }, i) =>
    `vec2 d${i} = normalize(vec2(${x.toFixed(3)}, ${z.toFixed(3)}));`).join('\n    ');
  const constantes = HOULES.map(({ nombreDOnde, amplitude, vitesse }, i) =>
    `float k${i} = ${nombreDOnde.toFixed(3)}, a${i} = ${amplitude.toFixed(4)}, v${i} = ${vitesse.toFixed(3)};`).join('\n    ');
  const phases = HOULES.map((_, i) => `float f${i} = dot(d${i}, p) * k${i} + t * v${i};`).join('\n    ');
  const hauteur = HOULES.map((_, i) => `a${i} * sin(f${i})`).join(' + ');
  const penteX = HOULES.map((_, i) => `a${i} * k${i} * d${i}.x * cos(f${i})`).join(' + ');
  const penteZ = HOULES.map((_, i) => `a${i} * k${i} * d${i}.y * cos(f${i})`).join(' + ');

  return `
  // Des trains de vagues croisés. Un seul aurait donné un ondoiement régulier
  // de rideau de théâtre ; c'est leur interférence qui fait une mer.
  vec3 gcHoule(vec2 p, float t) {
    ${directions}
    ${constantes}
    ${phases}

    float h = ${hauteur};

    // La pente, calculée analytiquement plutôt qu'en comparant des points
    // voisins : la normale est alors exacte à toute résolution de maillage,
    // et la mer garde ses reflets même sur la grille allégée du téléphone.
    float dx = ${penteX};
    float dz = ${penteZ};
    return vec3(h, dx, dz);
  }
`;
}

const HOULE = glslHoule();

/**
 * Jusqu'où les côtes se font sentir, en unités de scène.
 *
 * Deux hexagones environ : au-delà l'eau est profonde, et sa couleur ne
 * dépend plus de ce qui l'entoure.
 */
const PORTEE_COTES = 3.4;
/** Côté de la carte des côtes. Un texel y vaut moins qu'un dixième d'hexagone. */
const DEFINITION_COTES = 224;

/**
 * La distance de chaque point de la mer à la terre la plus proche.
 *
 * C'est elle qui donne leurs hauts-fonds turquoise et leur écume aux rivages.
 * Peinte une fois dans une petite image, elle coûte ensuite une lecture de
 * texture par pixel — là où les halos qu'elle remplace repassaient deux et
 * trois fois sur les mêmes, chaque terre apportant le sien.
 *
 * L'hexagone est pointe en haut ; sa distance est celle au plus éloigné de
 * ses trois couples de côtés. Elle est un peu courte en face des pointes, ce
 * qui arrondit les baies : personne n'ira la mesurer.
 */
function cartographier(terres: readonly Point3[]): { texture: DataTexture; cadre: Vector4 } {
  const marge = PORTEE_COTES + 1.5;
  const xs = terres.map((t) => t.x);
  const zs = terres.map((t) => t.z);
  const x0 = Math.min(...xs) - marge;
  const z0 = Math.min(...zs) - marge;
  const largeur = Math.max(...xs) + marge - x0;
  const hauteur = Math.max(...zs) + marge - z0;

  const n = DEFINITION_COTES;
  const donnees = new Uint8Array(n * n);
  const apotheme = Math.sqrt(3) / 2;
  for (let j = 0; j < n; j++) {
    const z = z0 + ((j + 0.5) / n) * hauteur;
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) / n) * largeur;
      let proche = PORTEE_COTES;
      for (const terre of terres) {
        const dx = Math.abs(x - terre.x);
        const dz = Math.abs(z - terre.z);
        const d = Math.max(dx, dx * 0.5 + dz * apotheme) - apotheme;
        if (d < proche) proche = d;
      }
      donnees[j * n + i] = Math.round((Math.max(0, proche) / PORTEE_COTES) * 255);
    }
  }

  const texture = new DataTexture(donnees, n, n, RedFormat);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  // Une ligne fait `n` octets, et non un multiple de quatre en général.
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return { texture, cadre: new Vector4(x0, z0, 1 / largeur, 1 / hauteur) };
}

/**
 * Le clapot : les petites vagues que la houle ne porte pas.
 *
 * Une image de pentes qui se répète sans couture, parce que toutes ses ondes
 * y font un nombre entier de tours. Lue deux fois à des échelles et des
 * vitesses différentes, elle donne une surface qui ne se répète jamais à
 * l'œil et où le soleil trouve toujours une facette à accrocher.
 */
function peindreClapot(): DataTexture {
  const n = 128;
  const ondes = Array.from({ length: 14 }, (_, i) => {
    const angle = i * 2.399963; // L'angle d'or : aucune direction ne domine.
    const tours = 2 + (i % 7) * 1.4;
    return {
      kx: Math.round(Math.cos(angle) * tours), kz: Math.round(Math.sin(angle) * tours),
      phase: i * 1.7, poids: 1 / (1 + tours * 0.35),
    };
  });
  const donnees = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      let px = 0, pz = 0, h = 0;
      for (const { kx, kz, phase, poids } of ondes) {
        const f = ((kx * i + kz * j) / n) * Math.PI * 2 + phase;
        const c = Math.cos(f) * poids;
        px += c * kx * 0.11;
        pz += c * kz * 0.11;
        h += Math.sin(f) * poids;
      }
      const o = (j * n + i) * 4;
      donnees[o] = 128 + Math.max(-127, Math.min(127, px * 90));
      donnees[o + 1] = 128 + Math.max(-127, Math.min(127, pz * 90));
      donnees[o + 2] = 128 + Math.max(-127, Math.min(127, h * 40));
      donnees[o + 3] = 255;
    }
  }
  const texture = new DataTexture(donnees, n, n, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  // Les niveaux réduits aplatissent le clapot au loin : sans eux, l'horizon
  // grésille à chaque mouvement de caméra.
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Ce que les rivages font à la couleur de l'eau. */
const TEINTE_COTES = /* glsl */`
  float gcLarge = texture2D(uCotes, (vGcPlace - uCadreCotes.xy) * uCadreCotes.zw).r;
  float gcPres = 1.0 - gcLarge;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.27, 0.31), gcPres * gcPres * 0.9);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.56, 0.50), smoothstep(0.80, 1.0, gcPres) * 0.75);
  // L'écume : une frange au pied des falaises, et des rouleaux qui viennent
  // y mourir en s'espaçant vers le large.
  float gcPlis = sin(vGcPlace.x * 2.3 + uTemps * 0.3) * 0.7 + sin(vGcPlace.y * 3.1 - uTemps * 0.24) * 0.7;
  float gcRouleau = sin(gcLarge * 46.0 + uTemps * 1.5 + gcPlis);
  float gcEcume = smoothstep(0.55, 1.0, gcRouleau) * smoothstep(0.66, 0.95, gcPres) * 0.42;
  gcEcume += smoothstep(0.945 - 0.012 * gcPlis, 0.985, gcPres) * 0.8;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 0.92), clamp(gcEcume, 0.0, 0.9));
`;

/** Le clapot penche la surface ; ses crêtes qui se croisent scintillent. */
const RELIEF_CLAPOT = /* glsl */`
  vec3 gcA = texture2D(uClapot, vGcPlace * 0.085 + vec2(0.012, 0.007) * uTemps).rgb - 0.5;
  vec3 gcB = texture2D(uClapot, vGcPlace * 0.21 + vec2(-0.017, 0.013) * uTemps).rgb - 0.5;
  vec2 gcPente = gcA.xy * 0.085 + gcB.xy * 0.075;
  normal = normalize(normal - (viewMatrix * vec4(gcPente.x, 0.0, gcPente.y, 0.0)).xyz);
  float gcGrain = texture2D(uClapot, vGcPlace * 0.63 + vec2(0.021, -0.016) * uTemps).b
    * texture2D(uClapot, vGcPlace * 0.47 - vec2(0.014, 0.023) * uTemps).b;
  float gcEclat = smoothstep(0.62, 0.80, gcGrain);
`;

export interface Mer {
  readonly mesh: Mesh;
  /** Avance la houle. Appelé à chaque image, avec le temps écoulé en secondes. */
  animer(temps: number): void;
  /** Dit à l'eau où sont les terres, pour ses hauts-fonds et son écume. */
  border(terres: readonly Point3[]): void;
  detruire(): void;
}

/**
 * Fabrique la nappe d'eau.
 *
 * `etendue` est le côté du plan : il doit dépasser largement les îles du
 * large, sinon on aperçoit son bord en reculant — et un océan qui s'arrête
 * à l'équerre ruine d'un coup l'illusion que la carte continue.
 */
export function creerMer(etendue: number, subdivisions: number, clapot = true): Mer {
  // Le plan est tourné à la fabrication, pas à l'affichage : son repère local
  // coïncide alors avec celui du monde, et la houle peut s'écrire en `y`
  // plutôt qu'en `z`, ce qui évite d'avoir à retourner aussi les normales.
  const geometrie = new PlaneGeometry(etendue, etendue, subdivisions, subdivisions);
  geometrie.rotateX(-Math.PI / 2);

  /*
   * L'eau réfléchit plus qu'elle n'est éclairée.
   *
   * D'où le métal — mais un matériau métallique ne tire sa couleur que de ce
   * qu'il reflète : sans environnement, la mer rendait parfaitement noire.
   * Le ciel de la scène lui en donne un ; la valeur reste modérée pour que
   * l'eau garde tout de même sa teinte propre là où le ciel est sombre.
   */
  const materiau = new MeshStandardMaterial({
    color: 0x14578a,
    roughness: clapot ? 0.26 : 0.16,
    metalness: 0.34,
  });

  const uTemps = { value: 0 };
  // Avant qu'on lui dise où sont les terres, la mer est partout profonde.
  const large = new DataTexture(new Uint8Array([255]), 1, 1, RedFormat);
  large.needsUpdate = true;
  const uCotes = { value: large };
  const uCadreCotes = { value: new Vector4(0, 0, 1, 1) };
  // Le clapot se lit deux fois par pixel, et la mer est le plus grand objet
  // de l'image : c'est le premier luxe auquel un téléphone renonce.
  const uClapot = { value: clapot ? peindreClapot() : null };

  materiau.onBeforeCompile = (shader: ParametresShader): void => {
    Object.assign(shader.uniforms, { uTemps, uCotes, uCadreCotes, uClapot });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n uniform float uTemps;\n varying vec2 vGcPlace;\n ${HOULE}`)
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
         vec3 gcOnde = gcHoule(position.xz, uTemps);
         objectNormal = normalize(vec3(-gcOnde.y, 1.0, -gcOnde.z));`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n transformed.y += gcOnde.x;\n vGcPlace = position.xz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTemps;
         uniform sampler2D uCotes;
         uniform vec4 uCadreCotes;
         ${clapot ? 'uniform sampler2D uClapot;' : ''}
         varying vec2 vGcPlace;`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n ${TEINTE_COTES}`)
      /*
       * Le reflet du soleil : un scintillement, jamais une nappe.
       *
       * La carte s'oriente selon l'écran, et le soleil reste où il est : d'un
       * azimut à l'autre, son reflet vient se poser en plein cadre. À pleine
       * force il y ouvrait un trou blanc plus voyant que l'archipel.
       *
       * On ne garde donc de lui que l'endroit où il tombe. L'eau n'y prend
       * qu'une tiédeur, plafonnée, et ce sont les crêtes du clapot qui y
       * brillent une à une. Un téléphone, sans clapot, n'a que la tiédeur.
       */
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         float gcSoleil = min(1.0, dot(reflectedLight.directSpecular, vec3(0.3333)));
         reflectedLight.directSpecular = vec3(0.016, 0.014, 0.010) * gcSoleil;
         ${clapot ? 'reflectedLight.directSpecular += vec3(1.0, 0.74, 0.40) * smoothstep(0.50, 0.66, gcGrain) * gcSoleil * 0.5;' : ''}`,
      );
    if (!clapot) return;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${RELIEF_CLAPOT}`)
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.0, 0.86, 0.60) * gcEclat * 0.16;',
      );
  };

  const mesh = new Mesh(geometrie, materiau);
  // La mer reçoit les ombres des îles mais n'en projette aucune : une nappe
  // horizontale ne peut rien ombrer sous elle, et l'exclure de la passe
  // d'ombres économise le plus grand maillage de la scène.
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.renderOrder = -1;

  return {
    mesh,
    animer: (temps: number): void => { uTemps.value = temps; },
    border: (terres: readonly Point3[]): void => {
      if (terres.length === 0) return;
      const { texture, cadre } = cartographier(terres);
      uCotes.value.dispose();
      uCotes.value = texture;
      uCadreCotes.value.copy(cadre);
    },
    detruire: (): void => {
      geometrie.dispose();
      materiau.dispose();
      uCotes.value.dispose();
      uClapot.value?.dispose();
    },
  };
}
