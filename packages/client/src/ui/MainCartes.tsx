/**
 * La main : de vraies cartes, une pile par ressource.
 *
 * L'illustration est celle de la tuile qui produit la ressource. Le lien
 * « cette forêt me donne ce bois » se fait donc à l'œil, sans passer par un
 * pictogramme à apprendre.
 *
 * Les six piles ont une place fixe, même vides. Une ressource qui apparaît ou
 * disparaît ferait glisser ses voisines, et l'on viserait de mémoire une
 * carte qui n'est plus là — sans compter les cartes en vol, qui atterrissent
 * sur une position relevée au départ.
 */

import type { CSSProperties } from 'react';

import type { ResourceCounts } from '@grandes-colonies/engine';

import { RESOURCE_LABELS, ResourceIcon } from './ResourceIcon.jsx';
import { classeDe, useVariation } from './variation.js';

/** L'illustration de chaque ressource : la tuile qui la produit. */
export const IMAGE_RESSOURCE: Readonly<Record<string, string>> = {
  wood: '/assets/tiles/tile_forest.jpg',
  brick: '/assets/tiles/tile_hills.jpg',
  wool: '/assets/tiles/tile_pasture.jpg',
  grain: '/assets/tiles/tile_field.jpg',
  ore: '/assets/tiles/tile_mountain.jpg',
  gold: '/assets/tiles/tile_gold.jpg',
  fish: '/assets/tiles/tile_fish.jpg',
};

const PILES = ['wood', 'brick', 'wool', 'grain', 'ore', 'gold'] as const;

/** Au-delà de quatre cartes sous la première, la pile n'apprend plus rien. */
const EPAISSEUR_MAX = 4;

export interface MainCartesProps {
  readonly main: ResourceCounts;
  /** Ce qui vient d'arriver, le temps de le montrer. */
  readonly recolte: Readonly<Record<string, number>>;
  readonly total: number;
  readonly limite: number;
  readonly compact?: boolean;
}

export function MainCartes({ main, recolte, total, limite, compact = false }: MainCartesProps) {
  const counts = main as Record<string, number>;
  // Le poisson n'a de terrain sur aucun plateau actuel : sa pile n'apparaît
  // que si l'on en tient.
  const piles: string[] = (counts['fish'] ?? 0) > 0 ? [...PILES, 'fish'] : [...PILES];
  const deborde = total > limite;

  return (
    <div className="gc-hand">
      <div
        className={`gc-limite${deborde ? ' is-over' : total === limite ? ' is-juste' : ''}`}
        title={`Au-delà de ${limite} cartes, un 7 te fait défausser la moitié de ta main.`}
      >
        <strong>{total}<i>/{limite}</i></strong>
        {!compact && <span>{deborde ? 'un 7 te ferait défausser' : 'cartes en main'}</span>}
      </div>

      <div className="gc-eventail">
        {piles.map((resource, i) => (
          <Pile
            key={resource}
            resource={resource}
            count={counts[resource] ?? 0}
            gain={recolte[resource] ?? 0}
            // De part et d'autre du milieu : c'est ce qui fait un éventail.
            angle={(i - (piles.length - 1) / 2) * 1.8}
          />
        ))}
      </div>
    </div>
  );
}

function Pile({ resource, count, gain, angle }: {
  resource: string; count: number; gain: number; angle: number;
}) {
  const variation = useVariation(count);
  const label = RESOURCE_LABELS[resource] ?? resource;

  const dessous = Math.min(EPAISSEUR_MAX, Math.max(0, count - 1));
  const tranche = Array.from({ length: dessous }, (_, i) =>
    `${(i + 1) * 1.5}px ${(i + 1) * -2}px 0 -0.5px ${i % 2 === 0 ? '#BFA678' : '#EAD9B4'}`);

  return (
    <div
      className={`gc-pile${count === 0 ? ' is-vide' : ''}${gain > 0 ? ' is-gagne' : ''}`}
      // Visée par les cartes en vol : c'est par cet attribut que l'animation
      // retrouve la pile où atterrir.
      data-ressource={resource}
      title={`${label} : ${count}`}
      aria-label={`${label} : ${count}`}
      role="img"
      style={{ ['--angle' as string]: `${angle}deg` } as CSSProperties}
    >
      <div
        className="gc-carte"
        style={{
          backgroundImage: `url(${IMAGE_RESSOURCE[resource]})`,
          ...(dessous > 0 ? { boxShadow: [...tranche, 'var(--gc-shadow)'].join(', ') } : {}),
        }}
      >
        <span className="gc-carte-pied">
          <strong key={variation.n} className={`gc-carte-compte${classeDe(variation)}`}>{count}</strong>
          <ResourceIcon resource={resource} size={20} />
        </span>
      </div>
      {gain > 0 && <em className="gc-res-gain">+{gain}</em>}
    </div>
  );
}
