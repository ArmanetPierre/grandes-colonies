/**
 * Les voleurs, et leurs bonds.
 *
 * Le voleur est le seul pion de la partie qui se déplace. Le faire tomber du
 * ciel à chaque fois — comme une pièce qu'on construit — disait où il
 * arrivait, jamais d'où il venait ; or c'est la moitié de la nouvelle, et la
 * meilleure pour qui vient d'en être débarrassé. Il saute donc d'un hexagone
 * à l'autre, et la table suit sa course.
 *
 * Il y en a parfois deux, sur les grandes cartes. On apparie alors ce qui
 * disparaît et ce qui apparaît : un voleur immobile n'a pas à bouger parce
 * que l'autre a sauté.
 */

import { type BufferGeometry, Group, type Material, Mesh, type Object3D, Vector3 } from 'three';

/** D'où tombe un voleur qui n'était nulle part : il revient du large. */
const CHUTE = 2.6;
/** L'écrasement à l'arrivée, puis le retour. */
const REBOND = 0.22;

interface Pion {
  readonly corps: Group;
  hex: string;
  de: Vector3;
  vers: Vector3;
  depart: number;
  duree: number;
}

export class Voleurs {
  private readonly pions: Pion[] = [];

  constructor(
    private readonly parent: Object3D,
    private readonly geometrie: BufferGeometry,
    private readonly materiau: Material,
    private readonly geoCerne: BufferGeometry,
    private readonly matCerne: Material,
  ) {}

  /**
   * Déclare où sont les voleurs. Ceux qui ont changé de place s'y rendent.
   *
   * `immediat` les y pose sans mouvement : au premier remplissage, quand ils
   * étaient déjà là, et quand le joueur a demandé qu'on ne bouge pas.
   */
  placer(places: ReadonlyMap<string, Vector3>, temps: number, immediat: boolean): void {
    const nouvelles = [...places.keys()].filter((hex) => !this.pions.some((p) => p.hex === hex));
    const libres = this.pions.filter((p) => !places.has(p.hex));

    for (const hex of nouvelles) {
      const vers = places.get(hex) as Vector3;
      const pion = libres.shift() ?? this.fabriquer(vers);
      // Un voleur interrompu en plein bond repart de là où on le voit.
      pion.de = pion.hex === '' ? vers.clone().setY(vers.y + CHUTE) : pion.corps.position.clone();
      pion.hex = hex;
      pion.vers = vers.clone();
      pion.depart = immediat ? -Infinity : temps;
      pion.duree = Math.min(1.05, 0.5 + pion.de.distanceTo(vers) * 0.045);
    }

    // Un voleur renvoyé au large quitte la carte.
    for (const pion of libres) {
      this.parent.remove(pion.corps);
      this.pions.splice(this.pions.indexOf(pion), 1);
    }
    this.animer(temps);
  }

  private fabriquer(place: Vector3): Pion {
    const corps = new Group();
    const figure = new Mesh(this.geometrie, this.materiau);
    figure.castShadow = true;
    corps.add(figure, new Mesh(this.geoCerne, this.matCerne));
    this.parent.add(corps);
    const pion = { corps, hex: '', de: place.clone(), vers: place.clone(), depart: 0, duree: 1 };
    this.pions.push(pion);
    return pion;
  }

  /** Avance les bonds. Renvoie `true` tant qu'un voleur est en mouvement. */
  animer(temps: number): boolean {
    let enCours = false;
    for (const { corps, de, vers, depart, duree } of this.pions) {
      const age = temps - depart;
      if (age >= duree + REBOND) {
        corps.position.copy(vers);
        corps.scale.setScalar(1);
        continue;
      }
      enCours = true;
      const u = Math.min(1, age / duree);
      corps.position.lerpVectors(de, vers, u);
      // Une parabole : il part vite, plane, et retombe de tout son poids.
      const portee = Math.hypot(vers.x - de.x, vers.z - de.z);
      corps.position.y += 4 * u * (1 - u) * (portee < 0.01 ? 0 : 0.9 + portee * 0.16);
      const choc = age > duree ? Math.sin(((age - duree) / REBOND) * Math.PI) : 0;
      corps.scale.set(1 + 0.22 * choc, 1 - 0.3 * choc, 1 + 0.22 * choc);
    }
    return enCours;
  }
}
