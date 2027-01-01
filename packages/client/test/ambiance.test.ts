import { BoxGeometry, MeshBasicMaterial, Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import { routeAuLarge } from '../src/ui/board3d/ambiance.js';
import { DUREE_LUEUR, DUREE_ONDE, lueur, onde } from '../src/ui/board3d/chute.js';
import { centreHex } from '../src/ui/board3d/geometrie.js';
import { Voleurs } from '../src/ui/board3d/voleurs.js';

describe('la route des voiliers', () => {
  it('ne passe jamais sur une terre', () => {
    // Une île centrale et deux satellites : la forme d'un vrai archipel, avec
    // des creux où une route trop serrée couperait.
    const terres = [
      '0,0', '1,0', '0,1', '-1,1', '-1,0', '0,-1', '1,-1', '2,-1', '-2,1',
      '0,-7', '1,-7', '-1,7', '-1,8', '0,7',
    ].map(centreHex);
    const route = routeAuLarge(terres);
    route.forEach((a, k) => {
      const b = route[(k + 1) % route.length]!;
      for (const u of [0, 0.25, 0.5, 0.75]) {
        const x = a.x + (b.x - a.x) * u;
        const z = a.z + (b.z - a.z) * u;
        for (const t of terres) expect(Math.hypot(t.x - x, t.z - z)).toBeGreaterThan(1.4);
      }
    });
  });

  it('n’existe pas sans terre', () => {
    expect(routeAuLarge([])).toEqual([]);
  });
});

describe('les voleurs', () => {
  const nouveaux = () => {
    const scene = new Object3D();
    const geo = new BoxGeometry(1, 1, 1);
    const mat = new MeshBasicMaterial();
    return { scene, voleurs: new Voleurs(scene, geo, mat, geo, mat) };
  };
  const A = new Vector3(0, 0.2, 0);
  const B = new Vector3(6, 0.4, 0);

  it('bondit de l’ancien hexagone au nouveau, sans qu’il y en ait deux', () => {
    const { scene, voleurs } = nouveaux();
    voleurs.placer(new Map([['a', A]]), 0, true);
    expect(scene.children).toHaveLength(1);
    expect(scene.children[0]!.position.x).toBeCloseTo(0, 6);

    voleurs.placer(new Map([['b', B]]), 10, false);
    expect(scene.children).toHaveLength(1);
    expect(voleurs.animer(10.3)).toBe(true);
    const { x, y } = scene.children[0]!.position;
    expect(x).toBeGreaterThan(0.5);
    expect(x).toBeLessThan(5.5);
    expect(y).toBeGreaterThan(1);

    expect(voleurs.animer(13)).toBe(false);
    expect(scene.children[0]!.position.x).toBeCloseTo(6, 6);
    expect(scene.children[0]!.position.y).toBeCloseTo(0.4, 6);
  });

  it('laisse en place celui qui n’a pas bougé', () => {
    const { scene, voleurs } = nouveaux();
    const C = new Vector3(-4, 0.2, 2);
    voleurs.placer(new Map([['a', A], ['c', C]]), 0, true);
    voleurs.placer(new Map([['b', B], ['c', C]]), 10, false);
    voleurs.animer(10.3);
    expect(scene.children).toHaveLength(2);
    expect(scene.children[1]!.position.x).toBeCloseTo(-4, 6);
  });

  it('arrive sans bondir quand le mouvement est refusé', () => {
    const { scene, voleurs } = nouveaux();
    voleurs.placer(new Map([['a', A]]), 0, true);
    voleurs.placer(new Map([['b', B]]), 10, true);
    expect(voleurs.animer(10)).toBe(false);
    expect(scene.children[0]!.position.x).toBeCloseTo(6, 6);
  });
});

describe('les lumières d’un instant', () => {
  it('s’éteignent, et n’éclairent rien avant leur tour', () => {
    for (const [courbe, duree] of [[onde, DUREE_ONDE], [lueur, DUREE_LUEUR]] as const) {
      expect(courbe(-1).eclat).toBe(0);
      expect(courbe(duree).eclat).toBe(0);
      expect(courbe(duree * 0.4).eclat).toBeGreaterThan(0.2);
    }
  });
});
