/**
 * Libellés des objectifs secrets.
 *
 * Ils viennent du moteur, qui porte déjà titre et description en français.
 * Les recopier ici les aurait fait diverger au premier ajustement de règle —
 * et un objectif mal décrit se choisit mal.
 */

import { OBJECTIVES, type ObjectiveId } from '@grandes-colonies/engine';

export function objectiveTitle(id: string): string {
  return OBJECTIVES[id as ObjectiveId]?.title ?? id;
}

export function objectiveDescription(id: string): string {
  return OBJECTIVES[id as ObjectiveId]?.description ?? '';
}

/** Titre et description sur une ligne, pour un classement ou une liste. */
export function objectiveLabel(id: string): string {
  const objective = OBJECTIVES[id as ObjectiveId];
  return objective ? `${objective.title} — ${objective.description}` : id;
}

/**
 * L'illustration d'un objectif.
 *
 * Six images pour neuf objectifs : les trois orphelins empruntent celle qui
 * montre ce qu'ils demandent, jusque chez les cartes développement.
 */
const ART: Readonly<Record<string, string>> = {
  architect: 'obj_architect',
  urbanist: 'dev_freebuild',
  settler: 'obj_explorer',
  roadNetwork: 'dev_road',
  explorer: 'obj_explorer',
  warlord: 'obj_warlord',
  magnate: 'obj_magnate',
  diplomat: 'obj_diplomat',
  merchant: 'obj_trader',
};

/** L'adresse de l'image, ou rien : la carte sait alors se passer de dessin. */
export function objectiveArt(id: string): string | undefined {
  const nom = ART[id];
  return nom === undefined ? undefined : `/assets/cards/card_${nom}.jpg`;
}
