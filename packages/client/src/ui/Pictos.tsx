/**
 * Les pictogrammes de l'interface, à la manière des figures rouges : une
 * silhouette pleine, détaillée par des incisions de la couleur du fond.
 *
 * Tous sur une grille de 32, en `currentColor`. `--incise` est la teinte du
 * fond sur lequel ils se posent.
 */

import type { ReactElement } from 'react';

const INCISE = 'var(--incise, #2A1D17)';
const trait = { stroke: INCISE, strokeWidth: 1.5, fill: 'none', strokeLinecap: 'round' } as const;

const TRACES: Record<string, ReactElement> = {
  // Une chaussée dallée, de biais : droite, elle se lisait comme une échelle.
  road: (
    <>
      <path d="M3.5 22.5L21.5 4.5l7 5.5L10.5 28z" fill="currentColor" />
      <path d="M8 18l7 5.5M12.5 13.5l7 5.5M17 9l7 5.5" {...trait} />
    </>
  ),
  settlement: (
    <>
      <path d="M16 5L29 15.5h-3.5V27h-19V15.5H3z" fill="currentColor" />
      <path d="M13.5 27v-6.5a2.5 2.5 0 0 1 5 0V27z" fill={INCISE} />
    </>
  ),
  // La maison d'avant, adossée à une tour crénelée.
  city: (
    <>
      <path d="M14.5 27V6.5h3V9h2.7V6.5h3.1V9H26V6.5h3V27z" fill="currentColor" />
      <path d="M2.5 27V17.5L9 11.5l6.5 6V27z" fill="currentColor" stroke={INCISE} strokeWidth="1.3" />
      <path d="M7 27v-5h4v5z" fill={INCISE} />
      <path d="M21.8 13v4" {...trait} strokeWidth={2.2} />
    </>
  ),
  metropolis: (
    <>
      <path d="M16 2.5L30 10v2.5H2V10z" fill="currentColor" />
      <path d="M4.5 14h3.7v9.5H4.5zM11 14h3.7v9.5H11zM17.3 14H21v9.5h-3.7zM23.8 14h3.7v9.5h-3.7zM2 25h28v3.5H2z" fill="currentColor" />
      <circle cx="16" cy="7.8" r="1.5" fill={INCISE} />
    </>
  ),
  maritime: (
    <>
      <path d="M3 20.5h26c-1 4.5-4 7-8.5 7h-10c-4 0-6.7-2.5-7.5-7z" fill="currentColor" />
      <path d="M8 4.5c5.3 1.5 10.7 1.5 16 0 1.2 4.7 1.2 9.3 0 13.5-5.3-1.5-10.7-1.5-16 0 1.2-4.2 1.2-8.8 0-13.5z" fill="currentColor" />
      <path d="M12.7 6.8c.6 3 .6 6 0 9M19.3 6.8c-.6 3-.6 6 0 9" {...trait} />
    </>
  ),
  // Une colonne dédiée, couronnée : un monument n'abrite personne.
  monument: (
    <>
      <path d="M12 10.5h8V23h-8zM9.5 7.5h13v3h-13zM8.5 23h15v2.5h-15zM6 25.5h20v3H6z" fill="currentColor" />
      <circle cx="16" cy="4.7" r="2.7" fill="currentColor" />
      <path d="M14.7 12.5v9M17.3 12.5v9" {...trait} strokeWidth={1.2} />
    </>
  ),
  devCard: (
    <>
      <rect x="5" y="7" width="15" height="21" rx="2" transform="rotate(-10 12 17)" fill="currentColor" opacity=".55" />
      <rect x="11" y="4.5" width="16" height="22.5" rx="2" fill="currentColor" stroke={INCISE} strokeWidth="1.3" />
      <path d="M19 9.5l1.7 4 4.3.4-3.3 2.8 1 4.3-3.7-2.3-3.7 2.3 1-4.3-3.3-2.8 4.3-.4z" fill={INCISE} />
    </>
  ),
  // Une balance : le commerce.
  trade: (
    <>
      <path d="M16 4v22M9 27.5h14M5 9h22" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" fill="none" />
      <path d="M7 9.5L2.5 19h9zM25 9.5L20.5 19h9z" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M2 18.5h10c-.5 3-2.3 4.5-5 4.5s-4.5-1.5-5-4.5zM20 18.5h10c-.5 3-2.3 4.5-5 4.5s-4.5-1.5-5-4.5z" fill="currentColor" />
    </>
  ),
  // Un rouleau.
  journal: (
    <>
      <path d="M7 5h18v22H7z" fill="currentColor" />
      <rect x="4" y="3" width="24" height="4.5" rx="2.2" fill="currentColor" stroke={INCISE} strokeWidth="1.2" />
      <rect x="4" y="24.5" width="24" height="4.5" rx="2.2" fill="currentColor" stroke={INCISE} strokeWidth="1.2" />
      <path d="M11 12h10M11 16h10M11 20h6" {...trait} />
    </>
  ),
  cartes: (
    <>
      <rect x="4" y="6" width="14" height="20" rx="2" fill="currentColor" opacity=".6" />
      <rect x="12" y="6" width="15" height="21" rx="2" fill="currentColor" stroke={INCISE} strokeWidth="1.5" />
    </>
  ),
  laurier: (
    <path
      d="M15 28C7.5 26.5 3.5 21 4.5 13.5 5 9.5 7 6.5 10 4.5 7.5 9 6.8 13.5 8 17.5c1.2 4 3.7 6.8 7 8.3zM17 28c7.5-1.5 11.5-7 10.5-14.5C27 9.5 25 6.5 22 4.5c2.5 4.5 3.2 9 2 13-1.2 4-3.7 6.8-7 8.3z"
      fill="currentColor"
    />
  ),
  // Le casque corinthien : la plus grande puissance militaire.
  armee: (
    <>
      <path d="M5 15C5 8 9.5 4 16 4s11 4 11 11v12l-6.5 1.5L18 20.5v-4h-4v4l-2.5 8L5 27z" fill="currentColor" />
      <path d="M8.5 15.5h5M18.5 15.5h5" {...trait} strokeWidth={2.4} />
    </>
  ),
};

export interface PictoProps {
  readonly nom: string;
  readonly taille?: number;
  readonly className?: string;
}

export function Picto({ nom, taille = 32, className = '' }: PictoProps) {
  return (
    <svg className={`gc-picto ${className}`} width={taille} height={taille} viewBox="0 0 32 32" aria-hidden="true">
      {TRACES[nom]}
    </svg>
  );
}
