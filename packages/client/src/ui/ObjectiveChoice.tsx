/**
 * Choix de l'objectif secret, au début de la partie.
 *
 * Deux objectifs sont proposés, un seul est conservé, et il vaut 2 points sur
 * les 15 à atteindre : c'est une décision d'ouverture, pas une formalité. Elle
 * oriente toute la partie — viser quatre villes ou douze routes ne se joue
 * pas de la même manière.
 *
 * L'écran est donc bloquant. Sans lui, le moteur retombait sur le premier des
 * deux objectifs et le choix n'avait tout simplement jamais lieu.
 *
 * Les deux cartes arrivent de dos et se retournent. Elles sont cliquables
 * aussitôt : la mise en place a un minutier, et on ne fait pas attendre un
 * joueur pressé pour une jolie rotation.
 */

import type { PrivatePlayerView } from '@grandes-colonies/protocol';

import { Modale } from './Modale.jsx';
import { objectiveArt, objectiveDescription, objectiveTitle } from './objectives.js';

export interface ObjectiveChoiceProps {
  readonly priv: PrivatePlayerView;
  readonly onChoose: (objective: string) => void;
}

export function ObjectiveChoice({ priv, onChoose }: ObjectiveChoiceProps) {
  return (
    <Modale
      titre="Ton objectif secret"
      aide="Garde-en un. Il vaut 2 points, et personne ne le connaîtra avant la fin."
      large
      className="gc-modal-objectif"
    >
      <div className="gc-objectives">
        {priv.offeredObjectives.map((objective, i) => {
          const art = objectiveArt(objective);
          return (
            <button
              key={objective}
              className="gc-objective"
              style={{ ['--i' as string]: i }}
              onClick={() => onChoose(objective)}
            >
              <span className="gc-objective-corps">
                <span className="gc-objective-dos" />
                <span
                  className="gc-objective-face"
                  style={art === undefined ? undefined : { backgroundImage: `url(${art})` }}
                >
                  <span className="gc-objective-plaque">
                    <span className="gc-objective-title">{objectiveTitle(objective)}</span>
                    <span className="gc-objective-desc">{objectiveDescription(objective)}</span>
                  </span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </Modale>
  );
}
