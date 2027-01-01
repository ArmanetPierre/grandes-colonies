/**
 * Les tuiles de construction, et ce que chaque action fait.
 *
 * Une tuile dit d'un coup d'œil les trois choses qu'on vérifie avant de
 * bâtir : ce que c'est, ce que ça coûte — les ressources qui manquent
 * s'éteignent — et s'il y a où le poser. Le liseré s'allume quand les trois
 * sont réunies : on cherche ce qui brille, on ne lit plus sept boutons.
 */

import { COSTS, RESOURCES, type ResourceCounts, amount, canAfford } from '@grandes-colonies/engine';

import { type CostKind, Hint } from './Hint.jsx';
import { Picto } from './Pictos.jsx';
import { RESOURCE_LABELS, ResourceIcon } from './ResourceIcon.jsx';

/** Ce qu'un joueur peut s'apprêter à poser. */
export type BuildKind = 'settlement' | 'city' | 'metropolis' | 'monument' | 'road' | 'maritime' | null;

export const BUILD_LABELS: Record<Exclude<BuildKind, null>, string> = {
  road: 'route', maritime: 'voie maritime', settlement: 'colonie',
  city: 'ville', metropolis: 'métropole', monument: 'monument',
};

/**
 * Ce que chaque action fait, dit en une phrase.
 *
 * Le coût n'est pas écrit ici : il est lu dans la table du moteur, pour
 * qu'une infobulle ne puisse pas mentir sur le prix réellement débité.
 */
export const HINTS: Record<string, { text: string; cost?: CostKind; note?: string }> = {
  road: {
    text: 'Prolonge ton réseau vers de nouveaux emplacements. Le plus long réseau rapporte 2 points.',
    cost: 'road',
  },
  maritime: {
    text: 'Franchit la mer vers une autre île. Compte dans le même réseau que tes routes.',
    cost: 'maritimeRoute',
    note: 'Le premier à bâtir sur une île secondaire gagne 1 point.',
  },
  settlement: {
    text: '1 point. Produit une ressource à chaque lancer sur ses hexagones voisins.',
    cost: 'settlement',
    note: 'Deux colonies ne peuvent pas se toucher.',
  },
  city: {
    text: '2 points au lieu d\'1, et double la production de son emplacement.',
    cost: 'city',
    note: 'Remplace une de tes colonies, qui retourne dans ta réserve.',
  },
  metropolis: {
    text: '3 points au lieu des 2 de la cité qu\'elle améliore.',
    cost: 'metropolis',
    note: 'Trois seulement pour toute la partie : premier arrivé, premier servi.',
  },
  monument: {
    text: '2 points, sans occuper le moindre emplacement nouveau.',
    cost: 'monument',
    note: 'Un seul par joueur, sur une de tes cités.',
  },
  devCard: {
    text: 'Chevalier, Invention, Monopole, Construction de routes ou Bâtisseur, au hasard.',
    cost: 'devCard',
    note: 'Jouable à partir du tour suivant, une carte par tour.',
  },
  roll: {
    text: 'Chaque joueur récolte sur les hexagones qui portent le numéro sorti.',
    note: 'Sur un 7, le voleur bouge et les mains trop pleines se défaussent.',
  },
  declare: {
    text: 'Réserve un emplacement hors de ton tour. Tes ressources sont mises de côté aussitôt.',
    note: 'La construction se résout en fin de cycle ; en cas de conflit, le joueur actif l\'emporte.',
  },
  endTurn: {
    text: 'Passe la main et ouvre la fenêtre de commerce, pendant laquelle tout le monde négocie.',
  },
  endCycle: {
    text: 'Résout les annonces de construction et donne la main au joueur suivant.',
  },
  market: {
    text: 'Toutes les offres de la table, y compris celles qui ne te sont pas adressées.',
    note: 'Savoir qui réclame quoi vaut mieux que de proposer au hasard.',
  },
};

/** Le prix, ressource par ressource ; ce qui manque s'éteint. */
function Prix({ cost, main }: { cost: ResourceCounts; main: ResourceCounts }) {
  return (
    <span className="gc-prix">
      {RESOURCES.filter((r) => amount(cost, r) > 0).map((r) => {
        const voulu = amount(cost, r);
        const tenu = amount(main, r);
        return (
          <span
            key={r}
            className={`gc-prix-item${tenu < voulu ? ' is-manque' : ''}`}
            title={`${RESOURCE_LABELS[r]} : ${Math.min(tenu, voulu)} sur ${voulu}`}
          >
            <ResourceIcon resource={r} size={15} />
            {voulu > 1 && voulu}
          </span>
        );
      })}
    </span>
  );
}

export interface TuileProps {
  readonly label: string;
  readonly picto: string;
  /** L'entrée de `HINTS` : l'explication et le prix. */
  readonly hint: string;
  readonly main: ResourceCounts;
  /** La phase autorise ce geste. */
  readonly enabled: boolean;
  /** Emplacements ouverts ; absent quand il n'y a rien à poser. */
  readonly places?: number;
  /** Rien à payer : la carte Bâtisseur offre la construction. */
  readonly offert?: boolean;
  /** Le clic annoncera au lieu de bâtir : la tuile doit le dire elle-même. */
  readonly annonce?: boolean;
  readonly armed?: boolean;
  /**
   * Sur téléphone, pas d'infobulle.
   *
   * Elle s'ouvre au survol, geste qui n'existe pas au doigt ; le toucher qui
   * la déclenchait était le même que celui qui arme la tuile, si bien qu'elle
   * apparaissait pour disparaître aussitôt.
   */
  readonly compact: boolean;
  readonly onClick: () => void;
}

export function Tuile({
  label, picto, hint, main, enabled, places, offert = false, annonce = false, armed = false, compact, onClick,
}: TuileProps) {
  const aide = HINTS[hint];
  const cost = aide?.cost === undefined ? undefined : COSTS[aide.cost];
  const payable = offert || cost === undefined || canAfford(main, cost);
  const pret = enabled && payable && places !== 0;

  // Hors phase, le serveur n'envoie pas d'emplacements : dire « aucune place »
  // serait alors faux, il y en a peut-être.
  const etat = !enabled ? ''
    : places === 0 ? 'aucune place'
    : offert ? 'offert'
    : annonce && pret ? 'annoncer'
    : places === undefined ? ''
    : `${places} place${places > 1 ? 's' : ''}`;

  const tuile = (
    <button
      className={`gc-tuile${pret ? ' is-pret' : ''}${armed ? ' is-armed' : ''}${annonce ? ' is-annonce' : ''}`}
      disabled={!pret && !armed}
      aria-pressed={places === undefined ? undefined : armed}
      aria-label={annonce ? `Annoncer : ${label}` : undefined}
      onClick={onClick}
    >
      <Picto nom={picto} taille={32} />
      <span className="gc-tuile-nom">{label}</span>
      <span className="gc-tuile-etat">{etat}</span>
      {cost && <Prix cost={cost} main={main} />}
    </button>
  );

  if (compact) return tuile;

  // Hors de son tour, c'est la mécanique de l'annonce qu'il faut expliquer,
  // pas celle de la construction : le geste est le même, la conséquence non.
  const dite = annonce ? HINTS['declare'] : aide;
  return (
    <Hint text={dite?.text ?? ''} {...(aide?.cost ? { cost: aide.cost } : {})}
          {...(dite?.note ? { note: dite.note } : {})}>
      {tuile}
    </Hint>
  );
}
