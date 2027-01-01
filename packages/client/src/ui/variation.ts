/**
 * Un nombre qui vient de changer, et dans quel sens.
 *
 * L'interface est pleine de compteurs — cartes, points — qui passaient d'une
 * valeur à l'autre sans bruit. `n` s'incrémente à chaque changement : posé en
 * `key`, il remonte l'élément et relance donc son animation, même quand deux
 * changements de même sens se suivent.
 */

import { useEffect, useRef, useState } from 'react';

export interface Variation {
  readonly n: number;
  /** 1 : ça monte. -1 : ça descend. 0 : rien n'a encore bougé. */
  readonly sens: -1 | 0 | 1;
}

export function useVariation(valeur: number): Variation {
  const avant = useRef(valeur);
  const [etat, setEtat] = useState<Variation>({ n: 0, sens: 0 });

  useEffect(() => {
    if (avant.current === valeur) return;
    const sens = valeur > avant.current ? 1 : -1;
    avant.current = valeur;
    setEtat((e) => ({ n: e.n + 1, sens }));
  }, [valeur]);

  return etat;
}

/** La classe qui va avec : vide tant que rien n'a bougé. */
export function classeDe(variation: Variation): string {
  return variation.sens === 0 ? '' : variation.sens > 0 ? ' est-monte' : ' est-descendu';
}
