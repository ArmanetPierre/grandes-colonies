/**
 * Le choix de la victime, une fois le voleur posé.
 *
 * Les mains sont publiques : les montrer ici évite d'aller les comparer dans
 * la liste des joueurs pendant que la table attend. Le vol, lui, reste au
 * hasard.
 *
 * Renoncer reste possible : mieux vaut un voleur bien placé sans vol qu'un
 * joueur bloqué qui n'ose pas cliquer.
 */

import type { PublicGameView } from '@grandes-colonies/protocol';

import { Blason } from './Blason.jsx';
import { Lot } from './Jeton.jsx';
import { Modale } from './Modale.jsx';
import { nomCourt } from './noms.js';

export interface VictimeProps {
  readonly view: PublicGameView;
  readonly victims: readonly string[];
  /** Sans argument : le voleur se pose et ne prend rien à personne. */
  readonly onChoose: (victim?: string) => void;
}

export function Victime({ view, victims, onChoose }: VictimeProps) {
  const order = view.players.map((p) => p.id);

  return (
    <Modale
      titre="Qui dépouilles-tu ?"
      aide="Une carte au hasard, prise dans la main de la victime."
      pied={(
        <button className="gc-action gc-action-quiet" onClick={() => onChoose()}>
          Ne voler personne
        </button>
      )}
    >
      <div className="gc-victims">
        {victims.map((victim) => {
          const target = view.players.find((p) => p.id === victim);
          const cartes = target?.handSize ?? 0;
          return (
            <button key={victim} className="gc-victime" onClick={() => onChoose(victim)}>
              <Blason joueur={victim} ordre={order} taille={48} />
              <span className="gc-victime-corps">
                <strong>{nomCourt(target?.name ?? victim).nom}</strong>
                <Lot counts={target?.hand ?? {}} vide="main vide" />
              </span>
              <span className="gc-victime-compte">{cartes} carte{cartes > 1 ? 's' : ''}</span>
            </button>
          );
        })}
      </div>
    </Modale>
  );
}
