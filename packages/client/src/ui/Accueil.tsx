import { useState } from 'react';

/**
 * Saisie du nom, avant la première connexion.
 *
 * Le premier écran de la soirée, presque toujours ouvert sur un téléphone
 * tendu à bout de bras. Une seule question, sur la frise d'un vase : rien
 * d'autre ne se clique, donc rien ne se cherche.
 */
export function NameEntry({ onChoose }: { onChoose: (name: string) => void }) {
  const [value, setValue] = useState('');
  const ready = value.trim().length > 0;

  return (
    <div className="gc-splash gc-accueil">
      <h1>Grandes Colonies</h1>
      <form
        className="gc-join"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) onChoose(value.trim().slice(0, 18));
        }}
      >
        <label htmlFor="gc-name">Quel est ton nom ?</label>
        <div className="gc-join-ligne">
          <input
            id="gc-name"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Pierre"
            maxLength={18}
            autoComplete="given-name"
            enterKeyHint="go"
            autoFocus
          />
          <button className="gc-action" type="submit" disabled={!ready}>Rejoindre</button>
        </div>
      </form>
    </div>
  );
}
