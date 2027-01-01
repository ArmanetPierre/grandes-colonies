import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import { Cadrage, type Marges, SANS_MARGES, zoneLibre } from '../src/ui/board3d/camera.js';
import type { Point3 } from '../src/ui/board3d/geometrie.js';

/*
 * Le plateau passe plein écran sous les panneaux. Ce qui peut mal tourner
 * est donc invisible dans le code : des terres rangées derrière la barre
 * d'action, ou un appui qui tombe à côté parce que l'image et le lancer de
 * rayon ne partagent pas le même décalage.
 */

/** Trois îles en chapelet, comme l'archipel d'une partie à huit. */
function archipel(): Point3[] {
  const points: Point3[] = [];
  for (const [cx, cz, r] of [[0, 0, 5], [1, -11, 2.5], [-2, 11, 2.5]] as const) {
    for (let a = 0; a < Math.PI * 2; a += 0.4) {
      points.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r });
    }
  }
  return points;
}

/** L'emprise du plateau en pixels d'écran, comme la verrait le navigateur. */
function emprisePixels(points: readonly Point3[], cam: PerspectiveCamera, l: number, h: number) {
  cam.updateMatrixWorld();
  const v = new Vector3();
  let gauche = Infinity, droite = -Infinity, haut = Infinity, bas = -Infinity;
  for (const p of points) {
    v.set(p.x, 0, p.z).project(cam);
    const x = (v.x * 0.5 + 0.5) * l;
    const y = (-v.y * 0.5 + 0.5) * h;
    gauche = Math.min(gauche, x); droite = Math.max(droite, x);
    haut = Math.min(haut, y); bas = Math.max(bas, y);
  }
  return { gauche, droite, haut, bas };
}

function cadrer(l: number, h: number, marges: Marges) {
  const points = archipel();
  const cam = new PerspectiveCamera(42, l / h, 0.5, 600);
  const cadrage = new Cadrage();
  cadrage.reserver(marges, l, h);
  cadrage.cadrer(points, { x: 0, z: 0 }, 14, cam);
  return { points, cam, cadrage };
}

const CAS: readonly (readonly [string, number, number, Marges])[] = [
  ['bureau, panneaux des deux côtés', 1440, 900, { haut: 64, droite: 320, bas: 110, gauche: 240 }],
  ['tablette', 1024, 768, { haut: 56, droite: 280, bas: 96, gauche: 0 }],
  ['téléphone debout', 390, 844, { haut: 92, droite: 0, bas: 168, gauche: 0 }],
  ['téléphone couché', 844, 390, { haut: 0, droite: 220, bas: 64, gauche: 60 }],
];

describe('marges du plateau', () => {
  it.each(CAS)('%s : les terres tiennent dans la zone libre', (_, l, h, marges) => {
    const { points, cam } = cadrer(l, h, marges);
    const e = emprisePixels(points, cam, l, h);
    expect(e.gauche).toBeGreaterThanOrEqual(marges.gauche - 0.5);
    expect(e.droite).toBeLessThanOrEqual(l - marges.droite + 0.5);
    expect(e.haut).toBeGreaterThanOrEqual(marges.haut - 0.5);
    expect(e.bas).toBeLessThanOrEqual(h - marges.bas + 0.5);
  });

  it.each(CAS)('%s : elles y sont centrées, et serrées', (_, l, h, marges) => {
    const { points, cam } = cadrer(l, h, marges);
    const e = emprisePixels(points, cam, l, h);
    const libreL = l - marges.gauche - marges.droite;
    const libreH = h - marges.haut - marges.bas;
    expect((e.gauche + e.droite) / 2).toBeCloseTo(marges.gauche + libreL / 2, -0.5);
    expect((e.haut + e.bas) / 2).toBeCloseTo(marges.haut + libreH / 2, -0.5);
    expect(Math.max((e.droite - e.gauche) / libreL, (e.bas - e.haut) / libreH)).toBeGreaterThan(0.93);
  });

  it('un point projeté puis déprojeté retombe sur lui-même', () => {
    // C'est ce qui garantit qu'un appui touche ce que l'œil voit.
    const { cam } = cadrer(1440, 900, CAS[0]![3]);
    cam.updateMatrixWorld();
    const v = new Vector3(3, 0, -2).project(cam).unproject(cam);
    expect(v.x).toBeCloseTo(3, 4);
    expect(v.z).toBeCloseTo(-2, 4);
  });

  it('sans marges, la zone libre est l’écran entier', () => {
    expect(zoneLibre(SANS_MARGES, 800, 600))
      .toEqual({ centreX: 0, centreY: 0, demiLargeur: 1, demiHauteur: 1 });
  });

  it('des marges qui mangent tout l’écran en laissent tout de même une part', () => {
    const zone = zoneLibre({ haut: 0, droite: 500, bas: 0, gauche: 500 }, 600, 400);
    expect(zone.demiLargeur).toBeGreaterThan(0.3);
    expect(zone.centreX).toBeCloseTo(0, 6);
  });

  it('un changement de marges glisse jusqu’au même cadrage, sans compter pour un geste', () => {
    const { points, cam, cadrage } = cadrer(1440, 900, SANS_MARGES);
    const avant = cadrage.pointDeVue;
    cadrage.reserver(CAS[0]![3], 1440, 900);
    cadrage.cadrer(points, { x: 0, z: 0 }, 14, cam);
    const arrivee = cadrage.pointDeVue;

    cadrage.glisserDepuis(avant);
    expect(cadrage.pointDeVue.distance).toBeCloseTo(avant.distance, 6);
    expect(cadrage.animer(10)).toBe(true);
    expect(cadrage.deplace).toBe(false);
    expect(cadrage.animer(12)).toBe(false);
    expect(cadrage.pointDeVue).toEqual(arrivee);
    expect(cadrage.deplace).toBe(false);
  });

  it('un panneau qui s’ouvre ne fait pas pivoter la carte', () => {
    const { points, cam, cadrage } = cadrer(1440, 900, SANS_MARGES);
    const azimut = cadrage.azimutDeLecture;
    cadrage.reserver({ ...SANS_MARGES, droite: 320 }, 1440, 900);
    cadrage.cadrer(points, { x: 0, z: 0 }, 14, cam);
    expect(cadrage.azimutDeLecture).toBe(azimut);
  });
});
