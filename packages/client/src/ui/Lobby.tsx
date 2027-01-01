/**
 * Salon d'attente.
 *
 * Le moment le plus fragile d'une soirée n'est pas la partie mais son début :
 * chacun arrive, cherche l'adresse, tape son nom. Cet écran ne sert qu'à
 * rassurer — « je suis bien connecté, voilà qui est là, on attend l'hôte ».
 *
 * Il ne montre pas le plateau : rien n'y serait cliquable, et un plateau
 * inerte laisserait croire à une panne. Il montre l'équipage : chacun accroche
 * son bouclier au flanc du navire en arrivant, et c'est là qu'on apprend à
 * reconnaître le sien avant d'avoir à le chercher parmi douze.
 */

import { type PublicGameView, emblemeDuJoueur } from '@grandes-colonies/protocol';

import { Blason } from './Blason.jsx';
import { nomCourt } from './noms.js';

export interface LobbyProps {
  readonly view: PublicGameView;
  readonly me: string;
  readonly myName: string;
}

export function Lobby({ view, me, myName }: LobbyProps) {
  const order = view.players.map((p) => p.id);
  const here = view.players.filter((p) => p.connected);
  const libres = view.players.length - here.length;

  return (
    <div className="gc-splash gc-salon">
      <h1>Grandes Colonies</h1>

      <div className="gc-salon-moi">
        <Blason joueur={me} ordre={order} taille={92} />
        <div>
          <p className="gc-salon-bienvenue">Bienvenue à bord, {nomCourt(myName).nom}.</p>
          <p className="gc-salon-embleme">
            Ton bouclier : <strong>{emblemeDuJoueur(me, order).nom}</strong>
          </p>
        </div>
      </div>

      <ul className="gc-navire" style={{ ['--sieges' as string]: view.players.length }}>
        {view.players.map((player, i) => {
          const { nom, epithete } = nomCourt(player.name);
          return (
            <li
              // La clé change quand le siège se remplit : c'est ce qui rejoue
              // l'accrochage pour celui qui arrive, et pour lui seul.
              key={`${player.id}-${player.connected ? 'la' : 'libre'}`}
              className={`gc-banc${player.connected ? '' : ' is-libre'}${player.id === me ? ' is-moi' : ''}`}
              style={{ ['--i' as string]: i }}
            >
              <span className="gc-banc-bouclier">
                {player.connected
                  ? <Blason joueur={player.id} ordre={order} taille={58} />
                  : <span className="gc-banc-vide" />}
              </span>
              <span className="gc-banc-nom">
                {player.connected ? (player.id === me ? 'Toi' : nom) : 'libre'}
              </span>
              {player.connected && epithete && <span className="gc-banc-epithete">{epithete}</span>}
            </li>
          );
        })}
      </ul>

      <p className="gc-salon-attente" role="status">
        {libres === 0
          ? 'L’équipage est au complet. L’hôte peut lancer la partie.'
          : `${here.length} à bord, ${libres} place${libres > 1 ? 's' : ''} libre${libres > 1 ? 's' : ''}. L’hôte lance quand il veut.`}
      </p>
    </div>
  );
}
