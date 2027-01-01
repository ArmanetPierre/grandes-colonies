/**
 * La coquille commune des fenêtres qui s'ouvrent par-dessus le plateau.
 *
 * Deux sortes, et la différence se lit à `onClose` : celles qu'on referme —
 * Échap, clic sur la mer, bouton — et celles que le jeu impose, qui n'ont pas
 * de sortie parce qu'il n'y en a pas. Une défausse refermée par mégarde
 * laisserait la table entière attendre un joueur qui croit avoir fini.
 */

import { type ReactNode, useEffect, useRef } from 'react';

export interface ModaleProps {
  readonly titre: ReactNode;
  /** Un compte, un rappel : ce qui se lit d'un coup d'œil à droite du titre. */
  readonly compte?: ReactNode;
  readonly aide?: ReactNode;
  readonly large?: boolean;
  readonly className?: string;
  /** Absent : la fenêtre ne se referme pas, il faut répondre. */
  readonly onClose?: (() => void) | undefined;
  readonly children: ReactNode;
  /** La rangée de boutons, qui reste visible quand le contenu défile. */
  readonly pied?: ReactNode;
}

const ATTEIGNABLES = 'button:not(:disabled), input:not(:disabled), a[href], [tabindex="0"]';

export function Modale({ titre, compte, aide, large = false, className = '', onClose, children, pied }: ModaleProps) {
  const cadre = useRef<HTMLDivElement>(null);
  const fermer = useRef(onClose);
  fermer.current = onClose;

  useEffect(() => {
    const avant = document.activeElement as HTMLElement | null;
    cadre.current?.focus({ preventScroll: true });

    const auClavier = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && fermer.current) {
        event.stopPropagation();
        fermer.current();
        return;
      }
      if (event.key !== 'Tab' || !cadre.current) return;

      // Le clavier tourne dans la fenêtre : derrière elle, rien n'est jouable.
      const cibles = [...cadre.current.querySelectorAll<HTMLElement>(ATTEIGNABLES)];
      const premier = cibles[0];
      const dernier = cibles[cibles.length - 1];
      if (!premier || !dernier) return;
      const ici = document.activeElement;
      const dehors = !cadre.current.contains(ici) || ici === cadre.current;
      if (event.shiftKey && (dehors || ici === premier)) { event.preventDefault(); dernier.focus(); }
      else if (!event.shiftKey && (dehors || ici === dernier)) { event.preventDefault(); premier.focus(); }
    };
    document.addEventListener('keydown', auClavier, true);
    return () => {
      document.removeEventListener('keydown', auClavier, true);
      avant?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div
      className="gc-modal-backdrop"
      onClick={(event) => { if (event.target === event.currentTarget) onClose?.(); }}
    >
      <div
        ref={cadre}
        className={`gc-modal${large ? ' gc-modal-wide' : ''} ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={typeof titre === 'string' ? titre : undefined}
        tabIndex={-1}
      >
        <header className="gc-modal-head">
          <h2 className="gc-modal-title">{titre}</h2>
          {compte !== undefined && <span className="gc-modal-count">{compte}</span>}
          {onClose && (
            <button className="gc-modal-close" onClick={onClose} aria-label="Fermer">
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </header>
        {aide !== undefined && <p className="gc-modal-hint">{aide}</p>}
        <div className="gc-modal-body">{children}</div>
        {pied !== undefined && <footer className="gc-modal-actions">{pied}</footer>}
      </div>
    </div>
  );
}
