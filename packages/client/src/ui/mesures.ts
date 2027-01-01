/**
 * Les mesures des pièces qui recouvrent le plateau.
 *
 * Elles servent deux fois : la feuille de style y range les panneaux, et la
 * caméra doit savoir ce qu'ils cachent pour cadrer les terres dans ce qui
 * reste. Écrites des deux côtés, elles auraient fini par diverger — et le
 * défaut ne se voit pas, il donne seulement un plateau un peu de travers.
 * Elles naissent donc ici, et la feuille les reçoit en variables.
 */

import { type CSSProperties, useEffect, useState } from 'react';

import type { Marges } from './board3d/camera.js';

export interface Mesures {
  readonly style: CSSProperties;
  readonly marges: Marges;
}

/** L'écart au bord de l'écran, sur ordinateur. */
const BORD = 10;
const PLAQUE_H = 88;
const PUPITRE_H = 112;

export function mesurer(
  largeur: number, hauteur: number, compact: boolean, volet: boolean,
): Mesures {
  if (compact) {
    const debout = hauteur >= largeur;
    const ras = !debout && hauteur <= 360;
    const hud = ras ? 46 : 52;
    const dock = debout ? 124 : ras ? 58 : 64;
    const rail = debout ? 0 : ras ? 96 : 112;
    return {
      style: {
        '--gc-hud-h': `${hud}px`, '--gc-dock-h': `${dock}px`, '--gc-rail-w': `${rail}px`,
      } as CSSProperties,
      // Debout, la table passe à l'horizontale sous la barre d'état.
      marges: { haut: hud + (debout ? 46 : 0), droite: 0, bas: dock, gauche: rail },
    };
  }

  const etroit = largeur <= 1180;
  const table = etroit ? 186 : 204;
  const cote = etroit ? 268 : 284;
  return {
    style: {
      '--bord': `${BORD}px`, '--plaque-h': `${PLAQUE_H}px`, '--pupitre-h': `${PUPITRE_H}px`,
      '--table-l': `${table}px`, '--volet-l': `${volet ? cote : 0}px`,
    } as CSSProperties,
    marges: {
      haut: PLAQUE_H + BORD,
      droite: volet ? cote + BORD : 0,
      bas: PUPITRE_H + BORD,
      gauche: table + BORD,
    },
  };
}

export function useMesures(compact: boolean, volet: boolean): Mesures {
  const [fenetre, setFenetre] = useState(() => ({ l: window.innerWidth, h: window.innerHeight }));

  useEffect(() => {
    const suivre = (): void => setFenetre({ l: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', suivre);
    return () => window.removeEventListener('resize', suivre);
  }, []);

  return mesurer(fenetre.l, fenetre.h, compact, volet);
}
