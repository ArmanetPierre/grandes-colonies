/**
 * Le script de la page de l'hôte, exécuté dans une page factice.
 *
 * Aucun navigateur n'est installé ici : le faux document ne sait que retenir
 * les écouteurs et les attributs. C'est assez pour ce qui a réellement cassé —
 * des boutons branchés au mauvais moment.
 */

import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { renderHostPage } from '../src/hostPage.js';
import { tableViewMarkup, tableViewScript } from '../src/tableView.js';

type Ecouteur = (event: unknown) => unknown;

function fauxElement(id: string) {
  const classes = new Set<string>();
  const ecouteurs = new Map<string, Ecouteur[]>();
  const el: Record<string, unknown> = {
    id,
    hidden: false,
    innerHTML: '',
    textContent: '',
    value: '',
    dataset: {},
    style: { setProperty() {} },
    children: [],
    classList: {
      contains: (c: string) => classes.has(c),
      add: (c: string) => classes.add(c),
      remove: (c: string) => classes.delete(c),
      toggle: (c: string, on?: boolean) => (on ?? !classes.has(c) ? classes.add(c) : classes.delete(c)),
    },
    contains: () => false,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: (type: string, f: Ecouteur) => {
      ecouteurs.set(type, [...(ecouteurs.get(type) ?? []), f]);
    },
  };
  return { el, ecouteurs };
}

/** Charge un script comme le ferait la page, et rend de quoi cliquer dessus. */
function charger(script: string) {
  const elements = new Map<string, ReturnType<typeof fauxElement>>();
  const prendre = (id: string) => {
    if (!elements.has(id)) elements.set(id, fauxElement(id));
    return elements.get(id)!;
  };
  const appels: string[] = [];
  runInNewContext(script, {
    document: {
      getElementById: (id: string) => prendre(id).el,
      querySelectorAll: () => [],
      addEventListener() {},
      activeElement: null,
    },
    fetch: async (url: string, options?: { method?: string }) => {
      if (options?.method === 'POST') appels.push(url);
      return { ok: true, json: async () => ({ started: false }) };
    },
    confirm: () => true,
    setInterval: () => 0,
    clearInterval() {},
    setTimeout: () => 0,
    clearTimeout() {},
    console,
  });
  return {
    appels,
    element: (id: string) => prendre(id).el,
    cliquer: async (id: string, event: unknown = {}) => {
      for (const f of prendre(id).ecouteurs.get('click') ?? []) await f(event);
    },
  };
}

describe("les boutons de l'écran de table", () => {
  // Ils étaient branchés à l'intérieur du clic sur « Abandonner » : la pause
  // ne répondait qu'après avoir jeté la partie qu'on voulait suspendre.
  it('répondent dès le chargement, sans avoir abandonné une partie', async () => {
    const page = charger(tableViewScript());
    await page.cliquer('t-pause');
    await page.cliquer('t-extend');
    expect(page.appels).toEqual(['/api/pause', '/api/extend']);
  });

  it('ouvrent le panneau du maître de jeu et transmettent ses gestes', async () => {
    const page = charger(tableViewScript());
    const avant = page.element('t-gm-panel').hidden;
    await page.cliquer('t-gm');
    expect(page.element('t-gm-panel').hidden).toBe(!avant);

    const bouton = { dataset: { gm: 'barb1' } };
    await page.cliquer('t-gm-panel', { target: { closest: () => bouton } });
    expect(page.appels).toEqual(['/api/gm']);
  });

  it('confient un siège abandonné à un bot', async () => {
    const page = charger(tableViewScript());
    const bouton = { dataset: { seat: 'p3' }, disabled: false };
    await page.cliquer('t-players', { target: { closest: () => bouton } });
    expect(page.appels).toEqual(['/api/handToBot']);
  });

  it("n'envoient pas un même geste deux fois après une partie refaite", async () => {
    const page = charger(tableViewScript());
    await page.cliquer('t-again');
    await page.cliquer('t-again');
    await page.cliquer('t-pause');
    expect(page.appels).toEqual(['/api/new', '/api/new', '/api/pause']);
  });
});

describe("la page de l'hôte", () => {
  const html = renderHostPage({
    url: 'http://192.168.1.10:5173',
    code: 'AGORA-18',
    qrDataUrl: 'data:,',
    limits: {} as never,
  });

  it('ne cherche aucun élément que la structure ne fournit pas', () => {
    const presents = new Set([...html.matchAll(/\bid="([\w-]+)"/g)].map((m) => m[1]));
    const cherches = [...tableViewScript().matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]!);
    expect(cherches.length).toBeGreaterThan(20);
    expect(cherches.filter((id) => !presents.has(id))).toEqual([]);
    expect(html).toContain(tableViewMarkup());
  });
});
