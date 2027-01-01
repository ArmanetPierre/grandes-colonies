/**
 * L'écran de table : le plateau et les joueurs, pour la pièce entière.
 *
 * Une fois la partie lancée, l'écran de l'hôte n'a plus rien à faire d'un QR
 * code. Il devient le plateau commun — celui qu'on regarde quand on cherche
 * qui mène, où en est le voleur, ou combien de cartes tient son voisin.
 *
 * **Ce qu'il ne montre pas, et pourquoi.** Le détail des mains n'est plus un
 * secret — la vue publique le porte désormais, ressource par ressource — mais
 * cet écran s'en tient au **nombre** de cartes. Ce n'est plus une question
 * d'étanchéité, c'est une question de place : la colonne des joueurs tient
 * douze lignes lisibles à trois mètres, et y ajouter sept quantités par
 * joueur les rendrait toutes illisibles. Qui veut le détail le lit sur son
 * propre écran, où il tient.
 *
 * Le plateau est dessiné en SVG plutôt qu'en tuiles texturées : à cette
 * taille et à trois mètres, un dessin franc vaut mieux qu'une image détaillée.
 *
 * **Rien ne bouge qui n'ait changé.** La page sonde le serveur toutes les
 * seconde et demie ; redessinée en entier à chaque fois, elle rejouerait ses
 * animations en boucle. Chaque morceau compare donc ce qu'il reçoit à ce
 * qu'il montre, et seule une vraie nouveauté — une colonie, un lancer, un
 * tour — a droit au mouvement.
 */

import { OBJECTIVES } from '@grandes-colonies/engine';
import { COULEURS_JOUEURS, EMBLEMES } from '@grandes-colonies/protocol';

/**
 * Ce qu'un port annonce, en deux lignes (§11).
 *
 * L'écran de table se lit à trois mètres : le taux en gros, la marchandise
 * en petit. Les trois ports à contrat ne se distinguent pas par leur taux —
 * il vaut deux comme celui d'un port spécialisé — mais par leur seconde
 * ligne, qui porte l'échange en toutes lettres.
 */
export const PORT_LABELS: Readonly<Record<string, { rate: string; goods: string }>> = {
  generic: { rate: '3:1', goods: 'Tout' },
  wood: { rate: '2:1', goods: 'Bois' },
  brick: { rate: '2:1', goods: 'Argile' },
  wool: { rate: '2:1', goods: 'Laine' },
  grain: { rate: '2:1', goods: 'Blé' },
  ore: { rate: '2:1', goods: 'Minerai' },
  merchant: { rate: '2:1', goods: 'Marchand' },
  mining: { rate: '2→1', goods: 'Minerai → Or' },
  commercial: { rate: '2→1', goods: 'Deux sortes' },
  // Le port royal ne commerce pas : il paie en Influence (§17). Son panneau
  // ne porte donc pas de taux — en afficher un ferait croire à un échange.
  royal: { rate: '👑', goods: 'Influence' },
};

/** Les ports à contrat du §11 : ils ne remisent pas le cours, ils s'y soustraient. */
export const CONTRACT_PORT_KINDS: readonly string[] = ['merchant', 'mining', 'commercial'];

/**
 * Les dessins du plateau, définis une fois et posés par référence.
 *
 * Chaque terrain laisse libre le disque central, où se pose son jeton : le
 * motif habille la couronne, il ne dispute jamais la place au chiffre.
 */
const TERRAINS: Readonly<Record<string, { haut: string; bas: string; motif: string }>> = {
  forest: {
    haut: '#5F8A4A', bas: '#37562C',
    motif: [[-13, -11, 1], [-5, -17, 1.1], [6, -16, 1], [14, -9, 1.05], [-16, 1, .95], [17, 3, .95],
      [-12, 12, 1.1], [13, 13, 1.1], [0, 19, 1]].map(([x, y, s]) =>
      `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-.7 2h1.4v3H-.7z" fill="#3B2818"/><path d="M0-6.5C2.6-3 3.2 0 2.4 3h-4.8C-3.2 0-2.6-3 0-6.5z" fill="#26421F"/><path d="M0-6.5C-2.6-3-3.2 0-2.4 3H0z" fill="#4C7539"/></g>`).join(''),
  },
  pasture: {
    haut: '#B3C876', bas: '#84A04E',
    motif: `<path d="M-21 5c5-3 9-3 13-1M8 18c4-2 8-2 11 0M6-18c3-2 7-2 10 0" stroke="#6C8840" stroke-width="1.1" fill="none" stroke-linecap="round"/>`
      + [[-13, -11, 1], [13, -7, -1], [-9, 15, -1], [12, 13, 1]].map(([x, y, s]) =>
        `<g transform="translate(${x} ${y}) scale(${s} 1)"><path d="M-2.5 2v2.5M2 2v2.5" stroke="#3A3226" stroke-width="1"/><ellipse rx="4.7" ry="3.3" fill="#F7F0DD"/><ellipse cx="4.8" cy="-1.4" rx="1.9" ry="1.7" fill="#3A3226"/></g>`).join(''),
  },
  field: {
    haut: '#F0CB60', bas: '#CF9A31',
    motif: [[-15, -8], [-9, -15], [0, -18], [9, -15], [15, -8], [-17, 3], [17, 3], [-13, 13], [13, 13], [-5, 18], [5, 18]]
      .map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M0 5V-3" stroke="#8F6114" stroke-width=".9"/><path d="M0-6.5c1.4 1.3 1.4 2.6 0 3.8-1.4-1.2-1.4-2.5 0-3.8zM-.2 0c-2-.2-2.8-1.3-2.8-2.9 1.8.2 2.7 1.2 2.8 2.9zM.2 0c2-.2 2.8-1.3 2.8-2.9C1.2-2.7.3-1.7.2 0z" fill="#9C6A17"/></g>`).join(''),
  },
  hills: {
    haut: '#D58052', bas: '#A04E26',
    motif: `<path d="M-22-6c4-8 11-8 15-1 4-8 11-8 15 0 3-5 9-6 14-1" stroke="#7E3817" stroke-width="1.3" fill="none"/><path d="M-20 10c4-6 9-6 12-1M8 9c3-5 8-5 12 1" stroke="#7E3817" stroke-width="1.3" fill="none"/>`
      + [[-7, 17], [0, 17], [7, 17], [-3.5, 13.5], [3.5, 13.5]].map(([x, y]) =>
        `<rect x="${Number(x) - 3.2}" y="${Number(y) - 1.5}" width="6.4" height="3" rx=".5" fill="#F0B089" stroke="#7E3817" stroke-width=".7"/>`).join(''),
  },
  mountain: {
    haut: '#B3B8C0', bas: '#767D89',
    motif: [[-11, -6, 1], [10, -8, 1.15], [-12, 15, .9], [12, 15, .95]].map(([x, y, s]) =>
      `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-8 4L0-9l8 13z" fill="#565D69"/><path d="M-8 4L0-9v13z" fill="#8D95A1"/><path d="M0-9l3 4.9L1.2-3 0-4.3-1.4-3-3-4.1z" fill="#FFF"/></g>`).join(''),
  },
  desert: {
    haut: '#F0E0B4', bas: '#D6BF87',
    motif: `<path d="M-21-5c6-5 11-5 17-1M5-14c5-3 9-2 12 1M-16 13c6-5 12-4 17 0M6 14c4-3 8-3 11-1M9 3c4-2 7-2 11 0" stroke="#B3985C" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
  },
  gold: {
    haut: '#8B6A35', bas: '#5E4420',
    motif: [[-13, -9, 1.1], [3, -17, .9], [14, -7, 1.1], [-16, 6, .8], [-8, 16, 1.1], [8, 16, .95], [17, 7, .8]].map(([x, y, s]) =>
      `<path transform="translate(${x} ${y}) scale(${s})" d="M-3.5 1L-1.5-3 2-3.2 4 .5 1.5 3-2 2.8z" fill="#F6C945" stroke="#8A6012" stroke-width=".8"/>`).join(''),
  },
  fish: {
    haut: '#7DB7C9', bas: '#4A879D',
    motif: [[-11, -11, 1], [11, -11, -1], [-11, 14, -1], [11, 14, 1]].map(([x, y, s]) =>
      `<path transform="translate(${x} ${y}) scale(${s} 1)" d="M-5.5 0c2.5-3.5 6-3.5 8.5-.6L6-3v6L3 .6C.5 3.5-3 3.5-5.5 0z" fill="#EAF6F7"/>`).join(''),
  },
  unexplored: {
    haut: '#8A8073', bas: '#5B5348',
    motif: `<path d="M-16-8c3-5 9-5 11-1 4-4 10-2 10 2M-4 15c3-4 8-4 10 0 3-3 8-1 8 2" stroke="#C9BFAE" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".7"/>`,
  },
};

/**
 * Les pièces, en silhouettes.
 *
 * Elles tiennent sur leur pied, au sommet de l'hexagone. Le corps prend la
 * couleur du joueur par `currentColor` ; le liseré clair puis le trait noir
 * la détachent de n'importe quel terrain.
 */
const PIECES: Readonly<Record<string, string>> = {
  settlement: '<path d="M-6.5 5V-1.5L0-7l6.5 5.5V5z"/><path class="ombre" d="M0-7l6.5 5.5V5H0z"/><path class="jour" d="M-1.6 5V1h3.2v4z"/>',
  city: '<path d="M-10 6.5V-1h6.5v-7.5L1.5-13 6.5-8.5V-3H10v9.5z"/><path class="ombre" d="M1.5-13l5 4.5V-3H10v9.5H1.5z"/><path class="jour" d="M-7.5 1.5h2v2.5h-2zM.3-6.5h2.4v3H.3zM.1 6.5V2.3h2.8v4.2z"/>',
  metropolis: '<path d="M-13 7.5V4.5h2V-3h-2v-2.5L0-13.5 13-5.5V-3h-2v7.5h2v3z"/><path class="ombre" d="M0-13.5l13 8V-3h-2v7.5h2v3H0z"/><path class="jour" d="M-8.5-3h2.3v7.5h-2.3zM-3.5-3h2.3v7.5h-2.3zM1.2-3h2.3v7.5H1.2zM6.2-3h2.3v7.5H6.2z"/>',
  monument: '<path d="M-7 7.5v-3h2.5L-2.5-9h5L4.5 4.5H7v3z"/><path class="ombre" d="M0-9h2.5L4.5 4.5H7v3H0z"/><circle class="jour" cy="-12" r="3"/>',
};

const DEFS =
  Object.entries(TERRAINS).map(([nom, t]) =>
    `<linearGradient id="g-${nom}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.haut}"/><stop offset="1" stop-color="${t.bas}"/></linearGradient>`
    + `<g id="m-${nom}">${t.motif}</g>`).join('')
  + Object.entries(PIECES).map(([nom, d]) => `<g id="p-${nom}">${d}</g>`).join('')
  // Le voleur : une silhouette encapuchonnée, noire comme sur les vases.
  + '<g id="p-voleur"><ellipse cy="8.5" rx="8" ry="2.5" fill="rgba(0,0,0,.4)"/><path d="M-7.5 8C-7.5 0-5-3-4-5.5-4.6-10-2.8-13 0-13S4.6-10 4-5.5C5-3 7.5 0 7.5 8z" fill="#17100D" stroke="#F5E8CC" stroke-width="1.3" stroke-linejoin="round"/><path d="M-2.5-7.5c1.5-1.5 3.5-1.5 5 0-.5 2-1.3 3-2.5 3s-2-1-2.5-3z" fill="#D9743A"/></g>';

/**
 * Le fragment de page — styles, structure et script.
 *
 * Rendu en chaîne plutôt qu'assemblé par un cadriciel : l'écran de l'hôte est
 * une page unique servie par le serveur de jeu, sans étape de construction.
 */
export function tableViewMarkup(): string {
  return `
  <section id="table" class="table" hidden>
    <!-- La mer derrière tout, et sa houle sur une couche à part : glissée par
         transformation, elle ne fait jamais repeindre le plateau. -->
    <div class="mer" aria-hidden="true"></div>

    <aside class="table-tour">
      <div class="table-frise" aria-hidden="true"></div>
      <div class="table-phase"><span id="t-cycle"></span><span id="t-phase"></span></div>

      <div class="table-actif" id="t-active"></div>
      <div class="table-associe" id="t-paired"></div>
      <div class="table-des" id="t-roll"></div>
      <!-- La piste barbare concerne toute la table d'un coup : elle vit avec
           le tour, et non sur une fiche de joueur. -->
      <div class="table-barb" id="t-barb"></div>

      <!-- Les gestes d'une soirée réelle : suspendre, rallonger, refaire. -->
      <div class="table-gestes">
        <button class="table-again" id="t-pause">Pause</button>
        <button class="table-again" id="t-extend">+30 s</button>
        <button class="table-again" id="t-again">Nouvelle partie</button>
        <button class="table-again" id="t-gm">Maître de jeu</button>
      </div>
    </aside>

    <div class="table-board">
      <svg id="t-svg" role="img" aria-label="Plateau">
        <defs>${DEFS}</defs>
        <g id="b-mer"></g><g id="b-terres"></g><g id="b-ports"></g><g id="b-routes"></g>
        <g id="b-jetons"></g><g id="b-ombres"></g><g id="b-pieces"></g><g id="b-voleurs"></g>
      </svg>
    </div>

    <aside class="table-players" id="t-players"></aside>

    <!-- Le panneau du §22 : pour le développement et les playtests. Il vit
         sur le port de l'hôte, que les joueurs ne connaissent pas. -->
    <div class="gm-panel" id="t-gm-panel" hidden>
      <div class="gm-row">
        <label>Joueur <select id="gm-who"></select></label>
        <label>Ressource <select id="gm-what">
          <option value="wood">Bois</option><option value="brick">Argile</option>
          <option value="wool">Laine</option><option value="grain">Blé</option>
          <option value="ore">Minerai</option><option value="gold">Or</option>
          <option value="fish">Poisson</option>
        </select></label>
        <label>Combien <input id="gm-many" type="number" value="1" min="1" max="20"></label>
        <button data-gm="grant">Donner</button>
        <button data-gm="take">Retirer</button>
      </div>
      <div class="gm-row">
        <label>Dés <input id="gm-a" type="number" value="3" min="1" max="6">
          <input id="gm-b" type="number" value="4" min="1" max="6"></label>
        <button data-gm="dice">Forcer le lancer</button>
        <button data-gm="barb1">Barbares +1</button>
        <button data-gm="barbNow">Invasion tout de suite</button>
        <button data-gm="win">Faire gagner</button>
      </div>
      <p class="gm-note" id="gm-note">Ces gestes ignorent la phase, le tour et les
        ressources. Ils sont journalisés : une partie truquée se rejoue truquée.</p>
    </div>

    <div class="table-annonce" id="t-annonce" aria-live="polite"></div>

    <!-- Le voile porte son propre bouton : il recouvre la page, donc aussi
         celui qui l'a ouvert. -->
    <div class="table-veil" id="t-veil" hidden>
      <span>Partie en pause</span>
      <button class="grand-bouton" id="t-resume">Reprendre</button>
    </div>

    <div class="table-fete" id="t-fete" hidden></div>
  </section>`;
}

export function tableViewStyles(): string {
  return `
  /* ── l'écran de table ────────────────────────────────────────────────
     Deux colonnes de vernis encadrent la mer. Le plateau est plus haut que
     large : lui laisser toute la hauteur vaut mieux qu'un bandeau au-dessus. */
  .table {
    position:fixed; inset:0; z-index:1; overflow:hidden;
    display:grid; grid-template-columns:clamp(250px,18vw,340px) minmax(0,1fr) clamp(330px,23vw,440px);
    background:radial-gradient(ellipse at 50% 45%, #2A6C8C 0%, #1B4F6D 45%, #0F3247 100%);
  }
  .table[hidden] { display:none; }
  .mer {
    position:absolute; inset:0 -160px 0 0; opacity:.5; pointer-events:none;
    background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='90'%3E%3Cg fill='none' stroke='%237FC0D6' stroke-width='1.4' stroke-linecap='round' opacity='.38'%3E%3Cpath d='M12 20q7-6 14 0t14 0M92 48q7-6 14 0t14 0M30 76q7-6 14 0t14 0'/%3E%3C/g%3E%3C/svg%3E");
    animation:houle 26s linear infinite;
  }
  @keyframes houle { to { transform:translateX(-160px); } }

  .table-tour, .table-players { position:relative; z-index:2; background:var(--gc-panneau-fond); }
  .table-tour {
    display:flex; flex-direction:column; align-items:center; text-align:center;
    padding:0 18px 16px; box-shadow:1px 0 0 rgba(227,176,75,.35), 8px 0 30px rgba(5,12,20,.45);
  }
  .table-frise {
    align-self:stretch; height:16px; margin:14px 0 12px;
    background:var(--gc-meandre) repeat-x center / 32px 16px;
  }
  .table-phase { display:grid; font-size:clamp(18px,1.4vw,26px); color:var(--gc-ink-soft); }
  .table-phase #t-phase { font-family:var(--gc-font-display); font-size:clamp(26px,2vw,38px); color:var(--gc-ink); }

  .table-actif { margin-top:clamp(10px,3vh,34px); display:grid; justify-items:center; gap:10px; }
  .table-actif .gc-blason { width:clamp(92px,15vh,160px); height:auto; filter:drop-shadow(0 6px 14px rgba(0,0,0,.5)); }
  .table-actif .gc-blason { animation:accroche .5s cubic-bezier(.2,1.35,.4,1); }
  .table-actif span { font-size:18px; color:var(--gc-ink-soft); line-height:1; }
  .table-actif b { font-family:var(--gc-font-display); font-weight:400; font-size:clamp(28px,2.3vw,42px); line-height:1.05; }
  .table-associe {
    min-height:30px; margin-top:12px; display:flex; align-items:center; gap:8px;
    font-size:clamp(17px,1.25vw,24px); color:var(--gc-ink-soft);
  }
  .table-associe b { color:var(--gc-ink); }

  .table-des { margin-top:auto; min-height:86px; display:flex; align-items:center; gap:12px; }
  .table-des svg { width:clamp(50px,4.2vw,76px); height:auto; filter:drop-shadow(0 5px 8px rgba(0,0,0,.45)); }
  .table-des b { font-size:clamp(46px,4vw,72px); font-weight:800; line-height:1; color:var(--gc-gold); min-width:1.15em; }
  .table-des.roule svg { animation:roule .3s ease-in-out infinite; }
  .table-des.roule svg + svg { animation-delay:.1s; }
  .table-des.roule b { opacity:0; }
  .table-des.pose b { animation:frappe .45s cubic-bezier(.2,1.35,.4,1); }
  @keyframes roule { 50% { transform:translateY(-12px) rotate(16deg); } }
  @keyframes frappe { from { transform:scale(2); opacity:0; } }

  /* ── les barbares ── une galère sur une ligne, et la table au bout. */
  .table-barb { align-self:stretch; margin:clamp(12px,3vh,30px) 0; font-size:clamp(16px,1.15vw,23px); color:var(--gc-ink-soft); }
  .barb-piste { position:relative; height:38px; margin:0 16px 4px; }
  .barb-piste::before {
    content:''; position:absolute; left:0; right:0; bottom:7px; height:3px; border-radius:2px;
    background:repeating-linear-gradient(90deg,var(--gc-line) 0 7px,transparent 7px 12px);
  }
  .barb-piste svg { position:absolute; bottom:5px; width:36px; height:36px; margin-left:-18px; transition:left .8s cubic-bezier(.25,.8,.3,1); }
  .barb-piste .barb-port { left:100%; width:26px; height:26px; margin-left:-9px; color:var(--gc-ink-soft); }
  .barb-etat b { color:var(--gc-ink); font-weight:800; }
  .table-barb.is-weak .barb-etat, .table-barb.is-weak .barb-etat b { color:var(--gc-danger); }

  .table-gestes { align-self:stretch; display:grid; grid-template-columns:1fr 1fr; gap:8px; }
  .table-again, .player-bot, .gm-row button, .ghost {
    font:700 15px/1.1 var(--gc-font-ui); cursor:pointer; padding:9px 8px 10px; border:none;
    border-radius:var(--gc-rayon-s); color:var(--gc-ink);
    background:linear-gradient(180deg,#4A362B,#3B2A21);
    box-shadow:inset 0 1px 0 rgba(255,236,204,.14), inset 0 0 0 1px rgba(203,176,138,.18), 0 3px 0 #1A110D;
    transition:filter .12s, transform .08s, box-shadow .08s;
  }
  .table-again:hover, .player-bot:hover, .gm-row button:hover, .ghost:hover { filter:brightness(1.18); }
  .table-again:active, .player-bot:active, .gm-row button:active, .ghost:active:not(:disabled) {
    transform:translateY(3px); box-shadow:inset 0 0 0 1px rgba(203,176,138,.18);
  }
  .table-again[hidden] { display:none; }
  /* Partie terminée : ce n'est plus une sortie de secours, c'est la suite. */
  .table-again.is-done { grid-column:1 / -1; }
  .table-again.is-done, .table-again.is-paused, .grand-bouton {
    color:var(--gc-accent-ink); background:linear-gradient(180deg,var(--gc-argile-vif),var(--gc-argile) 60%);
    box-shadow:inset 0 1px 0 rgba(255,236,204,.5), 0 3px 0 var(--gc-argile-cuit);
  }
  .grand-bouton {
    font:800 20px/1.1 var(--gc-font-ui); padding:14px 28px 15px; border:none; cursor:pointer;
    border-radius:var(--gc-rayon-s);
    box-shadow:inset 0 1px 0 rgba(255,236,204,.5), 0 4px 0 var(--gc-argile-cuit), 0 8px 20px rgba(5,8,12,.45);
    transition:filter .12s, transform .08s, box-shadow .08s;
  }
  .grand-bouton:hover:not(:disabled) { filter:brightness(1.08); }
  .grand-bouton:active:not(:disabled) { transform:translateY(4px); box-shadow:inset 0 1px 0 rgba(255,236,204,.3); }
  .grand-bouton:disabled { color:#A68C6C; background:rgba(255,236,204,.07); box-shadow:inset 0 0 0 1px rgba(203,176,138,.2); cursor:not-allowed; }
  .grand-bouton.calme { color:var(--gc-ink); background:linear-gradient(180deg,#4A362B,#3B2A21); box-shadow:inset 0 0 0 1px rgba(203,176,138,.25), 0 4px 0 #1A110D; }

  /* ── le plateau ── il tient dans l'écran sans défilement : personne ne va
     toucher la souris de l'hôte pour voir le bout de l'archipel. */
  .table-board { position:relative; z-index:1; min-width:0; min-height:0; padding:12px; }
  .table-board svg { display:block; width:100%; height:100%; font-family:var(--gc-font-ui); font-weight:800; }
  .piece { stroke:#120B08; stroke-width:1.1; stroke-linejoin:round; fill:currentColor; }
  .piece .contour { stroke:var(--gc-engobe); stroke-width:3.6; }
  .ombre { fill:rgba(18,8,4,.28); stroke:none; }
  .jour { fill:rgba(255,240,210,.88); stroke:none; }
  /* Une pièce nouvelle tombe de haut, et un cercle s'ouvre sous elle : c'est
     ce qui la fait remarquer du fond de la pièce. */
  .neuf { transform-box:fill-box; transform-origin:50% 100%; animation:tombe .7s cubic-bezier(.3,1.3,.5,1) both; }
  @keyframes tombe { 0% { transform:translateY(-46px) scale(1.9); opacity:0; } 35% { opacity:1; } }
  .halo { fill:none; stroke:var(--gc-gold); stroke-width:3; transform-box:fill-box; transform-origin:center; animation:halo 1.5s ease-out .35s 2 both; }
  @keyframes halo { 0% { transform:scale(.2); opacity:0; } 15% { opacity:1; } 100% { transform:scale(1); opacity:0; } }
  .route-neuve { stroke-dashoffset:0; animation:trace .6s ease-out both; }
  @keyframes trace { from { stroke-dashoffset:24; } }
  .voleur { transition:transform .9s cubic-bezier(.25,.8,.3,1); }
  /* Les jetons du nombre sorti se lèvent : on voit ce qui a produit. */
  .jeton { transform-box:fill-box; transform-origin:center; }
  .jeton.sorti { animation:sorti 1.1s cubic-bezier(.25,.8,.3,1) 2; }
  @keyframes sorti { 30% { transform:scale(1.55); } }
  .jeton.sorti circle:first-child { fill:#F6D486; }

  /* ── les joueurs ── */
  .table-players {
    display:grid; align-content:start; gap:6px; padding:10px 12px; min-height:0;
    grid-auto-rows:minmax(0,13vh);
    box-shadow:-1px 0 0 rgba(227,176,75,.35), -8px 0 30px rgba(5,12,20,.45);
  }
  .player-card {
    min-height:0; display:grid; grid-template-columns:auto minmax(0,1fr) auto; gap:0 12px; align-items:center;
    padding:4px 14px 4px 8px; border-radius:var(--gc-rayon); background:rgba(255,236,204,.055);
    transition:background .4s, color .4s;
  }
  .player-card .gc-blason { width:auto; height:clamp(38px,6vh,62px); }
  .player-card.is-paired { background:rgba(47,127,166,.34); }
  /* Le joueur actif se repère d'un coup d'œil depuis le fond de la pièce :
     toute sa ligne est en argile, la seule de la colonne. */
  .player-card.is-active { color:var(--gc-accent-ink); background:linear-gradient(180deg,var(--gc-argile-vif),var(--gc-argile)); box-shadow:0 4px 16px rgba(5,8,12,.5); }
  .player-card.is-away .gc-blason, .player-card.is-away .player-name { opacity:.45; }
  .player-corps { min-width:0; display:grid; gap:4px; }
  .player-name { font-size:clamp(18px,1.35vw,25px); font-weight:800; line-height:1.05; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .player-name i { font-style:normal; font-weight:500; font-size:.76em; opacity:.75; }
  .player-jauge { height:5px; border-radius:3px; background:rgba(0,0,0,.42); overflow:hidden; }
  .player-jauge span { display:block; height:100%; border-radius:3px; background:var(--gc-gold); transition:width .8s cubic-bezier(.25,.8,.3,1); }
  .is-active .player-jauge span { background:#FFF1D2; }
  .player-meta { display:flex; flex-wrap:wrap; gap:0 11px; max-height:2.5em; overflow:hidden; font-size:clamp(14px,.95vw,17px); line-height:1.25; color:var(--gc-ink-soft); }
  .player-meta > span { display:inline-flex; align-items:center; gap:4px; }
  .player-meta svg { width:1.05em; height:1.05em; }
  .is-active .player-meta { color:#3A1E0F; }
  .player-title, .stat.tient { color:var(--gc-gold); font-weight:700; }
  .is-active .player-title, .is-active .stat.tient { color:#6B2A08; font-weight:800; }
  .temple { --champ:transparent; }
  .table-players:not(.serre) .temple { display:none; }
  /* De dix à douze, une ligne de détail et une seule : la distinction se lit
     à l'or de son icône, et une alerte prend la place de ce qui peut
     attendre. Sur deux rangs, la seconde était coupée par la carte. */
  .serre .player-title, .serre .urgent .stat:not(.stat-cartes) { display:none; }
  .serre .player-meta { flex-wrap:nowrap; gap:9px; }
  .serre .player-card { column-gap:10px; padding-right:12px; }
  .serre .gc-blason { height:clamp(36px,5.4vh,62px); }
  .serre .player-score { min-width:0; }
  .player-warn { font-weight:800; color:var(--gc-danger); }
  .is-active .player-warn { color:#6B0F04; }
  .player-score { font-size:clamp(40px,3.5vw,62px); font-weight:800; line-height:.9; text-align:right; min-width:1.1em; }
  .player-score.mene { color:var(--gc-gold); }
  .is-active .player-score.mene { color:inherit; }
  .player-score.gagne { animation:frappe .6s cubic-bezier(.2,1.35,.4,1); }
  .player-bot { padding:2px 8px 3px; font-size:14px; box-shadow:inset 0 0 0 1px rgba(203,176,138,.3), 0 2px 0 #1A110D; }

  /* ── panneau du maître de jeu ── */
  .gm-panel {
    position:absolute; z-index:6; left:16px; bottom:118px; width:min(820px,calc(100vw - 32px));
    padding:16px 18px; font-size:15px; color:var(--gc-ink);
    background:var(--gc-panneau-fond); border-radius:var(--gc-rayon); box-shadow:var(--gc-panneau-filet);
  }
  .gm-panel[hidden] { display:none; }
  .gm-row { display:flex; flex-wrap:wrap; gap:10px 12px; align-items:center; margin-bottom:12px; }
  .gm-row label { display:flex; gap:6px; align-items:center; color:var(--gc-ink-soft); }
  .gm-row select, .gm-row input {
    font:inherit; color:var(--gc-ink); background:var(--gc-vernis-bas);
    border:1px solid var(--gc-line); border-radius:var(--gc-rayon-s); padding:5px 8px;
  }
  .gm-row input[type=number] { width:62px; }
  .gm-note { color:var(--gc-ink-soft); font-size:14px; line-height:1.35; }

  /* ── l'annonce du tour ── brève, en haut pour laisser voir les terres, et
     transparente au clic : elle annonce, elle n'interrompt pas. */
  .table-annonce { position:absolute; z-index:4; inset:0; display:grid; place-items:start center; padding-top:4vh; pointer-events:none; }
  .annonce {
    display:flex; align-items:center; gap:26px; padding:14px 44px 14px 16px;
    background:var(--gc-panneau-fond); box-shadow:var(--gc-panneau-filet); border-radius:90px;
    animation:annonce 2.1s both;
  }
  .annonce .gc-blason { width:104px; height:104px; }
  .annonce span { display:block; font-size:24px; color:var(--gc-ink-soft); line-height:1; }
  .annonce b { display:block; margin-top:6px; font-family:var(--gc-font-display); font-weight:400; font-size:58px; line-height:1; }
  @keyframes annonce {
    0% { opacity:0; transform:scale(.7); animation-timing-function:cubic-bezier(.2,1.35,.4,1); }
    18%, 80% { opacity:1; transform:none; }
    100% { opacity:0; transform:scale(.96); }
  }

  /*
   * Le voile de pause.
   *
   * Vu de trois mètres, un bouton qui change de couleur ne se remarque pas.
   * Il faut que la pièce entière comprenne d'un regard pourquoi plus rien ne
   * bouge, sans quoi chacun cherche la panne de son côté.
   */
  .table-veil {
    position:fixed; inset:0; z-index:8; display:grid; place-content:center; justify-items:center; gap:28px;
    background:rgba(15,10,8,.78);
    font-family:var(--gc-font-display); font-size:clamp(38px,6vw,88px); color:var(--gc-engobe);
  }
  /*
   * Le \`display\` ci-dessus l'emporte sur l'attribut \`hidden\`, qui n'est
   * qu'un \`display:none\` de la feuille du navigateur : sans cette règle, le
   * voile couvrait toute la partie, pause ou non.
   */
  .table-veil[hidden] { display:none; }

  /* ── la victoire ── */
  .table-fete {
    position:fixed; inset:0; z-index:7; overflow:auto; padding:24px;
    display:grid; grid-template-columns:auto minmax(0,520px); place-content:center; align-items:center; gap:30px clamp(30px,6vw,110px);
    background:radial-gradient(ellipse at 30% 50%, rgba(130,56,24,.92), rgba(21,14,11,.96) 62%);
  }
  .table-fete[hidden] { display:none; }
  .fete-heros { position:relative; z-index:1; display:grid; justify-items:center; text-align:center; gap:8px; }
  .fete-couronne { position:relative; width:clamp(230px,40vh,420px); aspect-ratio:1; display:grid; place-items:center; }
  .fete-couronne > svg:first-child { position:absolute; inset:0; width:100%; height:100%; }
  .fete-couronne .gc-blason { width:58%; height:auto; animation:accroche .8s cubic-bezier(.2,1.35,.4,1) both; }
  .feuille { transform-box:fill-box; transform-origin:50% 100%; animation:pousse .5s cubic-bezier(.2,1.35,.4,1) both; }
  @keyframes pousse { from { scale:0; } }
  .fete-heros h2 { font-family:var(--gc-font-display); font-weight:400; font-size:clamp(40px,5vw,84px); line-height:1; }
  .fete-heros p { font-size:clamp(20px,1.7vw,30px); color:var(--gc-gold); font-weight:700; }
  .fete-rangs { position:relative; z-index:1; list-style:none; display:grid; gap:5px; }
  .fete-rangs li {
    display:grid; grid-template-columns:1.4em auto minmax(0,1fr) auto; align-items:center; gap:12px;
    padding:6px 16px 6px 12px; border-radius:var(--gc-rayon); background:rgba(255,236,204,.08);
    font-size:20px; animation:rang .45s cubic-bezier(.25,.8,.3,1) both;
  }
  .fete-rangs li:first-child { background:var(--gc-gold); color:var(--gc-accent-ink); }
  @keyframes rang { from { opacity:0; transform:translateX(40px); } }
  .fete-rangs b { font-weight:800; line-height:1.1; display:block; }
  .fete-rangs small { font-size:15px; opacity:.85; }
  .fete-rangs strong { font-size:32px; font-weight:800; line-height:1; }
  .fete-gestes { position:relative; z-index:1; display:flex; flex-wrap:wrap; gap:14px; margin-top:18px; justify-content:center; }
  .petale { position:absolute; top:-30px; width:13px; height:26px; border-radius:100% 0; background:#8FA64E; animation:petale linear infinite both; }
  @keyframes petale { to { transform:translate(70px,112vh) rotate(620deg); } }

  @keyframes accroche { from { transform:translateY(-26px) scale(1.25) rotate(-10deg); opacity:0; } }

  @media (max-width:1000px) {
    body:has(#table:not([hidden])) { overflow:auto; }
    .table { position:relative; inset:auto; min-height:100vh; grid-template-columns:minmax(0,1fr); grid-auto-rows:auto; }
    .table-actif { margin-top:12px; }
    .table-des { margin-top:14px; }
    .table-actif .gc-blason { width:72px; }
    .table-board { height:min(78vh,125vw); }
    .table-players { grid-auto-rows:auto; }
    .player-card { padding-block:9px; }
    .gm-panel { position:relative; left:0; bottom:0; margin:10px auto; }
    .table-annonce, .table-veil { position:fixed; }
    .annonce { gap:14px; padding:14px 30px 14px 16px; }
    .annonce .gc-blason { width:72px; height:72px; }
    .annonce b { font-size:32px; }
    .table-fete { grid-template-columns:minmax(0,1fr); place-content:start stretch; }
  }

  @media (prefers-reduced-motion:reduce) {
    *, *::before, *::after {
      animation-duration:.01ms !important; animation-delay:0s !important;
      animation-iteration-count:1 !important; transition-duration:.01ms !important;
    }
    .mer, .petale { animation:none !important; }
    .petale { display:none; }
    /* L'annonce s'efface d'elle-même par le script : sans mouvement, elle
       doit rester lisible jusque-là. */
    .annonce { animation:none !important; }
  }`;
}

export function tableViewScript(): string {
  const objectifs = Object.fromEntries(
    Object.entries(OBJECTIVES).map(([id, o]) => [id, o.title]),
  );

  return `
  const COLORS = ${JSON.stringify(COULEURS_JOUEURS)};
  const EMBLEMES = ${JSON.stringify(EMBLEMES.map((e) => e.trace))};
  const TERRAIN_CONNU = ${JSON.stringify(Object.keys(TERRAINS))};
  const PIECE_CONNUE = ${JSON.stringify(Object.keys(PIECES))};
  const PORTS = ${JSON.stringify(PORT_LABELS)};
  const CONTRACTS = ${JSON.stringify(CONTRACT_PORT_KINDS)};
  const OBJECTIFS = ${JSON.stringify(objectifs)};
  const SIZE = 26;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]);

  /**
   * Écrit du HTML seulement s'il a changé.
   *
   * La page sonde le serveur en continu. Réécrire un fragment identique
   * relançait ses animations, perdait le focus et refermait les listes sous
   * la souris de l'hôte ; la comparaison coûte une égalité de chaînes.
   */
  function ecrire(el, html) {
    if (el.dernierHtml === html) return false;
    el.dernierHtml = html;
    el.innerHTML = html;
    return true;
  }

  /** Le bouclier d'un joueur, trait pour trait celui de son propre écran. */
  function blason(rang, taille) {
    const i = Math.max(0, rang) % COLORS.length;
    return '<svg class="gc-blason" width="' + taille + '" height="' + taille + '" viewBox="0 0 48 48" aria-hidden="true" style="--champ:' + COLORS[i] + '">'
      + '<circle cx="24" cy="24" r="23.5" fill="#1A110D"/><circle cx="24" cy="24" r="22.3" fill="#F5E8CC"/>'
      + '<circle cx="24" cy="24" r="19.6" fill="var(--champ)"/>'
      + '<path d="M4.4 24a19.6 19.6 0 0 1 39.2 0c-9-5.5-30.2-5.5-39.2 0z" fill="#fff" opacity=".13"/>'
      + '<g transform="translate(6.24 6.24) scale(1.11)" style="color:#F5E8CC">' + EMBLEMES[i] + '</g></svg>';
  }

  /** « Ariane (bâtisse) » : le caractère d'un bot se lit après son nom. */
  const nomSeul = (nom) => String(nom).replace(/ [(].*[)]$/, '');
  const nomRiche = (nom) => esc(nomSeul(nom)) + (nomSeul(nom) === String(nom) ? ''
    : ' <i>' + esc(String(nom).slice(nomSeul(nom).length + 2, -1)) + '</i>');

  const hexCenter = (id) => {
    const [q, r] = id.split(',').map(Number);
    return { x: SIZE * Math.sqrt(3) * (q + r / 2), y: SIZE * 1.5 * r };
  };
  /** Barycentre des hexagones nommés par une clé de sommet ou d'arête. */
  const centroid = (key) => {
    const pts = key.split('|').map(hexCenter);
    return {
      x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
      y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
    };
  };
  const hexPoints = (c, rayon) => Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 30);
    return (c.x + rayon * Math.cos(a)).toFixed(1) + ',' + (c.y + rayon * Math.sin(a)).toFixed(1);
  }).join(' ');

  /**
   * Le panneau d'un port, poussé vers l'eau que touche son sommet.
   *
   * Un sommet est le trio d'hexagones qui s'y rejoignent : il suffit de
   * regarder lesquels sont de la mer et de pousser le panneau dans leur
   * direction. Pousser « vers l'extérieur du plateau » marche sur une côte
   * convexe et enfonce le panneau sous la terre voisine dès que la côte
   * rentre — et un archipel n'est fait que de côtes qui rentrent.
   */
  const portAnchor = (vertex, seas) => {
    const c = centroid(vertex);
    const water = vertex.split('|').filter((id) => seas.has(id)).map(hexCenter);
    if (water.length === 0) return c;
    const mx = water.reduce((s, p) => s + p.x, 0) / water.length - c.x;
    const my = water.reduce((s, p) => s + p.y, 0) / water.length - c.y;
    const n = Math.hypot(mx, my) || 1;
    return { x: c.x + (mx / n) * SIZE, y: c.y + (my / n) * SIZE };
  };

  /** Largeur d'un panneau : « Minerai → Or » ne tient pas dans celle de « Blé ». */
  const large = (port) => ((PORTS[port.kind] || { goods: port.kind }).goods.length > 8 ? 62 : 48);

  /**
   * Écarte les panneaux qui se chevauchent.
   *
   * Deux ports voisins sur une même baie poussaient leurs panneaux au même
   * endroit, et l'un cachait le taux de l'autre. Chaque paire s'écarte du
   * côté où il manque le moins de place ; le ponton, lui, mène toujours au
   * bon sommet.
   */
  function ecarter(panneaux) {
    const H = 28;
    for (let passe = 0; passe < 12; passe++) {
      let bouge = false;
      for (let i = 0; i < panneaux.length; i++) {
        for (let j = i + 1; j < panneaux.length; j++) {
          const a = panneaux[i], b = panneaux[j];
          const ox = (large(a.port) + large(b.port)) / 2 + 3 - Math.abs(a.x - b.x), oy = H - Math.abs(a.y - b.y);
          if (ox <= 0 || oy <= 0) continue;
          bouge = true;
          const axe = ox < oy ? 'x' : 'y';
          const pas = (Math.min(ox, oy) / 2 + .1) * (a[axe] <= b[axe] ? -1 : 1);
          a[axe] += pas; b[axe] -= pas;
        }
      }
      if (!bouge) break;
    }
    return panneaux;
  }

  /** Les points d'un jeton : autant que de façons de sortir son nombre. */
  function pointsJeton(valeur) {
    const n = 6 - Math.abs(7 - valeur);
    let out = '';
    for (let i = 0; i < n; i++) {
      out += '<circle cx="' + ((i - (n - 1) / 2) * 2.7).toFixed(2) + '" cy="6.6" r=".95"/>';
    }
    return out;
  }

  // ── le plateau ──────────────────────────────────────────────────────

  /** Ce que le plateau montre déjà, pièce par pièce. */
  let plateau = { terres: '', ports: '', pieces: new Map(), routes: new Map(), voleurs: [], vu: false };

  /** Ajoute un élément SVG : \`innerHTML\` seul réécrirait tous ses voisins. */
  function ajouter(groupe, html) {
    groupe.insertAdjacentHTML('beforeend', html);
    return groupe.lastElementChild;
  }

  function drawBoard(view) {
    const order = view.players.map((p) => p.id);
    const couleur = (id) => COLORS[Math.max(0, order.indexOf(id)) % COLORS.length];
    const terres = view.hexes.filter((h) => h.terrain !== 'sea');
    const seas = new Set(view.hexes.filter((h) => h.terrain === 'sea').map((h) => h.id));

    // Les terres ne changent qu'avec une exploration ou une nouvelle partie.
    const signature = terres.map((h) => h.id + h.terrain + (h.token ?? '')).join(';')
      + '#' + (view.ports || []).map((p) => p.vertex + p.kind).join(';');
    if (signature !== plateau.terres) {
      // Un autre plateau : les pièces d'avant n'ont plus où se tenir.
      const memes = plateau.terres !== '' && view.cycle >= (plateau.cycle || 0);
      plateau.terres = signature;
      if (!memes) {
        for (const g of ['b-routes', 'b-pieces', 'b-voleurs']) $(g).innerHTML = '';
        plateau.pieces.clear(); plateau.routes.clear(); plateau.voleurs = []; plateau.vu = false;
      }
      dessinerTerres(view, terres, seas);
    }
    plateau.cycle = view.cycle;

    /* Le voleur : une silhouette par tuile bloquée, qui glisse de l'une à
       l'autre au lieu de disparaître ici et de naître là-bas. */
    const bloquees = view.hexes.filter((h) => h.blocked);
    while (plateau.voleurs.length > bloquees.length) plateau.voleurs.pop().remove();
    bloquees.forEach((h, i) => {
      const c = hexCenter(h.id);
      plateau.voleurs[i] ??= ajouter($('b-voleurs'),
        '<g class="voleur"><use href="#p-voleur" transform="translate(11 3) scale(1.15)"/></g>');
      plateau.voleurs[i].style.transform = 'translate(' + c.x.toFixed(1) + 'px,' + c.y.toFixed(1) + 'px)';
    });
    // L'ombre va sous les pièces, la silhouette au-dessus : une ville voisine
    // cachait le voleur, et c'est lui qu'on cherche.
    ecrire($('b-ombres'), bloquees.map((h) =>
      '<polygon points="' + hexPoints(hexCenter(h.id), SIZE * .93) + '" fill="rgba(20,10,8,.5)"/>').join(''));

    const routes = new Set();
    for (const road of view.roads) {
      routes.add(road.edge);
      if (plateau.routes.has(road.edge)) continue;
      const m = centroid(road.edge);
      const [a, b] = road.edge.split('|').map(hexCenter);
      const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 90;
      const mer = road.kind === 'maritime';
      const neuve = plateau.vu ? ' class="route-neuve" stroke-dasharray="24"' : '';
      // Une voie maritime se lit à son pointillé, pas à sa couleur : celle-ci
      // appartient au joueur.
      plateau.routes.set(road.edge, ajouter($('b-routes'),
        '<g transform="translate(' + m.x.toFixed(1) + ' ' + m.y.toFixed(1) + ') rotate(' + angle.toFixed(1) + ')" fill="none" stroke-linecap="round">'
        + '<path d="M-9.5 0h19" stroke="#120B08" stroke-width="8.6"/><path d="M-9.5 0h19" stroke="#F5E8CC" stroke-width="6.8"/>'
        + '<path d="M-9.5 0h19" stroke="' + couleur(road.owner) + '" stroke-width="4.8"'
        + (mer ? ' stroke-dasharray="3 6.4"' : neuve) + '/></g>'));
    }
    for (const [cle, el] of plateau.routes) if (!routes.has(cle)) { el.remove(); plateau.routes.delete(cle); }

    const pieces = new Set();
    for (const b of view.buildings) {
      pieces.add(b.vertex);
      const genre = PIECE_CONNUE.includes(b.kind) ? b.kind : 'settlement';
      const posee = plateau.pieces.get(b.vertex);
      if (posee && posee.genre === genre) continue;
      if (posee) posee.el.remove();
      const c = centroid(b.vertex);
      plateau.pieces.set(b.vertex, { genre, el: ajouter($('b-pieces'),
        '<g transform="translate(' + c.x.toFixed(1) + ' ' + c.y.toFixed(1) + ')">'
        + (plateau.vu ? '<circle class="halo" r="34"/>' : '')
        + '<g class="piece' + (plateau.vu ? ' neuf' : '') + '" style="color:' + couleur(b.owner) + '">'
        + '<g transform="scale(1.3)"><use class="contour" href="#p-' + genre + '"/><use href="#p-' + genre + '"/></g></g></g>') });
    }
    for (const [cle, p] of plateau.pieces) if (!pieces.has(cle)) { p.el.remove(); plateau.pieces.delete(cle); }

    plateau.vu = true;
  }

  function dessinerTerres(view, terres, seas) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const couvrir = (x, y, dx, dy) => {
      minX = Math.min(minX, x - dx); maxX = Math.max(maxX, x + dx);
      minY = Math.min(minY, y - dy); maxY = Math.max(maxY, y + dy);
    };

    // Trois passes pour la côte : le haut-fond, l'écume, la plage. Tracées
    // pour toutes les terres avant les tuiles, elles se fondent entre elles.
    const contour = terres.map((h) => '<polygon points="' + hexPoints(hexCenter(h.id), SIZE) + '"/>').join('');
    $('b-mer').innerHTML =
      '<g fill="#58A9BF" stroke="#58A9BF" stroke-width="22" stroke-linejoin="round" opacity=".34">' + contour + '</g>'
      + '<g fill="#BFE3E4" stroke="#BFE3E4" stroke-width="11" stroke-linejoin="round" opacity=".55">' + contour + '</g>'
      + '<g fill="#EBD6A2" stroke="#EBD6A2" stroke-width="6.5" stroke-linejoin="round">' + contour + '</g>';

    const tuiles = [], jetons = [];
    for (const hex of terres) {
      const c = hexCenter(hex.id);
      couvrir(c.x, c.y, SIZE + 8, SIZE + 8);
      const t = TERRAIN_CONNU.includes(hex.terrain) ? hex.terrain : 'unexplored';
      // Un miroir sur deux : la même forêt répétée à l'identique se verrait.
      const miroir = (Number(hex.id.split(',')[0]) + 50) % 2 ? ' scale(-1 1)' : '';
      const ou = 'translate(' + c.x.toFixed(1) + ' ' + c.y.toFixed(1) + ')';
      tuiles.push('<polygon points="' + hexPoints(c, SIZE * .965) + '" fill="url(#g-' + t + ')" stroke="rgba(40,24,12,.5)" stroke-width=".8"/>'
        + '<use href="#m-' + t + '" transform="' + ou + miroir + '"/>');
      if (hex.token !== undefined && hex.token !== null) {
        const teinte = hex.token === 6 || hex.token === 8 ? '#B02A12' : '#1E120C';
        jetons.push('<g transform="' + ou + '"><g class="jeton" data-jeton="' + hex.token + '">'
          + '<circle r="10.8" fill="#F8EED6" stroke="#2A1A12" stroke-width="1.1"/>'
          + '<g fill="' + teinte + '"><text y="3" text-anchor="middle" font-size="14">' + hex.token + '</text>'
          + pointsJeton(hex.token) + '</g></g></g>');
      }
    }
    $('b-terres').innerHTML = tuiles.join('');
    $('b-jetons').innerHTML = jetons.join('');

    /*
     * Les ports, sur l'eau qui borde leur sommet.
     *
     * Ce sont des positions de course : on ne négocie pas de la même façon
     * selon qui tient le port marchand, et c'est ici que la table le lit.
     * Leur couche passe sous celle des pièces, pour qu'une colonie posée sur
     * un port reste au-dessus de lui.
     */
    const parts = [];
    const panneaux = ecarter((view.ports || []).map((port) => ({ port, ...portAnchor(port.vertex, seas) })));
    for (const a of panneaux) {
      const port = a.port;
      const sign = PORTS[port.kind] || { rate: '2:1', goods: port.kind };
      const v = centroid(port.vertex);
      couvrir(a.x, a.y, large(port) / 2 + 3, 15);
      // Les ports à contrat sont en argile : il n'y en a qu'un de chaque sur
      // le plateau, et leur taux seul ne les distingue pas.
      const rare = CONTRACTS.indexOf(port.kind) >= 0;
      parts.push('<path d="M' + v.x.toFixed(1) + ' ' + v.y.toFixed(1) + 'L' + a.x.toFixed(1) + ' ' + a.y.toFixed(1)
        + '" stroke="#4A2F1C" stroke-width="5"/><path d="M' + v.x.toFixed(1) + ' ' + v.y.toFixed(1) + 'L' + a.x.toFixed(1) + ' ' + a.y.toFixed(1)
        + '" stroke="#B98A55" stroke-width="2.6" stroke-dasharray="1.6 1.2"/>');
      parts.push('<g transform="translate(' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) + ')" text-anchor="middle">'
        + '<rect x="' + -large(port) / 2 + '" y="-12.5" width="' + large(port) + '" height="25" rx="4" fill="' + (rare ? '#D9743A' : '#211713') + '" stroke="#F5E8CC" stroke-width="1.2"/>'
        + '<g fill="' + (rare ? '#1E120C' : '#F5E8CC') + '"><text y="-.8" font-size="12.5">' + esc(sign.rate) + '</text>'
        + '<text y="9" font-size="9.5">' + esc(sign.goods) + '</text></g></g>');
    }
    $('b-ports').innerHTML = parts.join('');

    for (const road of view.roads) { const m = centroid(road.edge); couvrir(m.x, m.y, 16, 16); }
    $('t-svg').setAttribute('viewBox', [minX, minY, maxX - minX, maxY - minY].map((n) => n.toFixed(1)).join(' '));
  }

  // ── les joueurs ─────────────────────────────────────────────────────

  const PHASES = {
    setup:'Mise en place', production:'Production', activeTurn:'Tour',
    freeTrade:'Commerce libre', ended:'Partie terminée',
  };

  const icone = (d) => '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' + d + '</svg>';
  const ICONES = {
    cartes: icone('<path d="M2.2 4.6l5-1.9 3.5 9.3-5 1.9z" opacity=".55"/><rect x="6.8" y="2.8" width="6.2" height="10" rx="1"/>'),
    dev: icone('<path d="M4 1.5h8a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zm4 3.2L5.5 8 8 11.3 10.5 8z" fill-rule="evenodd"/>'),
    chevaliers: icone('<path d="M12.5 1.5h2v2L8.3 9.7l1.5 1.5-1.3 1.3-1.7-1.7-2.8 2.8-1.6-1.6 2.8-2.8-1.7-1.7 1.3-1.3 1.5 1.5z"/>'),
    routes: icone('<path d="M4.5 2h2.7L5.5 14h-4zM8.8 2h2.7l3 12h-4z"/>'),
  };

  /** Les points montrés au passage précédent, pour ne fêter que les gains. */
  const points = new Map();

  function carteJoueur(p, rang, view, perdu, meneur) {
    const titres = [];
    if (view.longestRouteHolder === p.id) titres.push('Plus long réseau');
    if (view.largestArmyHolder === p.id) titres.push('Plus grande armée');
    if (p.hasMonument) titres.push('Monument');
    const stat = (quoi, n, mot, tient) => '<span class="stat stat-' + quoi + (tient ? ' tient' : '') + '" title="' + n + ' ' + mot + '">'
      + ICONES[quoi] + n + '</span>';
    const urgent = p.mustDiscard > 0 || !p.connected || perdu;
    const part = Math.min(100, Math.round(100 * p.publicPoints / (view.victoryTarget || 15)));

    return blason(rang, 56)
      + '<div class="player-corps"><div class="player-name">' + nomRiche(p.name) + '</div>'
      + '<div class="player-jauge"><span style="width:' + part + '%"></span></div>'
      + '<div class="player-meta' + (urgent ? ' urgent' : '') + '">'
      + (p.mustDiscard > 0 ? '<span class="player-warn">défausse ' + p.mustDiscard + '</span>' : '')
      + (p.connected ? '' : '<span>absent</span>')
      + (perdu ? '<button class="player-bot" data-seat="' + esc(p.id) + '">Confier à un bot</button>' : '')
      + stat('cartes', p.handSize, 'cartes en main') + stat('dev', p.devCardCount, 'cartes développement')
      + stat('chevaliers', p.knightsPlayed, 'chevaliers joués', view.largestArmyHolder === p.id) + stat('routes', p.roadsLeft, 'routes en réserve', view.longestRouteHolder === p.id)
      + (p.hasMonument ? '<span class="stat tient temple" title="Monument"><svg viewBox="0 0 32 32" aria-hidden="true">' + EMBLEMES[10] + '</svg></span>' : '')
      + titres.map((t) => '<span class="player-title">' + t + '</span>').join('')
      + '</div></div>'
      + '<div class="player-score' + (meneur ? ' mene' : '') + '" title="points">' + p.publicPoints + '</div>';
  }

  function drawPlayers(view, seats) {
    const liste = $('t-players');
    // Un siège abandonné depuis deux tours de table : la partie l'attend en
    // vain, cycle après cycle, et rien ne le signalait à l'hôte.
    const perdus = new Set((seats || []).filter((s) => s.abandoned).map((s) => s.playerId));
    const tous = view.players.map((p) => p.publicPoints);
    const max = Math.max(...tous);
    const course = max > Math.min(...tous);

    liste.classList.toggle('serre', view.players.length > 9);
    ecrire(liste, view.players.map((p) => '<div class="player-card" data-joueur="' + esc(p.id) + '"></div>').join(''));
    view.players.forEach((p, rang) => {
      const carte = liste.children[rang];
      carte.className = 'player-card' + (p.role === 'active' ? ' is-active' : '')
        + (p.role === 'paired' ? ' is-paired' : '') + (p.connected ? '' : ' is-away');
      const jauge = carte.querySelector('.player-jauge span');
      const avant = jauge ? jauge.style.width : '';
      const neuf = ecrire(carte, carteJoueur(p, rang, view, perdus.has(p.id), course && p.publicPoints === max));
      const vus = points.get(p.id);
      points.set(p.id, p.publicPoints);
      if (!neuf) return;
      // La carte vient d'être réécrite : la jauge repart d'où elle était,
      // sans quoi elle sauterait à sa nouvelle longueur.
      const nouvelle = carte.querySelector('.player-jauge span');
      const cible = nouvelle.style.width;
      if (avant !== '' && avant !== cible) {
        nouvelle.style.width = avant;
        nouvelle.getBoundingClientRect();
        nouvelle.style.width = cible;
      }
      if (vus !== undefined && p.publicPoints > vus) carte.querySelector('.player-score').classList.add('gagne');
    });
  }

  // ── le tour, les dés, les barbares ──────────────────────────────────

  const PIPS = {
    1:[[6,6]], 2:[[3.5,3.5],[8.5,8.5]], 3:[[3.3,3.3],[6,6],[8.7,8.7]],
    4:[[3.5,3.5],[8.5,3.5],[3.5,8.5],[8.5,8.5]], 5:[[3.3,3.3],[8.7,3.3],[6,6],[3.3,8.7],[8.7,8.7]],
    6:[[3.5,3],[8.5,3],[3.5,6],[8.5,6],[3.5,9],[8.5,9]],
  };
  const de = (n) => '<svg viewBox="0 0 12 12" role="img" aria-label="dé ' + n + '"><rect x=".3" y=".3" width="11.4" height="11.4" rx="2.4" fill="#F8EED6" stroke="#120B08" stroke-width=".5"/>'
    + PIPS[n].map((p) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.15" fill="#A84A1F"/>').join('') + '</svg>';

  let dernierLancer;
  let roulement = 0;

  /**
   * Le lancer, rejoué une fois.
   *
   * La clé porte le cycle et le joueur, pas seulement les deux nombres : deux
   * 4 et 3 de suite sont deux lancers. Entre deux, le serveur efface le
   * résultat ; l'écran le garde, puisque c'est lui qu'on vient y relire.
   */
  function montrerLancer(view) {
    const r = view.lastRoll;
    if (!r) return;
    const cle = [view.cycle, view.activePlayer, r.a, r.b].join('-');
    if (cle === dernierLancer) return;
    const premier = dernierLancer === undefined;
    dernierLancer = cle;
    const zone = $('t-roll');
    const montrer = (a, b) => { ecrire(zone, de(a) + de(b) + '<b>' + r.total + '</b>'); };
    clearInterval(roulement);
    if (premier) { montrer(r.a, r.b); return; }

    zone.classList.remove('pose');
    zone.classList.add('roule');
    const hasard = () => 1 + Math.floor(Math.random() * 6);
    let tours = 0;
    montrer(r.a, r.b);
    const faces = zone.querySelectorAll('svg');
    roulement = setInterval(() => {
      if (++tours < 9) {
        // Seuls les points changent : remplacer le dé relancerait son saut.
        faces.forEach((f) => { f.innerHTML = new DOMParser().parseFromString(de(hasard()), 'text/html').querySelector('svg').innerHTML; });
        return;
      }
      clearInterval(roulement);
      zone.dernierHtml = undefined;
      montrer(r.a, r.b);
      zone.classList.remove('roule');
      zone.classList.add('pose');
      document.querySelectorAll('[data-jeton="' + r.total + '"]').forEach((j) => {
        j.classList.add('sorti');
        setTimeout(() => j.classList.remove('sorti'), 2300);
      });
    }, 90);
  }

  let dernierActif;
  let finAnnonce = 0;

  function montrerTour(view) {
    const rangDe = (id) => view.players.findIndex((p) => p.id === id);
    const actif = view.players[rangDe(view.activePlayer)];
    const associe = view.players[rangDe(view.pairedPlayer)];

    ecrire($('t-active'), actif
      ? blason(rangDe(actif.id), 140) + '<span>Au tour de</span><b>' + esc(nomSeul(actif.name)) + '</b>'
      : '');
    ecrire($('t-paired'), associe
      ? blason(rangDe(associe.id), 26) + '<span>avec <b>' + esc(nomSeul(associe.name)) + '</b></span>' : '');

    const avant = dernierActif;
    dernierActif = view.activePlayer;
    if (!actif || avant === undefined || avant === actif.id || view.winner || view.paused) return;
    ecrire($('t-annonce'), '<div class="annonce">' + blason(rangDe(actif.id), 128)
      + '<div><span>Au tour de</span><b>' + esc(nomSeul(actif.name)) + '</b></div></div>');
    clearTimeout(finAnnonce);
    finAnnonce = setTimeout(() => ecrire($('t-annonce'), ''), 2100);
  }

  /** Cases restantes avant l'invasion, d'après la dernière vue reçue. */
  let derniereBarb = null;
  function resteBarbares() {
    if (!derniereBarb) return 1;
    return Math.max(1, derniereBarb.trackLength - derniereBarb.progress);
  }

  /*
   * La menace, et ce qu'elle coûterait maintenant.
   *
   * On affiche la défense face à la force plutôt que la seule position sur la
   * piste : savoir que les barbares approchent n'aide pas si l'on ignore si
   * la table tiendra. C'est ce rapport qui décide un joueur à sortir un
   * chevalier plutôt qu'à le garder pour la puissance militaire.
   */
  function montrerBarbares(b) {
    derniereBarb = b || null;
    if (!b) return;
    const zone = $('t-barb');
    if (!zone.querySelector('.barb-piste')) {
      zone.innerHTML = '<div class="barb-piste"><svg class="barb-port" viewBox="0 0 32 32">' + EMBLEMES[10]
        + '</svg><svg class="barb-nef" viewBox="0 0 32 32" style="color:#EE9257;--champ:#211713">' + EMBLEMES[6] + '</svg></div>'
        + '<div class="barb-etat"></div>';
    }
    zone.classList.toggle('is-weak', b.defence < b.strength);
    zone.querySelector('.barb-nef').style.left = Math.round(88 * b.progress / b.trackLength) + '%';
    const reste = b.trackLength - b.progress;
    ecrire(zone.querySelector('.barb-etat'),
      'Barbares à <b>' + reste + '</b> case' + (reste > 1 ? 's' : '') + '<br>'
      + (b.defence < b.strength ? 'À découvert : ' : 'Défense ') + '<b>' + b.defence + '</b> contre <b>' + b.strength + '</b>');
  }

  // ── la victoire ─────────────────────────────────────────────────────

  /** Deux rameaux de laurier, feuille à feuille, du nœud vers la pointe. */
  function couronne() {
    let out = '';
    for (const cote of [-1, 1]) {
      for (let i = 0; i < 13; i++) {
        const a = Math.PI / 2 + cote * (.16 + i * .205);
        const x = 100 + 80 * Math.cos(a), y = 100 + 80 * Math.sin(a);
        const cap = a * 180 / Math.PI + (cote > 0 ? 180 : 0);
        for (const ecart of [-34, 34]) {
          out += '<g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + (cap + ecart).toFixed(0) + ')">'
            + '<path class="feuille" style="animation-delay:' + (200 + i * 60) + 'ms" d="M0 0C-7-6-6-17 0-25 6-17 7-6 0 0z" fill="'
            + (ecart > 0 ? '#E3B04B' : '#B98428') + '" stroke="#5E3D0C" stroke-width=".7"/></g>';
        }
      }
    }
    return '<svg viewBox="0 0 200 200" aria-hidden="true">' + out + '</svg>';
  }

  /** L'hôte a refermé la fête pour revoir le plateau. */
  let feteFermee = false;

  function montrerFete(view) {
    const zone = $('t-fete');
    if (!view.winner) { feteFermee = false; zone.hidden = true; ecrire(zone, ''); return; }
    const rangDe = (id) => view.players.findIndex((p) => p.id === id);
    const gagnant = view.players[rangDe(view.winner)];
    const classement = view.standings || [];
    const score = classement.find((s) => s.player === view.winner);
    // Le vainqueur ouvre la liste même si un objectif secret met un autre
    // joueur à égalité, ou devant : c'est lui qui a atteint le but.
    const ordonne = classement.filter((s) => s.player === view.winner)
      .concat(classement.filter((s) => s.player !== view.winner));
    const petales = Array.from({ length: 16 }, (_, i) =>
      '<i class="petale" style="left:' + ((i * 37) % 100) + '%;animation-duration:' + (7 + (i * 5) % 6)
      + 's;animation-delay:-' + ((i * 13) % 11) + 's;opacity:' + (.35 + (i % 4) * .15) + '"></i>').join('');

    ecrire(zone, petales
      + '<div class="fete-heros"><div class="fete-couronne">' + couronne() + blason(rangDe(view.winner), 200) + '</div>'
      + '<h2>' + esc(nomSeul(gagnant ? gagnant.name : '')) + '</h2>'
      + '<p>' + (score ? 'l’emporte avec ' + score.points + ' points' : 'l’emporte') + '</p>'
      + '<div class="fete-gestes"><button class="grand-bouton" data-fete="refaire">Nouvelle partie</button>'
      + '<button class="grand-bouton calme" data-fete="plateau">Voir le plateau</button></div></div>'
      + '<ol class="fete-rangs">' + ordonne.map((s, i) => {
        const p = view.players[rangDe(s.player)];
        return '<li style="animation-delay:' + (500 + i * 90) + 'ms"><span>' + (i + 1) + '</span>' + blason(rangDe(s.player), 42)
          + '<span><b>' + esc(nomSeul(p ? p.name : s.player)) + '</b>'
          + (s.objective ? '<small>' + esc(OBJECTIFS[s.objective] || s.objective)
            + (s.objectiveDone ? ', objectif atteint' : ', objectif manqué') + '</small>' : '')
          + '</span><strong>' + s.points + '</strong></li>';
      }).join('') + '</ol>');
    zone.hidden = feteFermee;
  }

  // ── le sondage ──────────────────────────────────────────────────────

  async function refreshTable() {
    try {
      const [view, seats] = await Promise.all([
        (await fetch('/api/view')).json(),
        (await fetch('/api/seats')).json(),
      ]);
      // Avant le lancement, l'écran sert à faire entrer les joueurs ; après,
      // à suivre la partie. Le basculement est automatique.
      $('join-panel').hidden = view.started;
      $('table').hidden = !view.started;
      if (!view.started) {
        // La prochaine partie repart de rien : son premier tour, son premier
        // lancer et ses points ne se comparent pas à ceux de la précédente.
        dernierActif = undefined; dernierLancer = undefined; points.clear();
        plateau.terres = '';
        ecrire($('t-roll'), '');
        montrerFete({});
        return;
      }

      $('t-cycle').textContent = 'Cycle ' + view.cycle;
      $('t-phase').textContent = PHASES[view.phase] || view.phase;

      const again = $('t-again');
      again.classList.toggle('is-done', Boolean(view.winner));
      again.textContent = view.winner ? 'Nouvelle partie' : 'Abandonner';
      again.title = view.winner ? '' : 'Abandonner cette partie et revenir aux réglages';

      // La pause n'a plus lieu d'être une fois la partie gagnée : il ne reste
      // rien à suspendre, et les deux boutons n'y mèneraient qu'à confusion.
      const pause = $('t-pause');
      const extend = $('t-extend');
      pause.hidden = Boolean(view.winner);
      extend.hidden = Boolean(view.winner) || view.paused;
      pause.textContent = view.paused ? 'Reprendre' : 'Pause';
      pause.classList.toggle('is-paused', Boolean(view.paused));
      $('t-veil').hidden = !view.paused || Boolean(view.winner);

      // La liste des joueurs du panneau suit la table : un siège renommé ou
      // un effectif changé s'y reflète sans recharger la page.
      const who = $('gm-who');
      const garde = who.value;
      if (ecrire(who, view.players
        .map((p) => '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>').join('')) && garde) who.value = garde;

      drawBoard(view);
      drawPlayers(view, seats);
      montrerTour(view);
      montrerLancer(view);
      montrerBarbares(view.barbarians);
      montrerFete(view);
    } catch { /* le serveur redémarre : on réessaiera */ }
  }

  // ── les gestes de l'hôte ────────────────────────────────────────────

  const poster = (chemin, corps) => fetch(chemin, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corps || {}),
  });

  /*
   * Une partie en cours ne se jette pas par mégarde.
   *
   * Terminée, la confirmation n'aurait aucun sens — il n'y a plus rien à
   * perdre et c'est le geste qu'on attend.
   */
  async function refaire() {
    const done = $('t-again').classList.contains('is-done');
    if (!done && !confirm('Abandonner la partie en cours et revenir aux réglages ?')) return;
    await poster('/api/new');
    // Le basculement suit l'indicateur de lancement : le rafraîchissement
    // ramène l'écran des réglages tout seul.
    refreshTable();
  }
  $('t-again').addEventListener('click', refaire);

  $('t-fete').addEventListener('click', (event) => {
    const button = event.target.closest('[data-fete]');
    if (!button) return;
    if (button.dataset.fete === 'refaire') { refaire(); return; }
    feteFermee = true;
    $('t-fete').hidden = true;
  });

  $('t-players').addEventListener('click', async (event) => {
    const button = event.target.closest('[data-seat]');
    if (!button) return;
    button.disabled = true;
    await poster('/api/handToBot', { playerId: button.dataset.seat });
    refreshTable();
  });

  $('t-gm').addEventListener('click', () => {
    const panel = $('t-gm-panel');
    panel.hidden = !panel.hidden;
  });

  $('t-gm-panel').addEventListener('click', async (event) => {
    const button = event.target.closest('[data-gm]');
    if (!button) return;
    const who = $('gm-who').value;
    const what = $('gm-what').value;
    const many = Number($('gm-many').value) || 1;
    const geste = button.dataset.gm;

    const commandes = {
      grant: { type: 'GM_GRANT', playerId: who, resources: { [what]: many } },
      take: { type: 'GM_TAKE', playerId: who, resources: { [what]: many } },
      dice: {
        type: 'GM_SET_DICE', playerId: who,
        a: Number($('gm-a').value) || 1,
        b: Number($('gm-b').value) || 1,
      },
      barb1: { type: 'GM_BARBARIANS', playerId: who, steps: 1 },
      // Exactement ce qu'il faut pour atteindre le bout : envoyer un grand
      // nombre enchaînerait plusieurs invasions.
      barbNow: { type: 'GM_BARBARIANS', playerId: who, steps: resteBarbares() },
      win: { type: 'GM_END_GAME', playerId: who },
    };
    const commande = commandes[geste];
    if (!commande) return;
    // Terminer la partie ne se reprend pas : on demande confirmation.
    if (geste === 'win' && !confirm('Terminer la partie et couronner ce joueur ?')) return;

    await poster('/api/gm', commande);
    refreshTable();
  });

  $('t-pause').addEventListener('click', async () => {
    const paused = $('t-pause').classList.contains('is-paused');
    await poster(paused ? '/api/resume' : '/api/pause');
    refreshTable();
  });

  $('t-resume').addEventListener('click', async () => {
    await poster('/api/resume');
    refreshTable();
  });

  $('t-extend').addEventListener('click', async () => {
    await poster('/api/extend', { seconds: 30 });
    refreshTable();
  });

  refreshTable();
  setInterval(refreshTable, 1500);`;
}
