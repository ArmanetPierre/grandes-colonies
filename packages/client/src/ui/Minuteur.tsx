/**
 * Le minuteur : un anneau qui se vide autour des secondes.
 *
 * Le nombre dit combien ; l'anneau dit *combien il reste par rapport au
 * départ*, ce qu'on lit de l'autre bout de la table sans déchiffrer.
 *
 * Le serveur n'envoie que le temps restant. Le départ se déduit donc : c'est
 * la valeur du dernier saut vers le haut — une phase qui s'ouvre, ou une
 * rallonge accordée par l'hôte.
 */

import { useRef } from 'react';

const RAYON = 20;
const TOUR = 2 * Math.PI * RAYON;

/** Le seuil d'alerte (SPEC_ECRANS §2.4), en secondes. */
const ALERTE = 10;

/** Au-delà d'une minute, `1:23` ; en deçà, les secondes seules, en grand. */
export function lireDuree(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  if (total < 60) return String(total);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function Minuteur({ restant, pause, taille }: {
  restant: number | undefined;
  pause: boolean;
  taille: number;
}) {
  const depart = useRef(0);
  const dernier = useRef(0);

  if (restant !== undefined) {
    if (restant > dernier.current + 400) depart.current = restant;
    dernier.current = restant;
  }

  const part = restant === undefined || depart.current === 0
    ? 1
    : Math.min(1, Math.max(0, restant / depart.current));
  const secondes = restant === undefined ? undefined : Math.ceil(restant / 1000);
  const alerte = !pause && secondes !== undefined && secondes <= ALERTE;
  const texte = restant === undefined ? '–' : lireDuree(restant);

  return (
    <div
      className={`gc-minuteur${alerte ? ' is-alerte' : ''}${pause ? ' is-pause' : ''}`}
      style={{ width: taille, height: taille }}
      role="timer"
      aria-label={pause ? 'En pause' : `Temps restant : ${texte}`}
    >
      <svg viewBox="0 0 48 48" width={taille} height={taille} aria-hidden="true">
        <circle cx="24" cy="24" r={RAYON} className="gc-minuteur-fond" />
        <circle
          cx="24" cy="24" r={RAYON}
          className="gc-minuteur-reste"
          strokeDasharray={TOUR}
          strokeDashoffset={TOUR * (1 - part)}
          transform="rotate(-90 24 24)"
        />
      </svg>
      {/* La clé change à chaque seconde d'alerte : c'est elle qui fait battre
          le chiffre, au rythme du serveur et non d'une horloge à côté. */}
      <span key={alerte ? secondes : 'calme'} className="gc-minuteur-texte"
            style={{ fontSize: taille * (texte.length > 2 ? 0.31 : 0.43) }}>
        {pause ? 'II' : texte}
      </span>
    </div>
  );
}
