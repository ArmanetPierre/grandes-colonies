/**
 * Les cartes développement en main.
 *
 * Chaque carte demande un geste différent — deux ressources pour l'Invention,
 * une seule pour le Monopole, un ou deux emplacements pour Construction de
 * routes — et c'est précisément ce qui rendait un bouton unique impossible.
 * Le panneau assume donc trois formes de choix, mais garde une règle : on
 * clique la carte, *puis* on précise. Jamais l'inverse.
 *
 * Les cartes achetées ce tour restent visibles, de dos : les cacher ferait
 * croire à l'achat perdu.
 */

import { useState } from 'react';

import type { PrivatePlayerView } from '@grandes-colonies/protocol';

import { CARD_TITLES, DevCardArt } from './DevCardArt.jsx';
import { Jeton } from './Jeton.jsx';
import { Modale } from './Modale.jsx';
import { RESOURCE_LABELS, ResourceIcon } from './ResourceIcon.jsx';

/** Les ressources qu'une carte peut viser — l'or et le poisson compris. */
const CHOOSABLE = ['wood', 'brick', 'wool', 'grain', 'ore', 'gold', 'fish'] as const;

/** Ce que le panneau demande à l'écran de jeu d'armer sur le plateau. */
/** Réexporté pour le journal, qui nomme les cartes jouées. */
export { CARD_TITLES as CARD_LABELS } from './DevCardArt.jsx';

export type CardRequest =
  | { readonly kind: 'knight' }
  | { readonly kind: 'roadBuilding' }
  | { readonly kind: 'freeBuild' };

export interface DevCardsProps {
  readonly priv: PrivatePlayerView;
  /** Cartes qui se jouent sur le plateau : l'écran de jeu prend le relais. */
  readonly onBoardCard: (request: CardRequest) => void;
  readonly onInvention: (resources: Record<string, number>) => void;
  readonly onMonopoly: (resource: string) => void;
  /** Ce qui est déjà armé sur le plateau, pour le montrer comme tel. */
  readonly armed: string | undefined;
  readonly onCancel: () => void;
  /**
   * Les cartes à découvert, sans le bouton qui les cache.
   *
   * Sur téléphone le panneau vit déjà dans un tiroir qu'on a ouvert
   * exprès : y remettre un bouton « Mes cartes » demanderait un second
   * geste pour voir ce qu'on venait justement chercher.
   */
  readonly inline?: boolean;
}

export function DevCards({
  priv, onBoardCard, onInvention, onMonopoly, armed, onCancel, inline = false,
}: DevCardsProps) {
  const [choosing, setChoosing] = useState<'invention' | 'monopoly' | null>(null);
  const [open, setOpen] = useState(false);
  const playable = priv.playableDevCards;
  const pending = priv.pendingDevCards;

  const canPlay = priv.capabilities.includes('CAN_PLAY_DEV_CARD');
  const canKnight = priv.capabilities.includes('CAN_PLAY_KNIGHT');
  const playableFor = (card: string): boolean => (card === 'knight' ? canKnight : canPlay);

  // Une carte par tour : dès qu'une est armée, les autres attendent.
  const start = (card: string): void => {
    setOpen(false);
    if (card === 'invention' || card === 'monopoly') setChoosing(card);
    else onBoardCard({ kind: card as CardRequest['kind'] });
  };

  const nombre = playable.length + pending.length;

  /*
   * La main elle-même : les mêmes cartes dans la modale et dans le tiroir.
   *
   * Tenue en éventail. Chaque carte connaît son rang et le compte total, la
   * feuille de style en tire l'angle et la descente — et quand la main
   * grossit, les cartes se chevauchent au lieu de passer à la ligne.
   */
  const main = nombre === 0 ? (
    <p className="gc-devcards-idle">
      Aucune carte en main. Une carte s’achète pour un minerai, une laine et un blé.
    </p>
  ) : (
    <div className="gc-devcards" style={{ ['--n' as string]: nombre }}>
      {playable.map((card, index) => (
        <button
          key={`${card}-${index}`}
          className="gc-card-button"
          style={{ ['--i' as string]: index }}
          disabled={!playableFor(card)}
          title={playableFor(card) ? `Jouer ${CARD_TITLES[card] ?? card}` : 'Jouable à ton tour, une carte par tour'}
          onClick={() => (armed === card ? onCancel() : start(card))}
        >
          <DevCardArt card={card} armed={armed === card} />
        </button>
      ))}
      {pending.map((card, index) => (
        <button
          key={`p-${card}-${index}`}
          className="gc-card-button"
          style={{ ['--i' as string]: playable.length + index }}
          disabled
        >
          <DevCardArt card={card} facedown />
        </button>
      ))}
    </div>
  );

  return (
    <>
      {/*
        * Une main de cartes ouverte à la demande, plutôt qu'étalée en
        * permanence. Affichées en ligne, les cartes faisaient grandir le pied
        * de page à mesure qu'on en achetait, et débordaient par-dessus le
        * plateau : la barre d'action changeait de hauteur en pleine partie.
        */}
      {/* Toujours présent, même à main vide : un bouton qui apparaît et
          disparaît décale toute la rangée d'actions en pleine partie. */}
      {inline ? main : (
      <button
        className={`gc-action gc-action-quiet${armed !== undefined ? ' is-armed' : ''}`}
        disabled={nombre === 0}
        onClick={() => setOpen(true)}
      >
        Mes cartes
        <small>
          {nombre === 0 ? 'aucune' : `${nombre} en main`}
        </small>
      </button>
      )}

      {open && (
        <Modale
          titre="Tes cartes"
          compte={`${playable.length} jouable${playable.length > 1 ? 's' : ''}`}
          aide="Une seule carte par tour, et jamais celle achetée le tour même."
          large
          className="gc-modal-main"
          onClose={() => setOpen(false)}
        >
          {main}
        </Modale>
      )}

      {choosing === 'invention' && (
        <PickResources
          title="Invention"
          hint="Choisis deux ressources, la banque te les donne."
          count={2}
          onCancel={() => setChoosing(null)}
          onConfirm={(picked) => { onInvention(picked); setChoosing(null); }}
        />
      )}

      {choosing === 'monopoly' && (
        <PickResources
          title="Monopole"
          hint="Nomme une ressource, tous les autres joueurs te la cèdent."
          count={1}
          onCancel={() => setChoosing(null)}
          onConfirm={(picked) => {
            const resource = Object.keys(picked)[0];
            if (resource) onMonopoly(resource);
            setChoosing(null);
          }}
        />
      )}
    </>
  );
}

/**
 * Choix de ressources, à une ou deux unités.
 *
 * Le bouton de validation ne s'active qu'au compte exact : le moteur refuse
 * tout autre nombre, autant que l'écran le dise avant l'aller-retour. Une
 * fois le compte atteint, une touche de plus remplace la plus ancienne — on
 * change d'avis sans avoir à défaire d'abord.
 */
function PickResources({ title, hint, count, onConfirm, onCancel }: {
  title: string;
  hint: string;
  count: number;
  onConfirm: (picked: Record<string, number>) => void;
  onCancel: () => void;
}) {
  const [picked, setPicked] = useState<readonly string[]>([]);
  const ready = picked.length === count;

  const confirm = (): void => {
    const counts: Record<string, number> = {};
    for (const resource of picked) counts[resource] = (counts[resource] ?? 0) + 1;
    onConfirm(counts);
  };

  return (
    <Modale
      titre={title}
      aide={hint}
      onClose={onCancel}
      pied={(
        <>
          <button className="gc-action gc-action-quiet" onClick={onCancel}>Annuler</button>
          <button className="gc-action" disabled={!ready} onClick={confirm}>
            {ready ? 'Jouer la carte' : `Choisis-en ${count - picked.length}`}
          </button>
        </>
      )}
    >
      {count > 1 && (
        <div className="gc-pioche">
          {Array.from({ length: count }, (_, i) => {
            const resource = picked[i];
            return resource === undefined ? (
              <span key={i} className="gc-pioche-vide" />
            ) : (
              <button
                key={`${i}-${resource}`}
                type="button"
                className="gc-pioche-carte"
                aria-label={`Retirer ${RESOURCE_LABELS[resource] ?? resource}`}
                onClick={() => setPicked(picked.filter((_r, rang) => rang !== i))}
              >
                <ResourceIcon resource={resource} size={34} />
              </button>
            );
          })}
        </div>
      )}
      <div className="gc-jetons gc-jetons-grands">
        {CHOOSABLE.map((resource) => (
          <Jeton
            key={resource}
            resource={resource}
            choisi={picked.includes(resource)}
            onClick={() => setPicked([...picked, resource].slice(-count))}
          >
            <span className="gc-jeton-nom">{RESOURCE_LABELS[resource] ?? resource}</span>
          </Jeton>
        ))}
      </div>
    </Modale>
  );
}
