/**
 * Fin de partie.
 *
 * C'est ici que les objectifs secrets cessent d'en être, et c'est un moment
 * de jeu : chacun découvre ce que les autres poursuivaient depuis le début,
 * et pourquoi tel joueur s'obstinait à poser des routes.
 *
 * L'écran montre donc l'objectif de chacun, rempli ou non, plutôt qu'un
 * simple classement — un total sans explication ne se discute pas.
 *
 * Le classement se découvre du dernier au premier, comme on le lirait à voix
 * haute ; le vainqueur et sa couronne viennent après. Les places sont
 * réservées dès le départ : rien ne bouge, tout se remplit.
 */

import { type CSSProperties, useMemo, useState } from 'react';

import type { PublicGameView } from '@grandes-colonies/protocol';

import { Blason } from './Blason.jsx';
import { nomCourt } from './noms.js';
import { objectiveDescription, objectiveTitle } from './objectives.js';

export interface GameOverProps {
  readonly view: PublicGameView;
  readonly me: string;
}

/** Entre deux lignes révélées, en secondes. À douze, la liste prend deux secondes. */
const PAS = 0.17;

/** La couronne : deux rameaux qui poussent du nœud vers le haut. */
function Laurier() {
  // Neuf feuilles par rameau, posées sur un arc ; l'autre côté est un miroir.
  const feuilles = Array.from({ length: 9 }, (_, i) => {
    const angle = (98 + i * 17.5) * (Math.PI / 180);
    return {
      x: 100 + 80 * Math.cos(angle),
      y: 100 + 80 * Math.sin(angle),
      tour: 98 + i * 17.5 + 90,
      i,
    };
  });
  const rameau = (
    <>
      <path d="M100 180A80 80 0 0 1 49 38" pathLength={1} className="gc-couronne-tige" />
      {feuilles.map(({ x, y, tour, i }) => (
        <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tour.toFixed(1)})`}>
          <g className="gc-couronne-feuille" style={{ ['--i' as string]: i } as CSSProperties}>
            <path d="M0 0C5-9 15-13 25-10 21-1 11 4 0 0z" />
            <path d="M2 1C8 9 18 12 27 7 21 0 11-3 2 1z" />
          </g>
        </g>
      ))}
    </>
  );
  return (
    <svg className="gc-couronne" viewBox="0 0 200 200" aria-hidden="true">
      <g>{rameau}</g>
      <g transform="translate(200 0) scale(-1 1)">{rameau}</g>
      <path className="gc-couronne-noeud" d="M100 182l-9 12M100 182l9 12M95 182h10" />
    </svg>
  );
}

/**
 * Une pluie de feuilles, une seule.
 *
 * Trente feuilles, chacune tombe une fois et disparaît : l'écran reste
 * affiché longtemps pendant qu'on commente la partie, et une fête qui ne
 * s'arrête pas devient un papier peint.
 */
function Feuilles({ retard }: { retard: number }) {
  const feuilles = useMemo(() => Array.from({ length: 30 }, (_, i) => ({
    gauche: (i * 37 + 11) % 100,
    retard: retard + ((i * 53) % 30) / 11,
    duree: 4.5 + ((i * 29) % 20) / 8,
    derive: ((i * 71) % 160) - 80,
    tours: 200 + ((i * 97) % 400),
    taille: 13 + ((i * 31) % 12),
    or: i % 4 === 0,
  })), [retard]);

  return (
    <div className="gc-feuilles" aria-hidden="true">
      {feuilles.map((f, i) => (
        <svg
          key={i}
          viewBox="0 0 30 14"
          className={`gc-feuille${f.or ? ' is-or' : ''}`}
          style={{
            left: `${f.gauche}%`,
            width: f.taille,
            animationDelay: `${f.retard}s`,
            animationDuration: `${f.duree}s`,
            ['--derive' as string]: `${f.derive}px`,
            ['--tours' as string]: `${f.tours}deg`,
          } as CSSProperties}
        >
          <path d="M0 7C7-1 21-2 30 7 21 16 7 15 0 7z" fill="currentColor" />
          <path d="M3 7h22" stroke="rgba(20,14,10,.35)" strokeWidth="1" />
        </svg>
      ))}
    </div>
  );
}

export function GameOver({ view, me }: GameOverProps) {
  const order = view.players.map((p) => p.id);
  const nameOf = (id: string): string => nomCourt(view.players.find((p) => p.id === id)?.name ?? id).nom;
  const winner = view.winner ?? '';
  const total = view.standings.length;
  const gagnant = view.standings.find((row) => row.player === winner);
  const sacre = 0.35 + total * PAS;

  /** Le classement se range, pour revoir le plateau tel qu'il a fini. */
  const [range, setRange] = useState(false);
  /** Déjà révélé : on ne rejoue pas la cérémonie à qui revient lire une ligne. */
  const [vu, setVu] = useState(false);
  if (range) {
    return (
      <button className="gc-action gc-fin-retour" onClick={() => setRange(false)}>
        Revoir le classement
      </button>
    );
  }

  return (
    <div className="gc-modal-backdrop is-endgame" role="dialog" aria-modal="true" aria-label="Fin de partie">
      {!vu && <Feuilles retard={sacre} />}
      <div className={`gc-fin${vu ? ' is-vu' : ''}`} style={{ ['--sacre' as string]: `${sacre}s` }}>
        <header className="gc-fin-sacre">
          <div className="gc-fin-couronne">
            <Laurier />
            <Blason joueur={winner} ordre={order} taille={128} />
          </div>
          <h2>{winner === me ? 'Tu as gagné' : `${nameOf(winner)} l’emporte`}</h2>
          {gagnant && <p className="gc-fin-score">{gagnant.points} points</p>}
          <button className="gc-action gc-action-quiet" onClick={() => { setRange(true); setVu(true); }}>
            Voir le plateau
          </button>
          <p className="gc-fin-suite">L’hôte peut relancer une partie, chacun garde sa place.</p>
        </header>

        <ol className="gc-standings">
          {view.standings.map((row, rank) => (
            <li
              key={row.player}
              className={`gc-standing${row.player === winner ? ' is-winner' : ''}${row.player === me ? ' is-me' : ''}`}
              style={{ ['--d' as string]: `${0.25 + (total - 1 - rank) * PAS}s` }}
            >
              <span className="gc-rank">{rank + 1}</span>
              <Blason joueur={row.player} ordre={order} taille={34} />
              <span className="gc-standing-name">{row.player === me ? 'Toi' : nameOf(row.player)}</span>
              {row.objective ? (
                <span
                  className={`gc-standing-obj${row.objectiveDone ? ' is-fait' : ''}`}
                  title={objectiveDescription(row.objective)}
                >
                  <span>
                    <strong>{objectiveTitle(row.objective)}</strong>
                    <small>{objectiveDescription(row.objective)}</small>
                  </span>
                  <b>{row.objectiveDone ? '✓ +2' : 'manqué'}</b>
                </span>
              ) : <span className="gc-standing-obj" />}
              <span className="gc-standing-points">{row.points}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
