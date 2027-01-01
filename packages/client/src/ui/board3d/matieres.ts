/**
 * Les matières qui demandent plus que ce que Three.js propose.
 *
 * Comme pour la mer, on ne réécrit aucun shader : on part des matériaux du
 * moteur et l'on y greffe deux ou trois lignes. L'éclairage, les ombres et la
 * brume restent les siens.
 */

import { BackSide, type Material, MeshBasicMaterial, MeshStandardMaterial } from 'three';

type ParametresShader = Parameters<Material['onBeforeCompile']>[0];

/** Un réglage partagé par plusieurs matériaux, avancé une fois par image. */
export interface Reglage { value: number }

/**
 * La matière des pièces d'un joueur.
 *
 * Deux greffes. Les murs se mêlent d'un peu de crépi clair, que la géométrie
 * dose sommet par sommet. Et la pièce rayonne légèrement de sa propre
 * couleur : le rendu tonal assombrit et délave les teintes soutenues, et le
 * bleu nuit d'un joueur, à l'ombre d'une montagne, rejoignait le brun de son
 * voisin. Une pièce doit rester de sa couleur même là où il fait sombre.
 */
export function matierePiece(rugosite = 0.5): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({
    color: 0xffffff, roughness: rugosite, metalness: 0.04, flatShading: true,
  });
  mat.onBeforeCompile = (shader: ParametresShader): void => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n attribute float aCreme;\n varying float vCreme;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vCreme = aCreme;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n varying float vCreme;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.91, 0.80, 0.60), vCreme);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.10;',
      );
  };
  return mat;
}

/** Le cerne des pièces : leur envers, en vernis sombre. */
export function matiereCerne(couleur: number): MeshBasicMaterial {
  return new MeshBasicMaterial({ color: couleur, side: BackSide, toneMapped: false });
}

/**
 * Tourne vers le lecteur tout ce qui porte du texte.
 *
 * L'archipel s'oriente selon l'écran, et le joueur peut encore le faire
 * pivoter : un chiffre peint dans l'axe du nord se retrouvait couché, et le 6
 * d'un voisin se lisait 9. La rotation se fait dans le shader, autour du
 * centre de chaque instance — cinquante jetons suivent la caméra sans qu'une
 * seule matrice soit réécrite.
 */
export function faceAuLecteur<M extends Material>(mat: M, azimut: Reglage): M {
  mat.onBeforeCompile = (shader: ParametresShader): void => {
    shader.uniforms['uAzimut'] = azimut;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n uniform float uAzimut;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float gcC = cos(uAzimut), gcS = sin(uAzimut);
         transformed.xz = vec2(transformed.x * gcC + transformed.z * gcS,
                               transformed.z * gcC - transformed.x * gcS);`,
      );
  };
  return mat;
}

/**
 * Fait respirer les emplacements proposés, chacun à son tour.
 *
 * Quatre-vingts marques qui battent ensemble font clignoter la carte entière.
 * Le même battement, décalé selon la place de chacune, devient une vague qui
 * la traverse : l'œil suit un mouvement au lieu d'en subir quatre-vingts.
 */
export function respirer<M extends Material>(mat: M, temps: Reglage): M {
  mat.onBeforeCompile = (shader: ParametresShader): void => {
    shader.uniforms['uTemps'] = temps;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n uniform float uTemps;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         #ifdef USE_INSTANCING
           vec3 gcPlace = instanceMatrix[3].xyz;
           transformed *= 1.0 + 0.11 * sin(uTemps * 2.6 - gcPlace.x * 0.55 - gcPlace.z * 0.4);
         #endif`,
      );
  };
  return mat;
}
