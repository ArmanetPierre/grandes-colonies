/**
 * La table : les douze joueurs, à leur place.
 *
 * L'ordre est celui des sièges et ne bouge jamais, même quand le meneur
 * change : on retrouve quelqu'un par sa place, et une liste qui se retrie
 * sous les yeux oblige à la relire entièrement. C'est le laurier qui se
 * déplace, pas les joueurs.
 */

import type { PublicGameView } from '@grandes-colonies/protocol';

import { Blason } from './Blason.jsx';
import { nomCourt } from './noms.js';
import { Picto } from './Pictos.jsx';
import { classeDe, useVariation } from './variation.js';

type Joueur = PublicGameView['players'][number];

/**
 * Le meneur, s'il y en a un seul.
 *
 * À égalité personne ne porte le laurier : en début de partie, douze joueurs
 * à un point en auraient reçu douze.
 */
export function meneurDe(view: PublicGameView): string | undefined {
  const haut = Math.max(...view.players.map((p) => p.publicPoints));
  const tete = view.players.filter((p) => p.publicPoints === haut);
  return tete.length === 1 ? tete[0]?.id : undefined;
}

export function Table({ view, me }: { view: PublicGameView; me: string }) {
  const order = view.players.map((p) => p.id);
  const meneur = meneurDe(view);

  return (
    <aside className="gc-table gc-panneau" aria-label="La table">
      {view.players.map((player) => (
        <Siege key={player.id} player={player} order={order} view={view}
               moi={player.id === me} meneur={player.id === meneur} />
      ))}
    </aside>
  );
}

/** Le score, qui saute quand il monte. */
export function Points({ valeur }: { valeur: number }) {
  const variation = useVariation(valeur);
  return <span key={variation.n} className={`gc-points${classeDe(variation)}`}>{valeur}</span>;
}

function Siege({ player, order, view, moi, meneur }: {
  player: Joueur; order: readonly string[]; view: PublicGameView; moi: boolean; meneur: boolean;
}) {
  const etat = player.mustDiscard > 0 ? 'défausse…'
    : !player.connected ? 'absent'
    : player.role === 'active' ? 'joue'
    : player.role === 'paired' ? 'associé'
    : moi ? 'toi' : '';

  return (
    <div
      className={[
        'gc-siege',
        player.role === 'active' ? 'is-active' : '',
        player.role === 'paired' ? 'is-paired' : '',
        player.connected ? '' : 'is-away',
        moi ? 'is-me' : '',
      ].join(' ')}
      title={`${player.name} : ${player.publicPoints} points sur ${view.victoryTarget}, ${player.handSize} cartes`}
    >
      <Blason joueur={player.id} ordre={order} taille={32} />
      <span className="gc-siege-nom">{nomCourt(player.name).nom}</span>
      <span className="gc-siege-detail">
        <span className={`gc-siege-cartes${player.handSize > view.handLimit ? ' is-over' : ''}`}>
          <Picto nom="cartes" taille={15} />{player.handSize}
        </span>
        {player.id === view.longestRouteHolder && (
          <span className="gc-titre-tenu" title="Le plus long réseau : 2 points"><Picto nom="road" taille={15} /></span>
        )}
        {player.id === view.largestArmyHolder && (
          <span className="gc-titre-tenu" title="La plus grande puissance militaire : 2 points"><Picto nom="armee" taille={15} /></span>
        )}
        {player.hasMonument && (
          <span className="gc-titre-tenu" title="Monument élevé : 2 points"><Picto nom="monument" taille={15} /></span>
        )}
        {etat !== '' && <span className="gc-siege-etat">{etat}</span>}
      </span>
      <span className="gc-siege-score" title={meneur ? 'En tête' : undefined}>
        {meneur && <Picto nom="laurier" taille={38} className="gc-laurier" />}
        <Points valeur={player.publicPoints} />
      </span>
      <span className="gc-jauge" aria-hidden="true">
        <span style={{ transform: `scaleX(${Math.min(1, player.publicPoints / view.victoryTarget)})` }} />
      </span>
    </div>
  );
}
