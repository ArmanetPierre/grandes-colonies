import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { serveStatic } from '../src/static.js';

describe('fichiers du client', () => {
  let dossier: string;
  let serveur: Server;
  let base: string;

  beforeEach(async () => {
    dossier = mkdtempSync(join(tmpdir(), 'grandes-colonies-'));
    writeFileSync(join(dossier, 'index.html'), '<title>accueil</title>');
    writeFileSync(join(dossier, 'île.txt'), 'trésor');
    const servir = serveStatic(dossier);
    serveur = createServer((req, res) => {
      // Une exception ici tuerait le processus en production : le test la
      // rend visible sous la forme d'un 500 au lieu d'attendre une réponse.
      try {
        if (servir(req, res)) return;
        res.writeHead(404).end();
      } catch {
        res.writeHead(500).end();
      }
    });
    await new Promise<void>((pret) => serveur.listen(0, '127.0.0.1', pret));
    base = `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    await new Promise((ferme) => serveur.close(ferme));
    rmSync(dossier, { recursive: true, force: true });
  });

  /**
   * Le 19 octobre 2026, une seule requête de ce genre a fait tomber le serveur
   * publié, et avec lui tous les joueurs connectés.
   */
  it.each(['/%', '/%E0%A4%A', '/%c0%ae%c0%ae/'])('répond 400 à l adresse mal encodée %s', async (chemin) => {
    expect((await fetch(base + chemin)).status).toBe(400);
  });

  it('décode toujours les adresses valides', async () => {
    const reponse = await fetch(`${base}/${encodeURIComponent('île.txt')}`);
    expect(reponse.status).toBe(200);
    expect(await reponse.text()).toBe('trésor');
  });

  it('rend la page du jeu aux adresses inconnues', async () => {
    const reponse = await fetch(`${base}/une-adresse-inconnue`);
    expect(reponse.status).toBe(200);
    expect(await reponse.text()).toContain('accueil');
  });
});
