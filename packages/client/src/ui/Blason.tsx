/**
 * Le bouclier d'un joueur : sa couleur, et l'emblème qui la double.
 *
 * C'est la signature de l'interface. Partout où une pastille hexagonale
 * désignait quelqu'un — colonne de la table, journal, marché, salon, fin de
 * partie — il y a maintenant un bouclier, le même à toutes les tailles.
 *
 * Sous vingt pixels l'emblème devient une tache : on garde le champ et le
 * cercle, et l'emblème grossit jusqu'au bord pour rester reconnaissable.
 */

import type { CSSProperties } from 'react';

import { couleurDuJoueur, emblemeDuJoueur } from '@grandes-colonies/protocol';

export interface BlasonProps {
  readonly joueur: string;
  readonly ordre: readonly string[];
  /** Diamètre en pixels. */
  readonly taille?: number;
  readonly className?: string;
}

export function Blason({ joueur, ordre, taille = 24, className = '' }: BlasonProps) {
  const couleur = couleurDuJoueur(joueur, ordre);
  const embleme = emblemeDuJoueur(joueur, ordre);
  const petit = taille < 20;
  const echelle = petit ? 0.92 : 0.74;
  const marge = (48 - 32 * 1.5 * echelle) / 2;

  return (
    <svg
      className={`gc-blason ${className}`}
      width={taille}
      height={taille}
      viewBox="0 0 48 48"
      aria-hidden="true"
      style={{ ['--champ' as string]: couleur } as CSSProperties}
    >
      <circle cx="24" cy="24" r="23.5" fill="#1A110D" />
      <circle cx="24" cy="24" r={petit ? 22 : 22.3} fill="var(--gc-engobe)" />
      <circle cx="24" cy="24" r={petit ? 19 : 19.6} fill="var(--champ)" />
      {/* La lumière vient du haut, comme sur le plateau. */}
      <path d="M4.4 24a19.6 19.6 0 0 1 39.2 0c-9-5.5-30.2-5.5-39.2 0z" fill="#fff" opacity=".13" />
      <g
        transform={`translate(${marge} ${marge}) scale(${1.5 * echelle})`}
        style={{ color: 'var(--gc-engobe)' }}
        dangerouslySetInnerHTML={{ __html: embleme.trace }}
      />
    </svg>
  );
}
