/**
 * Journal de partie.
 *
 * À douze joueurs, on n'agit qu'un cycle sur douze. Entre deux tours, onze
 * choses se produisent et l'écran n'en montrait que le résultat : des points
 * qui bougent, des routes qui apparaissent, sans qu'on sache qui a fait quoi.
 *
 * Le journal comble ce trou. Il ne raconte que le public — jamais une main,
 * jamais un objectif, jamais la nature d'une carte volée : le secret doit
 * tenir ici comme ailleurs.
 */

import type { PublicGameView, WireEvent } from '@grandes-colonies/protocol';

import { Blason } from './Blason.jsx';
import { CARD_LABELS } from './DevCards.jsx';
import { nomCourt } from './noms.js';

const RESOURCE_LABELS: Record<string, string> = {
  wood: 'bois', brick: 'brique', wool: 'laine',
  grain: 'blé', ore: 'minerai', gold: 'or', fish: 'poisson',
};

/** Le nom avec son article : « le brique se raréfie » ne se dit pas. */
const AVEC_ARTICLE: Record<string, string> = {
  wood: 'le bois', brick: 'la brique', wool: 'la laine',
  grain: 'le blé', ore: 'le minerai', gold: 'l’or', fish: 'le poisson',
};

/**
 * Ce qui distingue une ligne des autres.
 *
 * `fort` pour ce qui change le classement, `sept` pour le lancer qui fait
 * mal, `cycle` pour le séparateur. Le reste n'a pas de marque : si tout
 * ressort, rien ne ressort.
 */
export type Marque = 'fort' | 'sept' | 'cycle';

/** Une entrée du journal : qui, et quoi. */
export interface Entry {
  readonly player: string | undefined;
  readonly text: string;
  readonly marque?: Marque;
  /** Numéro d'arrivée : sans lui, rien ne dit quelle ligne est nouvelle. */
  readonly id?: number;
}

let compteur = 0;

const resourceName = (r: string): string => RESOURCE_LABELS[r] ?? r;

/**
 * Traduit un événement en une ligne lisible, ou rien.
 *
 * Beaucoup d'événements sont de la mécanique interne — changements de phase,
 * annonces réglées — et n'apprennent rien à personne. Les taire vaut mieux
 * que noyer les trois lignes qui comptent.
 */
export function describe(event: WireEvent): Entry | undefined {
  const entree = raconter(event);
  return entree && { ...entree, id: compteur++ };
}

function raconter(event: WireEvent): Entry | undefined {
  switch (event.type) {
    case 'DiceRolled':
      return {
        player: event.player,
        text: event.total === 7 ? `lance ${event.a} + ${event.b}, c’est un 7` : `lance ${event.a} + ${event.b} = ${event.total}`,
        ...(event.total === 7 ? { marque: 'sept' as const } : {}),
      };
    case 'SettlementPlaced':
      return { player: event.player, text: 'fonde une colonie' };
    case 'CityBuilt':
      return { player: event.player, text: 'élève une ville' };
    case 'MetropolisBuilt':
      return {
        player: event.player,
        text: event.remaining > 0
          ? `bâtit une métropole, il en reste ${event.remaining}`
          : 'bâtit la dernière métropole',
        marque: 'fort',
      };
    case 'MonumentRaised':
      return { player: event.player, text: 'élève son monument', marque: 'fort' };
    case 'RoadPlaced':
      return { player: event.player, text: 'trace une route' };
    case 'MaritimeRoutePlaced':
      return { player: event.player, text: 'ouvre une voie maritime' };
    case 'IslandReached':
      return { player: event.player, text: 'atteint une île nouvelle' };
    case 'RobberMoved':
      return { player: event.player, text: 'déplace le voleur' };
    case 'ResourceStolen':
      // La ressource volée est privée : seuls le voleur et sa victime la
      // connaissent. Le journal dit le vol, pas la carte.
      return { player: event.thief, text: 'dérobe une carte' };
    case 'DevCardBought':
      return { player: event.player, text: 'achète une carte développement' };
    case 'DevCardPlayed':
      return { player: event.player, text: `joue ${CARD_LABELS[event.card] ?? event.card}` };
    case 'MonopolyResolved': {
      const total = event.taken.reduce((sum, t) => sum + t.count, 0);
      return {
        player: event.player,
        text: total > 0
          ? `rafle ${total} ${resourceName(event.resource)}`
          : `réclame ${resourceName(event.resource)}, personne n’en avait`,
      };
    }
    case 'TradeAccepted':
      return { player: event.to, text: 'accepte un échange' };
    /**
     * Le cours qui bouge n'appartient à personne : l'entrée est sans joueur,
     * comme la fin de cycle. C'est un fait de table, et c'est précisément
     * celui qu'on ne veut pas manquer entre deux tours — il change le prix
     * de la prochaine conversion pour les douze.
     */
    /**
     * Un port à contrat est une position sur le plateau : savoir qui s'en
     * sert dit qui le tient, et c'est une information de course.
     */
    case 'PortTraded':
      return {
        player: event.player,
        text: event.port === 'mining'
          ? 'fond son minerai en or au port minier'
          : 'convertit deux ressources au port commercial',
      };
    case 'MarketMoved':
      return {
        player: undefined,
        text: event.to > event.from
          ? `${AVEC_ARTICLE[event.resource] ?? event.resource} se déprécie : ${event.to} contre 1`
          : `${AVEC_ARTICLE[event.resource] ?? event.resource} se raréfie : ${event.to} contre 1`,
      };
    case 'TitleChanged':
      if (event.to === undefined) return undefined;
      return {
        player: event.to,
        text: event.title === 'longestRoute'
          ? 'prend le plus long réseau'
          : 'prend la plus grande puissance militaire',
        marque: 'fort',
      };
    case 'CycleEnded':
      return { player: undefined, text: `fin du cycle ${event.cycle}`, marque: 'cycle' };
    case 'GameWon':
      return { player: event.player, text: `l’emporte avec ${event.points} points`, marque: 'fort' };
    default:
      return undefined;
  }
}

export interface JournalProps {
  readonly view: PublicGameView;
  readonly entries: readonly Entry[];
}

export function Journal({ view, entries }: JournalProps) {
  const order = view.players.map((p) => p.id);
  const nameOf = (id: string): string => nomCourt(view.players.find((p) => p.id === id)?.name ?? id).nom;

  return (
    <div className="gc-journal">
      <h2 className="gc-journal-head gc-titre">Journal</h2>
      {/* Le vide se dit : disparaître décalerait tout ce qui suit. */}
      {entries.length === 0 && (
        <p className="gc-journal-idle">Rien ne s'est encore produit.</p>
      )}
      <ol className="gc-journal-list">
        {/* Le plus récent en tête : c'est ce qu'on vient de manquer. */}
        {entries.map((entry, index) => (
          <li
            key={entry.id ?? `rang-${entries.length - index}`}
            className={`gc-journal-entry${entry.marque ? ` is-${entry.marque}` : ''}`}
          >
            {entry.player !== undefined && <Blason joueur={entry.player} ordre={order} taille={20} />}
            <span>
              {entry.player !== undefined && <strong>{nameOf(entry.player)}</strong>} {entry.text}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
