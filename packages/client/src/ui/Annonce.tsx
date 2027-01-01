/**
 * Ce que l'écran proclame.
 *
 * Deux choses, et elles ne se mélangent pas :
 *
 *   — la **frise de tour**, qui traverse l'écran quand c'est à moi. À douze,
 *     on attend assez longtemps pour regarder ailleurs, et la phrase du haut
 *     change sans bruit : c'est le seul mouvement de l'interface qui a le
 *     droit d'être grand ;
 *   — les **nouvelles de la table**, une ligne sous la plaque d'ordre, pour
 *     les quelques événements qui changent la course. Une à la fois : deux
 *     annonces superposées ne s'en lisent aucune.
 *
 * Ni l'une ni l'autre n'intercepte un clic.
 */

import { useEffect, useRef, useState } from 'react';

import type { PublicGameView, WireEvent } from '@grandes-colonies/protocol';

import { Blason } from './Blason.jsx';
import { nomCourt } from './noms.js';

/* ── la frise de tour ─────────────────────────────────────────────────── */

/** Doit suivre `gc-frise-bande` dans la feuille de style. */
const DUREE_FRISE = 1700;

export interface Moment {
  /** Change une fois par occasion : c'est ce qui déclenche. */
  readonly cle: string;
  readonly titre: string;
  readonly texte: string;
  /** Le tour plein ; les autres occasions ont une frise plus basse. */
  readonly grand: boolean;
}

/** L'occasion du moment, ou rien. */
export function momentDe(view: PublicGameView, me: string, pose: boolean): Moment | undefined {
  if (view.winner) return undefined;
  if (view.phase === 'setup') {
    if (!pose) return undefined;
    const miennes = view.buildings.filter((b) => b.owner === me).length;
    const routes = view.roads.filter((r) => r.owner === me).length;
    // Colonie puis route : une seule frise pour les deux poses.
    return {
      cle: `pose-${Math.min(miennes, routes)}`,
      titre: 'À toi de placer', texte: 'Une colonie, puis une route', grand: true,
    };
  }
  if (view.phase === 'freeTrade') {
    return { cle: `commerce-${view.cycle}`, titre: 'Commerce libre', texte: 'Tout le monde peut négocier', grand: false };
  }
  if (view.activePlayer === me) {
    return { cle: `tour-${view.cycle}`, titre: 'À toi de jouer', texte: 'Lance les dés', grand: true };
  }
  if (view.pairedPlayer === me && view.phase === 'activeTurn') {
    return { cle: `associe-${view.cycle}`, titre: 'Tu es associé', texte: 'Construis et échange avec la banque', grand: false };
  }
  return undefined;
}

export function FriseDeTour({ moment, me, ordre }: {
  moment: Moment | undefined; me: string; ordre: readonly string[];
}) {
  const [montre, setMontre] = useState<Moment>();
  /*
   * L'occasion déjà connue au premier rendu ne se fête pas : une page
   * rechargée en plein tour proclamerait un tour commencé depuis une minute.
   */
  const derniere = useRef(moment?.cle);
  const cle = moment?.cle;

  useEffect(() => {
    if (cle === undefined || cle === derniere.current) return;
    derniere.current = cle;
    setMontre(moment);
    // `moment` est recréé à chaque diffusion ; seule sa clé le distingue.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);

  useEffect(() => {
    if (!montre) return undefined;
    const fin = window.setTimeout(() => setMontre(undefined), DUREE_FRISE);
    return () => window.clearTimeout(fin);
  }, [montre]);

  if (!montre) return null;

  return (
    <div key={montre.cle} className={`gc-frise${montre.grand ? '' : ' is-basse'}`} role="status">
      <div className="gc-frise-bande" />
      <div className="gc-frise-contenu">
        <Blason joueur={me} ordre={ordre} taille={montre.grand ? 92 : 48} />
        <div>
          <div className="gc-frise-titre">{montre.titre}</div>
          <div className="gc-frise-texte">{montre.texte}</div>
        </div>
      </div>
    </div>
  );
}

/* ── les nouvelles de la table ────────────────────────────────────────── */

const DUREE_NOUVELLE = 2800;
/** Au-delà, les plus anciennes sont périmées : le journal les garde. */
const FILE_MAX = 4;

export interface Nouvelle {
  readonly joueur: string | undefined;
  readonly texte: string;
  readonly alerte?: boolean;
}

const RESSOURCES: Record<string, string> = {
  wood: 'bois', brick: 'brique', wool: 'laine', grain: 'blé', ore: 'minerai', gold: 'or', fish: 'poisson',
};

/**
 * L'événement qui mérite d'interrompre, ou rien.
 *
 * La liste est courte exprès : ce qui change la course, et ce qu'on me prend.
 * Le reste est au journal.
 */
export function nouvelleDe(event: WireEvent, me: string | undefined): Nouvelle | undefined {
  switch (event.type) {
    case 'MetropolisBuilt':
      return { joueur: event.player, texte: 'bâtit une métropole' };
    case 'MonumentRaised':
      return { joueur: event.player, texte: 'élève son monument' };
    case 'IslandReached':
      return { joueur: event.player, texte: 'atteint une île nouvelle' };
    case 'TitleChanged':
      if (event.to === undefined) return undefined;
      return {
        joueur: event.to,
        texte: event.title === 'longestRoute'
          ? 'prend le plus long réseau'
          : 'prend la plus grande puissance militaire',
      };
    case 'MonopolyResolved': {
      const total = event.taken.reduce((somme, t) => somme + t.count, 0);
      const pris = event.taken.find((t) => t.from === me)?.count ?? 0;
      return {
        joueur: event.player,
        texte: `rafle ${total} ${RESSOURCES[event.resource] ?? event.resource}${pris > 0 ? `, dont ${pris} à toi` : ''}`,
        alerte: pris > 0,
      };
    }
    case 'ResourceStolen':
      return event.victim === me
        ? { joueur: event.thief, texte: 'te dérobe une carte', alerte: true }
        : undefined;
    case 'BarbariansAttacked':
      if (event.repelled) {
        return { joueur: event.champion, texte: event.champion ? 'repousse les barbares' : 'Les barbares sont repoussés' };
      }
      return event.victim === undefined || event.lostCity === undefined
        ? { joueur: undefined, texte: 'Les barbares débarquent', alerte: true }
        : { joueur: event.victim, texte: 'perd une ville face aux barbares', alerte: true };
    default:
      return undefined;
  }
}

type Numerotee = Nouvelle & { readonly n: number };

/** La file, et ce qu'elle montre en ce moment. */
export function useNouvelles(): {
  readonly courante: Numerotee | undefined;
  readonly publier: (nouvelles: readonly Nouvelle[]) => void;
} {
  const [file, setFile] = useState<readonly Numerotee[]>([]);
  const compteur = useRef(0);
  const courante = file[0];

  useEffect(() => {
    if (!courante) return undefined;
    const fin = window.setTimeout(() => setFile((f) => f.slice(1)), DUREE_NOUVELLE);
    return () => window.clearTimeout(fin);
  }, [courante]);

  // Stable d'un rendu à l'autre : le gestionnaire de la connexion la capture
  // une fois pour toutes.
  const publier = useRef((nouvelles: readonly Nouvelle[]) => {
    if (nouvelles.length === 0) return;
    const numerotees = nouvelles.map((nouvelle) => ({ ...nouvelle, n: compteur.current++ }));
    // La tête de file est à l'écran : on ne la coupe pas, on élague derrière.
    setFile((f) => [...f.slice(0, 1), ...[...f.slice(1), ...numerotees].slice(-(FILE_MAX - 1))]);
  }).current;

  return { courante, publier };
}

export function NouvelleDeTable({ nouvelle, view }: {
  nouvelle: Numerotee | undefined; view: PublicGameView;
}) {
  if (!nouvelle) return null;
  const order = view.players.map((p) => p.id);
  const nom = view.players.find((p) => p.id === nouvelle.joueur)?.name;

  return (
    <div key={nouvelle.n} className={`gc-nouvelle${nouvelle.alerte ? ' is-alerte' : ''}`} role="status">
      {nouvelle.joueur !== undefined && <Blason joueur={nouvelle.joueur} ordre={order} taille={30} />}
      <span>{nom !== undefined && <strong>{nomCourt(nom).nom}</strong>} {nouvelle.texte}</span>
    </div>
  );
}
