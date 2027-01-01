/**
 * Le marché : toutes les offres de la table, d'un seul coup d'œil.
 *
 * Le panneau de commerce ne montre que ce qui concerne le joueur — ses
 * propres offres et celles qui lui sont adressées. À douze, cela cache
 * l'essentiel : savoir que trois joueurs réclament du minerai vaut mieux que
 * de l'apprendre en proposant le sien au premier venu.
 *
 * Les offres sont publiques par nature — elles passent déjà dans la vue
 * publique — donc rien ne fuit ici qui ne soit déjà connu de tous.
 */

import type { PublicGameView, PublicOffer, PrivatePlayerView } from '@grandes-colonies/protocol';

import { Blason } from './Blason.jsx';
import { Fleche, Lot } from './Jeton.jsx';
import { Modale } from './Modale.jsx';
import { nomCourt } from './noms.js';

export interface MarketProps {
  readonly view: PublicGameView;
  readonly priv: PrivatePlayerView;
  readonly onAccept: (offerId: string) => void;
  readonly onCancel: (offerId: string) => void;
  readonly onClose: () => void;
}

export function Market({ view, priv, onAccept, onCancel, onClose }: MarketProps) {
  const nameOf = (id: string): string => nomCourt(view.players.find((p) => p.id === id)?.name ?? id).nom;
  const order = view.players.map((p) => p.id);
  const acceptable = new Set(priv.acceptableOffers);
  const hand = priv.hand as Record<string, number>;

  /** Peut-on payer ce que l'offre réclame ? */
  const affordable = (offer: PublicOffer): boolean =>
    Object.entries(offer.receive as Record<string, number>)
      .every(([resource, n]) => (hand[resource] ?? 0) >= n);

  return (
    <Modale
      titre="Le marché"
      compte={`${view.offers.length} offre${view.offers.length > 1 ? 's' : ''}`}
      aide="Toutes les offres de la table. Elles disparaissent à la fin du cycle."
      large
      onClose={onClose}
    >
      {view.offers.length === 0 ? (
        <p className="gc-market-empty">
          Personne ne propose rien pour l’instant. Le panneau de commerce
          permet d’ouvrir le bal.
        </p>
      ) : (
        <ul className="gc-market-list">
          {view.offers.map((offer) => {
            const mine = offer.from === priv.id;
            const open = acceptable.has(offer.id);
            return (
              <li key={offer.id} className={`gc-market-row${mine ? ' is-mine' : ''}`}>
                <Blason joueur={offer.from} ordre={order} taille={34} />
                <span className="gc-market-who">
                  {mine ? 'Toi' : nameOf(offer.from)}
                  {/* Une offre nominative n'intéresse que son destinataire :
                      le dire évite de croire qu'on pourrait la prendre. */}
                  <small>
                    {offer.to === undefined
                      ? 'à tout le monde'
                      : `à ${offer.to === priv.id ? 'toi' : nameOf(offer.to)}`}
                  </small>
                </span>

                <span className="gc-market-terms">
                  <Lot counts={offer.give} /><Fleche /><Lot counts={offer.receive} />
                </span>

                <span className="gc-market-action">
                  {mine ? (
                    <button className="gc-action gc-action-mini gc-action-quiet" onClick={() => onCancel(offer.id)}>
                      Retirer
                    </button>
                  ) : open ? (
                    <button
                      className="gc-action gc-action-mini"
                      disabled={!affordable(offer)}
                      onClick={() => onAccept(offer.id)}
                    >
                      {affordable(offer) ? 'Accepter' : 'Trop cher'}
                    </button>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Modale>
  );
}
