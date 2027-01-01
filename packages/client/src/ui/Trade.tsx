/**
 * Commerce.
 *
 * Le game design en fait le cœur du jeu à douze, et la simulation l'a
 * confirmé : les parties raccourcissent de 40 % dès que les joueurs
 * négocient. Mais le contexte change tout — **ils sont dans la même pièce**.
 * La négociation reste donc orale : cette interface ne sert pas à marchander,
 * elle sert à **exécuter vite** un accord déjà conclu à voix haute, pendant
 * une fenêtre de trente secondes.
 *
 * D'où trois partis pris : composer une offre tient en trois gestes, les
 * offres reçues s'empilent sans modale qui interromprait, et une offre
 * devenue caduque le dit au lieu de disparaître sans explication.
 *
 * Tout se touche directement : un menu déroulant demandait deux gestes par
 * choix, et cachait les comptes qu'on a précisément besoin de comparer.
 */

import { useState } from 'react';

import type { PrivatePlayerView, PublicGameView } from '@grandes-colonies/protocol';

import { Blason } from './Blason.jsx';
import { Cours, TRADED } from './Cours.jsx';
import { Fleche, Jeton, Lot } from './Jeton.jsx';
import { Manques } from './Manques.jsx';
import { nomCourt } from './noms.js';

/**
 * Ce que les menus proposent : les six ressources cotées du §10.
 *
 * L'or en faisait partie dans la bande des cours mais pas dans les menus, et
 * l'interface annonçait donc un tarif qu'elle refusait d'honorer. Le trou
 * était le pire là où l'or compte : c'est le seul débouché du port minier
 * (§11) et un tiers du coût d'une métropole, si bien qu'un joueur qui venait
 * de convertir son minerai en or n'avait plus aucun moyen de le dépenser, et
 * qu'un joueur sans tuile d'or ni port minier n'avait aucun moyen d'en
 * obtenir — alors que le moteur acceptait les deux échanges depuis toujours.
 */
export const TRADEABLE = TRADED;

export interface TradeProps {
  readonly pub: PublicGameView;
  readonly priv: PrivatePlayerView;
  readonly canOffer: boolean;
  readonly canBank: boolean;
  readonly onOffer: (give: Record<string, number>, receive: Record<string, number>, to?: string) => void;
  readonly onAccept: (offerId: string) => void;
  readonly onCancel: (offerId: string) => void;
  readonly onBank: (give: Record<string, number>, receive: Record<string, number>) => void;
  /** Échange à un port à contrat (§11) : minier ou commercial. */
  readonly onPort: (
    port: 'mining' | 'commercial',
    give: Record<string, number>,
    receive: Record<string, number>,
  ) => void;
}

export function Trade({
  pub, priv, canOffer, canBank, onOffer, onAccept, onCancel, onBank, onPort,
}: TradeProps) {
  const [give, setGive] = useState<string>('wood');
  const [want, setWant] = useState<string>('ore');
  const [target, setTarget] = useState<string>('');
  /** La seconde carte du port commercial, qui en exige deux de natures différentes. */
  const [appoint, setAppoint] = useState<string>('brick');

  const hand = priv.hand as Record<string, number>;
  const held = (resource: string): number => hand[resource] ?? 0;
  const bankRate = priv.bankRates[give] ?? 4;
  // Le cours nu, pour savoir si l'écart vient d'un port ou du marché : avec
  // un cours mobile, « moins de quatre » ne prouve plus rien.
  const cours = pub.market.rates[give] ?? 4;
  const ports = new Set(priv.ports);

  const order = pub.players.map((p) => p.id);
  const ouvert = canOffer || canBank;

  /*
   * Donner et vouloir la même chose n'a pas de sens : plutôt que de griser
   * l'échange, on fait glisser l'autre choix. Toucher la ressource qu'on
   * voulait pour la donner, c'est retourner l'échange.
   */
  const donner = (resource: string): void => {
    if (resource === want) setWant(give);
    setGive(resource);
  };
  const vouloir = (resource: string): void => {
    if (resource === give) setGive(want);
    setWant(resource);
  };

  const mine = pub.offers.filter((o) => o.from === priv.id);
  // Le serveur dit lesquelles sont acceptables : la règle dépend de la phase
  // et de qui est actif, la rejouer ici l'aurait fait diverger.
  const acceptable = new Set(priv.acceptableOffers);
  const incoming = pub.offers.filter(
    (o) => o.from !== priv.id && (o.to === undefined || o.to === priv.id),
  );

  /*
   * Les offres reçues.
   *
   * La section existe dès que la fenêtre est ouverte, même vide : dans le
   * tiroir du téléphone elle est tout en haut, et la faire naître à la
   * première offre ferait descendre le formulaire sous le doigt.
   */
  const recues = (ouvert || incoming.length > 0) && (
    <section className={`gc-recues${incoming.length === 0 ? ' is-vide' : ''}`} aria-live="polite">
      <h3 className="gc-trade-sub">Offres reçues</h3>
      {incoming.length === 0 && <p className="gc-trade-idle">Personne ne t’a rien proposé.</p>}
      {incoming.map((offer) => {
        const cost = Object.entries(offer.receive as Record<string, number>);
        const affordable = cost.every(([r, n]) => held(r) >= n);
        const open = acceptable.has(offer.id);
        return (
          <div key={offer.id} className={`gc-offer${affordable && open ? '' : ' is-stale'}`}>
            <Blason joueur={offer.from} ordre={order} taille={26} />
            <span className="gc-offer-who">
              {nameOf(pub, offer.from)}
              {offer.to === priv.id && <em>pour toi</em>}
            </span>
            <span className="gc-offer-terms">
              <Lot counts={offer.give} /><Fleche /><Lot counts={offer.receive} />
            </span>
            <button
              className="gc-action gc-action-mini"
              disabled={!affordable || !open}
              onClick={() => onAccept(offer.id)}
              title={open ? undefined : 'Réponse possible pendant la fenêtre de commerce'}
            >
              {!open ? 'Pas encore' : affordable ? 'Accepter' : 'Trop cher'}
            </button>
          </div>
        );
      })}
    </section>
  );

  return (
    <aside className="gc-trade">
      <h2 className="gc-trade-head gc-titre">Commerce</h2>

      {/* Ce qui manque d'abord : c'est la raison de commercer, et chaque
          ligne prépare l'échange qui la comble. */}
      <Manques
        priv={priv}
        onConseil={ouvert ? (donne, recoit) => { setGive(donne); setWant(recoit); } : undefined}
      />

      {/* Le cours vaut aussi pour qui n'a pas le droit de proposer : c'est lui
          qui dit s'il faut vendre maintenant ou garder. */}
      <Cours pub={pub} priv={priv} choisie={give} onChoisir={ouvert ? donner : undefined} />

      {/* Sans droit de proposer ni d'échanger avec la banque, le formulaire
          n'aurait aucun effet : on dit pourquoi plutôt que de le griser. */}
      {!ouvert && (
        <p className="gc-trade-idle">
          La fenêtre de commerce s'ouvre à la fin de chaque tour. Tu pourras
          alors proposer à qui tu veux.
        </p>
      )}

      {ouvert && (
        <>
          <section>
            <h3 className="gc-trade-sub">Je veux</h3>
            <div className="gc-jetons">
              {TRADEABLE.map((r) => (
                <Jeton key={r} resource={r} nombre={held(r)} choisi={want === r} onClick={() => vouloir(r)} />
              ))}
            </div>
          </section>

          {canOffer && (
            <section>
              <div className="gc-destinataires" role="group" aria-label="À qui proposer">
                <span className="gc-destinataires-a" aria-hidden="true">À</span>
                <button
                  type="button"
                  className={`gc-destinataire is-tous${target === '' ? ' is-choisi' : ''}`}
                  aria-pressed={target === ''}
                  onClick={() => setTarget('')}
                >
                  Tous
                </button>
                {pub.players.filter((p) => p.id !== priv.id).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`gc-destinataire${target === p.id ? ' is-choisi' : ''}`}
                    aria-pressed={target === p.id}
                    aria-label={p.name}
                    title={p.name}
                    onClick={() => setTarget(target === p.id ? '' : p.id)}
                  >
                    <Blason joueur={p.id} ordre={order} taille={24} />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/*
            Les ports à contrat n'apparaissent qu'à qui les occupe.
            Les montrer grisés à tout le monde remplirait le panneau de deux
            boutons morts pendant toute la partie, pour dix joueurs sur douze.
          */}
          {(ports.has('mining') || ports.has('commercial')) && (
            <section className="gc-trade-ports">
              <h3 className="gc-trade-sub">Tes ports <span>prix fixe</span></h3>

              {ports.has('mining') && (
                <button
                  className="gc-action gc-action-quiet"
                  disabled={!canBank || held('ore') < 2}
                  onClick={() => onPort('mining', { ore: 2 }, { gold: 1 })}
                  title="Prix fixe : le marché ne le fait jamais bouger."
                >
                  Port minier
                  <small><Lot counts={{ ore: 2 }} /><Fleche /><Lot counts={{ gold: 1 }} /></small>
                </button>
              )}

              {ports.has('commercial') && (
                <>
                  {/* Deux cartes de natures différentes : d'où cette seconde
                      rangée, qui n'a de sens que pour ce port et n'apparaît
                      qu'avec lui. */}
                  <h3 className="gc-trade-sub">Port commercial, avec en plus</h3>
                  <div className="gc-jetons">
                    {TRADEABLE.map((r) => (
                      <Jeton
                        key={r} resource={r} nombre={held(r)} choisi={appoint === r}
                        inerte={r === give || r === want} onClick={() => setAppoint(r)}
                      />
                    ))}
                  </div>
                  <button
                    className="gc-action gc-action-quiet"
                    disabled={
                      !canBank || give === appoint || want === give || want === appoint
                      || held(give) < 1 || held(appoint) < 1
                    }
                    onClick={() => onPort('commercial', { [give]: 1, [appoint]: 1 }, { [want]: 1 })}
                    title="Deux cartes de natures différentes contre une au choix. Prix fixe."
                  >
                    Port commercial
                    <small>
                      <Lot counts={{ [give]: 1, [appoint]: 1 }} /><Fleche /><Lot counts={{ [want]: 1 }} />
                    </small>
                  </button>
                </>
              )}
            </section>
          )}
        </>
      )}

      {mine.length > 0 && (
        <section className="gc-trade-list">
          <h3 className="gc-trade-sub">Mes offres</h3>
          {mine.map((offer) => (
            <div key={offer.id} className="gc-offer">
              <span className="gc-offer-who">
                {offer.to === undefined ? 'à tous' : `à ${nameOf(pub, offer.to)}`}
              </span>
              <span className="gc-offer-terms">
                <Lot counts={offer.give} /><Fleche /><Lot counts={offer.receive} />
              </span>
              <button className="gc-action gc-action-mini gc-action-quiet" onClick={() => onCancel(offer.id)}>
                Retirer
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Le pied ne défile pas : conclure, et répondre, restent sous la main
          quelle que soit la hauteur de l'écran. */}
      <div className="gc-trade-pied">
        {ouvert && (
        <div className="gc-trade-buttons">
          <button
            className="gc-action"
            disabled={!canOffer || give === want || held(give) < 2}
            onClick={() => onOffer({ [give]: 2 }, { [want]: 1 }, target || undefined)}
          >
            Proposer
            <small><Lot counts={{ [give]: 2 }} /><Fleche /><Lot counts={{ [want]: 1 }} /></small>
          </button>
          {/* Le taux vient du cours du marché, remisé par les ports : il change
              d'un cycle à l'autre, donc on l'affiche sur le bouton lui-même
              plutôt que de laisser le joueur le déduire de la bande. */}
          <button
            className="gc-action gc-action-quiet"
            disabled={!canBank || give === want || held(give) < bankRate}
            onClick={() => onBank({ [give]: bankRate }, { [want]: 1 })}
          >
            {bankRate < cours ? 'Par ton port' : 'Banque'}
            <small><Lot counts={{ [give]: bankRate }} /><Fleche /><Lot counts={{ [want]: 1 }} /></small>
          </button>
        </div>
        )}
        {recues}
      </div>
    </aside>
  );
}

function nameOf(view: PublicGameView, id: string): string {
  return nomCourt(view.players.find((p) => p.id === id)?.name ?? id).nom;
}
