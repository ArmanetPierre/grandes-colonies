/**
 * Une ressource qu'on voit, et le plus souvent qu'on touche.
 *
 * Le même petit carton clair partout — commerce, marché, défausse, cartes à
 * choisir — pour qu'on n'apprenne qu'une fois à le lire : le dessin dit
 * quoi, le nombre dit combien.
 */

import type { ReactNode } from 'react';

import { RESOURCE_LABELS, ResourceIcon } from './ResourceIcon.jsx';

export interface JetonProps {
  readonly resource: string;
  readonly nombre?: number | undefined;
  readonly choisi?: boolean;
  readonly inerte?: boolean;
  readonly titre?: string;
  /** Sous le dessin : un cours, un nom. */
  readonly children?: ReactNode;
  readonly className?: string;
  readonly onClick: () => void;
}

/** Un jeton qu'on choisit, dans une rangée. */
export function Jeton({
  resource, nombre, choisi = false, inerte = false, titre, children, className = '', onClick,
}: JetonProps) {
  const nom = RESOURCE_LABELS[resource] ?? resource;
  return (
    <button
      type="button"
      className={`gc-jeton${choisi ? ' is-choisi' : ''}${nombre === 0 ? ' is-vide' : ''} ${className}`}
      aria-pressed={choisi}
      aria-label={nombre === undefined ? nom : `${nom}, ${nombre} en main`}
      title={titre ?? nom}
      disabled={inerte}
      onClick={onClick}
    >
      <ResourceIcon resource={resource} size={24} />
      {nombre !== undefined && <span className="gc-jeton-nombre">{nombre}</span>}
      {children}
    </button>
  );
}

/** Une quantité de ressources à lire, sans rien à toucher : « 2 bois, 1 or ». */
export function Lot({ counts, vide = 'rien' }: { counts: object; vide?: string }) {
  const entries = Object.entries(counts as Record<string, number>).filter(([, n]) => n > 0);
  if (entries.length === 0) return <span className="gc-lot-vide">{vide}</span>;

  return (
    <span className="gc-lot">
      {entries.map(([resource, n]) => (
        <span key={resource} className="gc-lot-item" title={`${n} ${RESOURCE_LABELS[resource] ?? resource}`}>
          {n}<ResourceIcon resource={resource} size={17} />
        </span>
      ))}
    </span>
  );
}

/** La flèche d'un échange. Dessinée : le caractère change d'une fonte à l'autre. */
export function Fleche() {
  return (
    <svg className="gc-fleche" viewBox="0 0 18 10" width="16" height="9" role="img" aria-label="contre">
      <path d="M1 5h14M11 1l4.5 4L11 9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
