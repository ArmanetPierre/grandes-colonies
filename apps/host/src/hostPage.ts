/**
 * Écran de l'hôte.
 *
 * C'est la première chose qu'on regarde le soir de la partie, et souvent
 * debout, en montrant l'écran à la ronde. Sa hiérarchie est donc inversée par
 * rapport à une page classique : le QR code et l'adresse écrasent tout le
 * reste, parce que le premier obstacle d'une soirée n'est pas le jeu mais
 * « comment je me connecte ».
 *
 * Vient ensuite le pupitre de réglages. Le nombre de joueurs, la forme du
 * plateau et les durées étaient jusqu'ici des variables d'environnement lues
 * au démarrage : changer d'avis obligeait à tout relancer, donc à faire
 * rejoindre la tablée une seconde fois. Or ce sont exactement les décisions
 * qu'on prend en regardant la pièce se remplir — « on sera dix, finalement »,
 * « la dernière a duré trop longtemps ». Elles se règlent donc ici, et la
 * partie se reconstruit sans que personne ne perde sa place.
 *
 * La page ne connaît aucun réglage à l'avance : elle les lit du serveur et
 * les lui renvoie tels quels. C'est lui qui borne, et deux tables de bornes
 * finiraient par diverger.
 */

import { tableViewMarkup, tableViewScript, tableViewStyles } from './tableView.js';

export interface Bounds { readonly min: number; readonly max: number }

export interface HostPageData {
  readonly url: string;
  readonly code: string;
  readonly qrDataUrl: string;
  /** Bornes des réglages, telles que le serveur les applique. */
  readonly limits: Readonly<Record<string, Bounds>>;
}

export interface SeatSummary {
  readonly name: string;
  readonly connected: boolean;
}

export function renderHostPage(data: HostPageData): string {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Grandes Colonies — hôte</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Alegreya+Sans:wght@500;700;800&family=Marcellus&display=swap" rel="stylesheet">
<style>
  /* Thème « figures noires » : les valeurs viennent de assets/theme/tokens.css.
     Cette page est servie par le serveur de jeu, sans étape de construction :
     elle porte donc sa copie de ce qu'elle emploie. */
  :root {
    --gc-vernis:#211713; --gc-vernis-bas:#150E0B;
    --gc-argile:#D9743A; --gc-argile-vif:#EE9257; --gc-argile-cuit:#A84A1F;
    --gc-engobe:#F5E8CC; --gc-line:#5D4434; --gc-ink:#F5E8CC; --gc-ink-soft:#CBB08A;
    --gc-accent-ink:#1E120C; --gc-gold:#E3B04B; --gc-danger:#F0715A;
    --gc-rayon:10px; --gc-rayon-s:6px;
    --gc-panneau-fond:linear-gradient(180deg,rgba(46,33,27,.95),rgba(29,20,16,.96));
    --gc-panneau-filet:inset 0 0 0 1px rgba(227,176,75,.2), 0 0 0 1px rgba(10,6,4,.75), 0 10px 30px rgba(5,12,20,.45);
    --gc-meandre:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='8'%3E%3Cpath d='M0 7.3h16M13.5 7.3V1.4H3.5v4h6' fill='none' stroke='%23D9743A' stroke-width='1.3'/%3E%3C/svg%3E");
    /* Marcellus pour les titres, jamais pour un chiffre : son 0 est un O et
       son 1 un I, ce qui rendait l'adresse illisible à dicter. */
    --gc-font-display:'Marcellus',Georgia,serif;
    --gc-font-ui:'Alegreya Sans',system-ui,sans-serif;
  }
  * { box-sizing:border-box; margin:0; padding:0; scrollbar-width:thin; scrollbar-color:var(--gc-line) transparent; }
  body {
    background:#14384F; color:var(--gc-ink); min-height:100vh;
    font:500 17px/1.3 var(--gc-font-ui); font-variant-numeric:lining-nums tabular-nums;
    -webkit-font-smoothing:antialiased;
  }
  body:has(#table:not([hidden])) { overflow:hidden; }
  /* Le raccourci \`font\` remet les chiffres elzéviriens de la fonte. */
  button, input, select { font-variant-numeric:lining-nums tabular-nums !important; }
  :focus-visible { outline:2px solid var(--gc-gold); outline-offset:2px; }
  .gc-blason { display:block; flex:none; border-radius:50%; }
  /* La table de navigation, en fond : une carte marine, des cordages, un
     astrolabe. Le voile sombre vient des bords, où sont les panneaux. */
  body::before {
    content:''; position:fixed; inset:0; z-index:0;
    background:linear-gradient(rgba(15,30,42,.5),rgba(21,14,11,.66)), url('/fond.jpg') center / cover no-repeat;
  }

  /*
   * Deux volets, parce qu'il y a deux publics.
   *
   * À gauche, ce que la pièce regarde : le QR code, l'adresse, et les
   * boucliers qui s'accrochent à mesure qu'on arrive. À droite, ce que l'hôte
   * manipule. L'ancienne colonne unique obligeait à faire défiler jusqu'au
   * bouton de départ, en perdant de vue le code que les autres scannaient.
   */
  .salon {
    position:relative; z-index:1; min-height:100vh; max-width:1560px; margin:0 auto; padding:24px 28px;
    display:grid; grid-template-columns:minmax(0,1.05fr) minmax(0,1fr); gap:28px;
  }
  .salon[hidden] { display:none; }
  .accueil { display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; min-width:0; }
  h1 { font-family:var(--gc-font-display); font-weight:400; font-size:clamp(38px,4vw,64px); line-height:1; text-shadow:0 2px 14px rgba(0,0,0,.6); }
  .sub { margin:10px 0 18px; font-size:19px; color:#EAD9B8; text-shadow:0 1px 6px rgba(0,0,0,.8); }

  /* L'adresse et le QR code écrasent tout : c'est le seul obstacle réel. */
  .qr { background:#fff; padding:14px; border-radius:var(--gc-rayon); box-shadow:0 0 0 5px var(--gc-argile), 0 0 0 6px var(--gc-vernis-bas), 0 16px 40px rgba(0,0,0,.5); }
  .qr img { display:block; width:clamp(210px,34vh,340px); height:auto; aspect-ratio:1; image-rendering:pixelated; }
  .addr-value {
    margin-top:22px; font-size:clamp(26px,3vw,46px); font-weight:800; line-height:1.05; overflow-wrap:anywhere;
    text-shadow:0 2px 10px rgba(0,0,0,.7);
  }
  .addr-value span { font-size:.5em; font-weight:500; color:#EAD9B8; }
  .code { margin-top:8px; font-size:20px; color:#EAD9B8; text-shadow:0 1px 6px rgba(0,0,0,.8); }
  .code b { color:var(--gc-gold); font-size:26px; font-weight:800; }

  .seats-titre { margin:22px 0 10px; font-size:18px; color:#EAD9B8; text-shadow:0 1px 6px rgba(0,0,0,.8); }
  .seats-titre b { color:var(--gc-ink); font-weight:800; }
  /* Douze boucliers sur deux rangées de six, huit sur deux de quatre : une
     rangée orpheline d'un seul bouclier se lirait comme un oubli. */
  .seat-grid { display:grid; grid-template-columns:repeat(var(--par-rang,4),minmax(0,104px)); gap:10px 8px; justify-content:center; width:100%; }
  .seat { min-width:0; display:grid; justify-items:center; gap:5px; font-size:16px; line-height:1.1; text-shadow:0 1px 5px rgba(0,0,0,.9); }
  .seat .gc-blason { width:54px; height:54px; filter:drop-shadow(0 4px 8px rgba(0,0,0,.55)); }
  .seat b { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:800; }
  .seat small { font-size:14px; color:#DCC79D; margin-top:-3px; }
  .seat .crochet { width:54px; height:54px; border-radius:50%; border:2px dashed rgba(245,232,204,.4); background:rgba(21,14,11,.35); }
  .seat.free { color:#CBB08A; }
  .seat.arrive .gc-blason { animation:accroche .6s cubic-bezier(.2,1.35,.4,1); }

  /* ── pupitre de réglages ── */
  .pupitre {
    align-self:center; min-width:0; max-height:calc(100vh - 48px); display:flex; flex-direction:column;
    background:var(--gc-panneau-fond); border-radius:var(--gc-rayon); box-shadow:var(--gc-panneau-filet);
  }
  .pupitre-head { display:flex; align-items:center; gap:12px; padding:18px 24px 12px; }
  .pupitre-head h2 { flex:1; font-family:var(--gc-font-display); font-weight:400; font-size:25px; line-height:1.1; }
  .pupitre-corps { flex:1; min-height:0; overflow-y:auto; padding:0 24px 12px; }
  .rows { display:grid; gap:0; }
  .rows[hidden] { display:none; }
  .row { display:flex; align-items:center; justify-content:space-between; gap:8px 18px; padding:7px 0; border-top:1px solid rgba(203,176,138,.16); }
  .row > .label { flex:1 1 0; min-width:130px; font-weight:700; line-height:1.15; }
  .row > .label small { display:block; margin-top:1px; font-size:14px; font-weight:500; color:var(--gc-ink-soft); }
  .row.wrap { flex-wrap:wrap; }
  .row.wrap > .label { flex-basis:100%; }

  /* Le pas-à-pas : deux cibles franches et un nombre qu'on lit de loin. */
  .step, .seg { display:flex; flex:none; background:var(--gc-vernis-bas); border-radius:var(--gc-rayon-s); padding:3px; gap:2px; box-shadow:inset 0 1px 4px rgba(0,0,0,.6); }
  .step button, .seg button {
    font:700 16px/1 var(--gc-font-ui); color:var(--gc-ink); background:none; border:none; cursor:pointer;
    border-radius:4px; transition:background .12s;
  }
  .step button { width:36px; height:32px; font-size:21px; background:#3B2A21; }
  .step button:hover:not(:disabled), .seg button:hover:not(.on) { background:#523C2F; }
  .step button:disabled { opacity:.35; cursor:not-allowed; }
  .step .value { min-width:46px; align-self:center; text-align:center; font-size:21px; font-weight:800; line-height:1; }

  /* Le choix entre quelques valeurs : des segments, pas un menu — l'hôte doit
     voir d'un coup ce qui est possible. */
  .seg button { padding:8px 12px; min-height:32px; }
  .seg button.on { background:linear-gradient(180deg,var(--gc-argile-vif),var(--gc-argile)); color:var(--gc-accent-ink); font-weight:800; }
  .seg.wrap { flex:1 1 auto; flex-wrap:wrap; }
  .seg.wrap button { flex:1 1 auto; padding-inline:9px; }
  .ghost { padding:8px 14px 9px; }
  .ghost:disabled { opacity:.4; cursor:not-allowed; }

  /* Ce que les réglages impliquent, dit en clair sous le pupitre : à douze
     joueurs la limite de main et le second voleur changent tout seuls, et
     personne ne devrait avoir à lire les règles pour s'en apercevoir. */
  .consequence, .locked { padding-top:10px; border-top:1px solid rgba(203,176,138,.16); font-size:15px; line-height:1.35; color:var(--gc-ink-soft); }
  .consequence b { color:var(--gc-ink); font-weight:700; }
  .warn { color:var(--gc-danger); font-weight:700; }

  /* Le lancement appartient à l'hôte : c'est lui qui voit la pièce. Il reste
     au pied du pupitre quoi qu'on fasse défiler au-dessus. */
  .start { display:flex; align-items:center; gap:18px; padding:14px 24px 20px; border-top:1px solid rgba(227,176,75,.3); }
  .start button { flex:none; font-size:22px; padding:15px 30px 16px; }
  .start-note { flex:1; font-size:16px; line-height:1.25; color:var(--gc-ink-soft); }
${tableViewStyles()}

  /* Un téléviseur ou un grand écran se regarde de plus loin : tout grandit
     ensemble, et les hauteurs en vh se divisent d'autant. */
  @media (min-width:1700px) and (min-height:1000px) {
    .salon { zoom:1.2; min-height:calc(100vh / 1.2); }
    .pupitre { max-height:calc((100vh - 58px) / 1.2); }
  }
  @media (max-width:1000px) {
    .salon { grid-template-columns:minmax(0,1fr); padding:20px 14px 0; gap:24px; }
    .pupitre { max-height:none; border-radius:var(--gc-rayon) var(--gc-rayon) 0 0; }
    .pupitre-corps { overflow:visible; }
    .start { position:sticky; bottom:0; background:#211713; padding:12px 24px 14px; }
  }
  @media (max-width:620px) {
    .seat-grid { --par-rang:4 !important; }
    .pupitre-head, .pupitre-corps, .start { padding-inline:14px; }
    .row { flex-wrap:wrap; }
    .row > .label { flex-basis:130px; }
    .start { flex-wrap:wrap; }
    .start button { flex:1 1 100%; }
  }
</style>
</head>
<body>
  <main class="salon" id="join-panel">
    <section class="accueil">
      <h1>Grandes Colonies</h1>
      <p class="sub">Scannez le code, ou ouvrez cette adresse dans un navigateur.</p>
      <div class="qr"><img src="${data.qrDataUrl}" alt="QR code vers la partie"></div>
      <div class="addr-value">${adresseLisible(data.url)}</div>
      <p class="code">Code de partie <b>${escapeHtml(data.code)}</b></p>

      <p class="seats-titre"><b id="count">0</b> à table sur <b id="total">—</b></p>
      <div class="seat-grid" id="seats"></div>
    </section>

    <section class="pupitre" id="settings-block">
      <header class="pupitre-head">
        <h2>Réglages de la partie</h2>
        <button class="ghost" id="reroll" title="Tirer un autre plateau avec les mêmes réglages">
          Nouveau plateau
        </button>
      </header>
      <div class="pupitre-corps">
        <div class="rows" id="rows"></div>
        <p class="consequence" id="consequence"></p>
        <p class="locked" id="locked" hidden></p>
      </div>
      <footer class="start">
        <button class="grand-bouton" id="start" disabled>Démarrer la partie</button>
        <div class="start-note" id="start-note">En attente du premier joueur…</div>
      </footer>
    </section>
  </main>

${tableViewMarkup()}

<script>
  var LIMITS = ${JSON.stringify(data.limits)};
  var settings = null;
  var bots = { count: 0, running: false, niveau: 3, caracteres: 'varie' };
  /* Niveaux et caractères des adversaires, envoyés par le serveur : les
     recopier ici en aurait fait une seconde liste, à côté de celle du
     paquet sim, avec tout le loisir de diverger. */
  var adversaires = { niveaux: [], caracteres: [] };
  var started = false;
  /**
   * Une écriture est en vol.
   *
   * Le rafraîchissement périodique et la réponse d'un réglage arrivent par
   * deux chemins : sans ce drapeau, un sondage parti avant l'envoi revenait
   * après lui et remettait l'ancienne valeur sous le doigt de l'hôte.
   */
  var pending = 0;

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c];
    });
  }

  // ── réglages ────────────────────────────────────────────────────────

  /** Envoie ce qui change, et n'affiche que ce que le serveur a retenu. */
  async function apply(patch) {
    if (started) return;
    pending++;
    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const body = await response.json();
      if (body.settings) { settings = body.settings; bots = body.bots || bots; }
      if (body.adversaires) adversaires = body.adversaires;
      renderSettings();
    } catch { /* le serveur redémarre : le prochain sondage rattrapera */ }
    finally { pending--; }
  }

  // Le pas vaut un par défaut. La taille du plateau court de 19 à 130 : à un
  // hexagone par clic, la traverser en demanderait cent onze.
  function step(label, note, value, bounds, onChange, pas) {
    const d = pas || 1;
    return '<div class="row">'
      + '<span class="label">' + label + (note ? '<small>' + note + '</small>' : '') + '</span>'
      + '<span class="step" data-step="' + onChange + '" data-pas="' + d + '">'
      +   '<button data-delta="-1"' + (value <= bounds.min ? ' disabled' : '') + '>−</button>'
      +   '<span class="value">' + value + '</span>'
      +   '<button data-delta="1"' + (value >= bounds.max ? ' disabled' : '') + '>+</button>'
      + '</span></div>';
  }

  function seg(label, note, choices, value, key, wrap) {
    return '<div class="row' + (wrap ? ' wrap' : '') + '">'
      + '<span class="label">' + label + (note ? '<small>' + note + '</small>' : '') + '</span>'
      + '<span class="seg' + (wrap ? ' wrap' : '') + '" data-seg="' + key + '">'
      + choices.map(function (c) {
          return '<button data-value="' + c[0] + '"'
            + (String(c[0]) === String(value) ? ' class="on"' : '') + '>' + c[1] + '</button>';
        }).join('')
      + '</span></div>';
  }

  /**
   * Ce que les réglages impliquent, dit en clair.
   *
   * La limite de main et le second voleur suivent l'effectif sans qu'on les
   * demande (§24, §25) : les taire ferait passer pour un bug ce qui est une
   * règle. Les places humaines restantes sont le chiffre qu'on cherche
   * vraiment en posant des bots.
   */
  function consequences() {
    const humans = settings.playerCount - bots.count;
    const handLimit = settings.playerCount <= 7 ? 7 : Math.min(13, settings.playerCount + 1);
    const parts = [];
    // Plus une seule place humaine, c'est presque toujours une main qui a
    // glissé : autant de bots que de sièges se lit mal dans deux molettes
    // côte à côte, et se voit tout de suite ici.
    parts.push(humans === 0
      ? '<span class="warn">aucune place pour un joueur réel</span>'
      : '<b>' + humans + '</b> place' + (humans > 1 ? 's' : '') + ' pour des joueurs réels');
    parts.push('limite de main <b>' + handLimit + '</b>');
    if (settings.playerCount >= 11) parts.push('<b>deux voleurs</b>');
    if (settings.playerCount < 8 && settings.landCount === 19) {
      parts.push('plateau classique — les dix-neuf tuiles d’origine');
    } else if (settings.playerCount < 8) {
      parts.push('plateau généré — l’archipel est prévu pour huit joueurs et plus');
    }
    else if (settings.boardKind === 'disc') parts.push('partie plus courte qu’en archipel');
    /*
     * Ce que l'échelle change vraiment, mesuré en simulation.
     *
     * On s'attendait à des parties plus longues ; c'est l'inverse. À douze
     * joueurs sur quarante-huit terres, la table est engorgée — on se bloque
     * les emplacements. De la place, et chacun construit.
     */
    const ratio = settings.balanced ? settings.landCount / settings.balanced : 1;
    if (ratio >= 2) {
      parts.push('terres <b>doublées</b> — parties nettement plus courtes, plus de routes en réserve');
    } else if (ratio > 1.25) {
      parts.push('terres <b>agrandies</b> — plus de place, moins d’emplacements disputés');
    } else if (ratio < 0.8) {
      parts.push('terres <b>resserrées</b> — emplacements très disputés, production concentrée');
    }
    /*
     * Ce qu'un niveau élevé fait à la soirée, mesuré et non supposé.
     *
     * Quarante-huit parties à six joueurs : 192 cycles pour une table de
     * colons, 209 pour une table de stratèges. Des adversaires forts avancent
     * tous ensemble, le plateau se remplit, et c'est la place — pas le
     * talent — qui décide alors de la durée.
     */
    if (bots.count > 0 && bots.niveau >= 4) {
      parts.push('adversaires <b>redoutables</b> — parties un peu plus longues, prévois de la place');
    }
    if (bots.error) parts.push('<span class="warn">' + escapeHtml(bots.error) + '</span>');
    return parts.join(' · ') + '.';
  }

  /**
   * Ce que vaut la taille choisie, rapportée à celle qui équilibre l'effectif.
   *
   * Le nombre seul ne dit rien : soixante terres sont vastes à quatre joueurs
   * et serrées à douze. L'écart au §4 est ce qui se lit d'un coup d'œil, et
   * c'est le serveur qui fournit la référence — la recalculer ici en aurait
   * fait une seconde vérité, à côté de baseLandCount.
   */
  function tailleNote() {
    const base = settings.balanced;
    if (!base) return 'hexagones de terre';
    const ecart = Math.round((settings.landCount / base) * 100);
    if (ecart >= 95 && ecart <= 105) return 'hexagones · équilibre du jeu pour ' + settings.playerCount + ' joueurs';
    return 'hexagones · ' + (ecart > 105 ? 'vaste' : 'serré')
      + ' — l’équilibre à ' + settings.playerCount + ' joueurs est ' + base;
  }

  /**
   * Niveau et caractères, montrés seulement quand il y a des adversaires.
   *
   * Deux lignes de plus dans un pupitre qui en compte huit, pour un réglage
   * qui ne veut rien dire à zéro bot : elles n'apparaissent qu'une fois la
   * molette bougée, et disparaissent si on la ramène à zéro.
   */
  function reglagesAdversaires() {
    if (bots.count === 0 || adversaires.niveaux.length === 0) return '';

    const niveaux = adversaires.niveaux.map(function (n) { return [n.id, n.id + ' · ' + n.nom]; });
    const courant = adversaires.niveaux.filter(function (n) { return n.id === bots.niveau; })[0];

    const caracteres = [['varie', 'Variés']].concat(
      adversaires.caracteres.map(function (c) { return [c.id, c.nom]; }));

    return seg('Niveau', courant ? courant.description : 'de l’apprenti au stratège',
               niveaux, bots.niveau, 'botNiveau', true)
      + seg('Caractères', 'variés : chacun le sien, à tour de rôle',
            caracteres, bots.caracteres, 'botCaractere', true);
  }

  /**
   * Réécrit les molettes sans lâcher celle qu'on tient.
   *
   * Changer une valeur reconstruit la ligne, donc détruit le bouton qu'on
   * vient de presser : au clavier, il fallait y revenir à chaque cran.
   */
  function ecrireEnGardantLeFocus(el, html) {
    const tenu = el.contains(document.activeElement) ? document.activeElement : null;
    const zone = tenu && tenu.closest('[data-step],[data-seg]');
    const ou = zone && (zone.dataset.step
      ? '[data-step="' + zone.dataset.step + '"] [data-delta="' + tenu.dataset.delta + '"]'
      : '[data-seg="' + zone.dataset.seg + '"] [data-value="' + tenu.dataset.value + '"]');
    if (ecrire(el, html) && ou) { const b = el.querySelector(ou); if (b) b.focus(); }
  }

  function renderSettings() {
    if (!settings) return;
    document.getElementById('total').textContent = settings.playerCount;

    if (started) {
      document.getElementById('rows').hidden = true;
      document.getElementById('consequence').hidden = true;
      document.getElementById('reroll').disabled = true;
      const locked = document.getElementById('locked');
      locked.hidden = false;
      locked.innerHTML = settings.playerCount + ' joueurs · '
        + (settings.boardKind === 'disc' ? 'disque' : 'archipel')
        + ' de ' + settings.landCount + ' terres · '
        + settings.victoryTarget + ' points · tour de ' + settings.activeTurnSeconds + ' s'
        + (bots.count ? ' · ' + bots.count + ' adversaires niveau ' + bots.niveau : '')
        + '<br>Les réglages sont figés une fois la partie lancée.';
      return;
    }

    ecrireEnGardantLeFocus(document.getElementById('rows'),
        step('Joueurs', 'sièges à la table', settings.playerCount, LIMITS.playerCount, 'playerCount')
      + step('Adversaires automatiques', 'ils prennent les sièges libres', bots.count,
             { min: 0, max: settings.playerCount }, 'bots')
      + reglagesAdversaires()
      + seg('Plateau', 'huit joueurs et plus', [['archipelago','Archipel'],['disc','Disque']],
            settings.boardKind, 'boardKind')
      + step('Taille du plateau', tailleNote(), settings.landCount, LIMITS.landCount, 'landCount', 4)
      + seg('Victoire', 'points à atteindre', [[10,'10'],[12,'12'],[15,'15'],[18,'18']],
            settings.victoryTarget, 'victoryTarget')
      + seg('Mise en place', 'secondes par pose', [[20,'20 s'],[30,'30 s'],[45,'45 s'],[60,'60 s']],
            settings.setupSeconds, 'setupSeconds')
      + seg('Tour', 'secondes par joueur actif', [[45,'45 s'],[60,'60 s'],[90,'90 s'],[120,'120 s']],
            settings.activeTurnSeconds, 'activeTurnSeconds')
      + seg('Commerce', 'fenêtre après chaque tour', [[0,'aucune'],[20,'20 s'],[30,'30 s'],[45,'45 s']],
            settings.tradingWindowSeconds, 'tradingWindowSeconds'));
    ecrire(document.getElementById('consequence'), consequences());
  }

  document.getElementById('rows').addEventListener('click', function (event) {
    const button = event.target.closest('button');
    if (!button || button.disabled || !settings) return;

    const stepper = button.closest('[data-step]');
    if (stepper) {
      const key = stepper.dataset.step;
      const delta = Number(button.dataset.delta) * Number(stepper.dataset.pas || 1);
      if (key === 'bots') apply({ bots: bots.count + delta });
      else {
        const next = {};
        next[key] = settings[key] + delta;
        // Réduire l'effectif sous le nombre de bots les laisserait tout
        // occuper : ils descendent avec lui.
        if (key === 'playerCount') next.bots = Math.min(bots.count, next[key]);
        apply(next);
      }
      return;
    }

    const segment = button.closest('[data-seg]');
    if (segment) {
      const key = segment.dataset.seg;
      const raw = button.dataset.value;
      const next = {};
      next[key] = isNaN(Number(raw)) ? raw : Number(raw);
      apply(next);
    }
  });

  document.getElementById('reroll').addEventListener('click', function () {
    apply({ newBoard: true });
  });

  // ── sièges et lancement ─────────────────────────────────────────────

  /** Qui était déjà là : seul un nouvel arrivant voit son bouclier s'accrocher. */
  var presents = null;

  function montrerSieges(seats) {
    const zone = document.getElementById('seats');
    zone.style.setProperty('--par-rang', String(Math.min(6, Math.ceil(seats.length / 2))));
    ecrire(zone, seats.map(function () { return '<div class="seat"></div>'; }).join(''));
    const avant = presents;
    presents = {};
    seats.forEach(function (seat, rang) {
      const el = zone.children[rang];
      if (seat.connected) presents[seat.playerId] = true;
      el.className = 'seat' + (seat.connected ? '' : ' free')
        + (seat.connected && avant && !avant[seat.playerId] ? ' arrive'
          : el.classList.contains('arrive') && seat.connected ? ' arrive' : '');
      const nom = nomSeul(seat.name);
      // Dix sièges pleins dont neuf de bots ne se lisent pas autrement, et
      // c'est ce que l'hôte cherche à savoir avant de lancer.
      const note = seat.bot ? String(seat.name).slice(nom.length + 2, -1) || 'automatique' : '';
      ecrire(el, seat.connected
        ? blason(rang, 54) + '<b title="' + escapeHtml(seat.name) + '">' + escapeHtml(nom) + '</b>'
          + (seat.bot ? '<small>bot, ' + escapeHtml(note) + '</small>' : '')
        : '<span class="crochet"></span>libre');
    });
  }

  async function refresh() {
    try {
      const [seats, state] = await Promise.all([
        (await fetch('/api/seats')).json(),
        (await fetch('/api/settings')).json(),
      ]);
      if (pending === 0) {
        settings = state.settings;
        bots = state.bots || bots;
        if (state.adversaires) adversaires = state.adversaires;
        // Dans les deux sens : une partie rouverte doit rendre au bouton
        // son libellé et aux réglages leurs molettes, sans recharger.
        if (state.started !== started) {
          started = state.started;
          if (started) markStarted(); else reopen();
        }
        renderSettings();
      }
      const taken = seats.filter(function (s) { return s.connected; });
      document.getElementById('count').textContent = String(taken.length);
      updateStart(taken.length, seats.length);
      montrerSieges(seats);
    } catch { /* le serveur redémarre : on réessaiera au prochain tour */ }
  }

  /**
   * Le bouton ne s'active qu'avec au moins un joueur, et l'hôte reste libre
   * de lancer sans attendre les retardataires : leurs sièges seront joués
   * par défaut, et restent disponibles s'ils arrivent en cours de route.
   */
  function updateStart(taken, total) {
    const button = document.getElementById('start');
    const note = document.getElementById('start-note');
    if (started) return;
    button.disabled = taken === 0;
    note.textContent = taken === 0
      ? 'En attente du premier joueur…'
      : taken < total
        ? taken + ' sur ' + total + ' — tu peux lancer sans attendre les autres.'
        : 'Tout le monde est là.';
  }

  /** Retour au salon : le bouton redevient un départ, les réglages s'ouvrent. */
  function reopen() {
    const button = document.getElementById('start');
    button.textContent = 'Démarrer la partie';
    document.getElementById('rows').hidden = false;
    document.getElementById('consequence').hidden = false;
    document.getElementById('locked').hidden = true;
    document.getElementById('reroll').disabled = false;
  }

  function markStarted() {
    const button = document.getElementById('start');
    button.disabled = true;
    button.textContent = 'Partie en cours';
    document.getElementById('start-note').textContent = 'Bonne partie.';
  }

  document.getElementById('start').addEventListener('click', async function () {
    document.getElementById('start').disabled = true;
    await fetch('/api/start', { method: 'POST' });
    started = true;
    markStarted();
    renderSettings();
  });

  refresh();
  setInterval(refresh, 1500);
${tableViewScript()}
</script>
</body>
</html>`;
}

/**
 * L'adresse, son préfixe en retrait.
 *
 * Il reste écrit — certains téléphones cherchent sur le web ce qu'on tape sans
 * lui — mais c'est la suite que l'on dicte à voix haute.
 */
function adresseLisible(url: string): string {
  const [, schema = '', reste = url] = /^(https?:\/\/)?(.*)$/.exec(url) ?? [];
  return `${schema ? `<span>${escapeHtml(schema)}</span>` : ''}${escapeHtml(reste)}`;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);
}
