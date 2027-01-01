/**
 * Défausse après un 7.
 *
 * C'est le pic de temps mort n° 1 du jeu : elle se déclenche pour tous les
 * joueurs concernés en même temps, une dizaine de fois par partie, et bloque
 * la progression jusqu'au dernier. Tout ici vise les dix secondes :
 *
 *   — une **proposition est déjà sélectionnée** à l'ouverture, de sorte que
 *     valider sans réfléchir soit un geste unique ;
 *   — la proposition entame la pile la plus fournie, ce qui préserve la
 *     diversité de la main — perdre sa seule brique coûte bien plus cher que
 *     perdre un bois sur cinq ;
 *   — les cartes se touchent une à une, comme on les sortirait de sa main ;
 *   — l'**avancement des autres** est affiché : attendre en sachant qui l'on
 *     attend est moins pénible qu'attendre dans le vide.
 */

import { useMemo, useState } from 'react';

import { suggestDiscard } from '@grandes-colonies/engine';
import type { PrivatePlayerView, PublicGameView } from '@grandes-colonies/protocol';

import { Modale } from './Modale.jsx';
import { nomCourt } from './noms.js';
import { RESOURCE_LABELS, ResourceIcon } from './ResourceIcon.jsx';

export interface DiscardProps {
  readonly pub: PublicGameView;
  readonly priv: PrivatePlayerView;
  readonly onDiscard: (resources: Record<string, number>) => void;
}

/** Le voleur, en figure noire : il traverse l'en-tête une fois, et c'est tout. */
function Voleur() {
  return (
    <svg className="gc-voleur" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
      <path
        d="M32 6c-9 0-15 7-15.5 17-.3 5 .5 8 2 11C10 38 5 47 4 60h56c-1-13-6-22-14.5-26 1.5-3 2.3-6 2-11C47 13 41 6 32 6z"
        fill="#150E0B"
      />
      <path d="M32 13c-5.5 0-9 4.5-9 11s4 12 9 12 9-5.5 9-12-3.5-11-9-11z" fill="var(--gc-argile-cuit)" />
      <path d="M23.5 22h17v6c-3 1.5-6 1-8.5-.8-2.5 1.8-5.5 2.3-8.5.8z" fill="#150E0B" />
      <path d="M26 24.8l4 1M38 24.8l-4 1" stroke="var(--gc-engobe)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M44 42c6-2 11 1 12 7s-4 9-9 8-8-6-7-10z" fill="var(--gc-argile)" stroke="#150E0B" strokeWidth="2" />
      <path d="M44 42l-2-4M44 42l3-4" stroke="var(--gc-argile)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function Discard({ pub, priv, onDiscard }: DiscardProps) {
  const required = priv.mustDiscard;
  const suggestion = useMemo(
    () => suggestDiscard(priv.hand, required) as Record<string, number>,
    [priv.hand, required],
  );
  const [picked, setPicked] = useState<Record<string, number>>(suggestion);

  const total = Object.values(picked).reduce((sum, n) => sum + n, 0);
  const ready = total === required;

  const main = Object.entries(priv.hand as Record<string, number>).filter(([, held]) => held > 0);

  const adjust = (resource: string, delta: number): void => {
    setPicked((current) => {
      const held = (priv.hand as Record<string, number>)[resource] ?? 0;
      const next = Math.min(held, Math.max(0, (current[resource] ?? 0) + delta));
      return { ...current, [resource]: next };
    });
  };

  const waiting = pub.players.filter((p) => p.mustDiscard > 0 && p.id !== priv.id);
  const done = pub.players.filter((p) => p.mustDiscard === 0 && p.handSize > 0 && p.id !== priv.id);

  const ecart = required - total;

  return (
    <Modale
      titre={<><Voleur />Le voleur passe</>}
      className="gc-modal-sept"
      aide={`Un 7 est tombé : rends ${required} carte${required > 1 ? 's' : ''}. Le choix est fait, touche une carte pour le changer.`}
      pied={(
        <>
          <button className="gc-action" disabled={!ready} onClick={() => onDiscard(picked)}>
            {ready
              ? `Rendre ${required > 1 ? `ces ${required} cartes` : 'cette carte'}`
              : ecart > 0
                ? `Choisis-en encore ${ecart}`
                : `${-ecart} de trop`}
          </button>
          {/* Savoir qui l'on attend rend l'attente supportable. */}
          {(waiting.length > 0 || done.length > 0) && (
            <p className="gc-waiting">
              {waiting.length > 0
                ? `On attend aussi ${waiting.map((p) => nomCourt(p.name).nom).join(', ')}.`
                : 'Les autres ont fini : la table t’attend.'}
            </p>
          )}
        </>
      )}
    >
      <div className="gc-rendre">
        {main.map(([resource, held]) => {
          const rendues = picked[resource] ?? 0;
          const nom = RESOURCE_LABELS[resource] ?? resource;
          return (
            <div key={resource} className="gc-rendre-pile" role="group" aria-label={`${nom} : ${rendues} sur ${held}`}>
              {Array.from({ length: held }, (_, i) => {
                // Les cartes rendues sont les dernières de la pile : elles
                // restent groupées, et l'on voit d'un coup ce qui reste.
                const rendue = i >= held - rendues;
                return (
                  <button
                    key={i}
                    type="button"
                    className={`gc-rendre-carte${rendue ? ' is-rendue' : ''}`}
                    aria-pressed={rendue}
                    aria-label={`${nom}, ${rendue ? 'à rendre' : 'gardée'}`}
                    onClick={() => adjust(resource, rendue ? -1 : 1)}
                  >
                    <ResourceIcon resource={resource} size={28} />
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </Modale>
  );
}
