/**
 * Ce qui manque pour bâtir, et par où le combler.
 *
 * Un retour de la première soirée : « proposition automatique de marché en
 * fonction de ce qu'il manque pour construire ». Tout était déjà à l'écran —
 * la main en bas, les coûts sur les boutons, le cours de la banque juste
 * au-dessus — mais réparti sur trois zones, et il fallait faire la
 * soustraction de tête pendant une fenêtre de trente secondes.
 *
 * Le panneau vit dans le commerce et non dans « Bâtir », parce que ce n'est
 * pas une aide à la construction : c'est une invitation à négocier. Le taux
 * de la banque y est le prix plancher, celui qu'on affiche pour que la table
 * sache ce qu'elle doit battre.
 *
 * Il ne montre que ce qui a un emplacement légal. Conseiller une ville à qui
 * n'a pas de colonie à améliorer serait du bruit, et le bruit est ce qui
 * fait qu'on cesse de lire un panneau.
 */

import { useMemo } from 'react';

import { type Buildable, besoinsPour } from '@grandes-colonies/engine';
import type { PrivatePlayerView } from '@grandes-colonies/protocol';

import { Lot } from './Jeton.jsx';
import { RESOURCE_LABELS, ResourceIcon } from './ResourceIcon.jsx';

const NOMS: Partial<Record<Buildable, string>> = {
  road: 'Route',
  settlement: 'Colonie',
  city: 'Ville',
  metropolis: 'Métropole',
  monument: 'Monument',
  devCard: 'Carte dév.',
};

export interface ManquesProps {
  readonly priv: PrivatePlayerView;
  /** Préremplit l'échange conseillé. Absent hors de la fenêtre de commerce. */
  readonly onConseil?: ((donne: string, recoit: string) => void) | undefined;
}

export function Manques({ priv, onConseil }: ManquesProps) {
  /*
   * L'ordre est celui du coût croissant, pas celui des boutons : ce qu'on
   * cherche ici c'est le geste le plus proche d'aboutir, et la carte
   * développement s'y glisse parce qu'elle n'a pas d'emplacement à trouver.
   */
  const cibles = useMemo<Buildable[]>(() => {
    const ouvert: Buildable[] = [];
    if (priv.spots.roads.length > 0) ouvert.push('road');
    if (priv.spots.settlements.length > 0) ouvert.push('settlement');
    if (priv.spots.cities.length > 0) ouvert.push('city');
    ouvert.push('devCard');
    if (priv.spots.metropolises.length > 0) ouvert.push('metropolis');
    if (priv.spots.monuments.length > 0) ouvert.push('monument');
    return ouvert;
  }, [priv.spots]);

  const besoins = useMemo(
    () => besoinsPour(priv.hand, priv.bankRates, cibles),
    [priv.hand, priv.bankRates, cibles],
  );

  if (besoins.length === 0) return null;

  const prets = besoins.filter((b) => Object.keys(b.manquant).length === 0);

  return (
    <section className="gc-manques">
      <h3 className="gc-trade-sub">Ce qu’il te manque <span>par la banque</span></h3>
      {/* Ce qui est déjà payable tient en une ligne : il n'y a rien à y
          chercher, et chaque ligne rendue descend moins le formulaire. */}
      {prets.length > 0 && (
        <p className="gc-manque-pret">Tu peux payer : {prets.map((b) => (NOMS[b.buildable] ?? b.buildable).toLowerCase()).join(', ')}</p>
      )}
      {besoins.filter((b) => !prets.includes(b)).map((besoin) => {
        const nom = NOMS[besoin.buildable] ?? besoin.buildable;

        // Le conseil se résume au premier échange : c'est le prochain geste,
        // et en énumérer quatre reviendrait à demander un plan plutôt qu'un
        // coup. Le compte dit qu'il y en aura d'autres.
        const premier = besoin.banque[0];
        const suite = besoin.banque.length - 1;

        const contenu = (
          <>
            <span className="gc-manque-nom">{nom}</span>
            <Lot counts={besoin.manquant} />
            {premier ? (
              <span className="gc-manque-voie">
                {premier.nombre}<ResourceIcon resource={premier.donne} size={15} />
                {suite > 0 && <small>+{suite}</small>}
                {/* La banque n'y suffit pas : le reste se négocie. */}
                {!besoin.comble && <small>+ table</small>}
              </span>
            ) : (
              <span className="gc-manque-voie is-table">à la table</span>
            )}
          </>
        );

        if (!premier) return <div key={besoin.buildable} className="gc-manque">{contenu}</div>;

        const phrase = `${premier.nombre} ${RESOURCE_LABELS[premier.donne]} contre 1 ${RESOURCE_LABELS[premier.recoit]} à la banque`
          + (suite > 0 ? `, puis ${suite} autre${suite > 1 ? 's' : ''} échange${suite > 1 ? 's' : ''}` : '')
          + (besoin.comble ? '' : ', et ce ne sera pas assez');

        // Le conseil se clique : il remplit l'échange au lieu de le décrire.
        return onConseil ? (
          <button
            key={besoin.buildable}
            type="button"
            className="gc-manque"
            title={`Préparer : ${phrase}`}
            onClick={() => onConseil(premier.donne, premier.recoit)}
          >
            {contenu}
          </button>
        ) : (
          <div key={besoin.buildable} className="gc-manque" title={phrase}>{contenu}</div>
        );
      })}
    </section>
  );
}
