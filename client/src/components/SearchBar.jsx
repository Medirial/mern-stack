import { useState } from "react";

export default function SearchBar({ onSearch, disabled }) {
  const [terme, setTerme] = useState("");

  // La recherche part a la soumission et non a chaque frappe. Filtrer a chaque touche declencherait
  // une requete par caractere; ce serait le role d'un debounce, volontairement laisse de cote ici.
  function handleSubmit(event) {
    event.preventDefault();
    onSearch(terme.trim());
  }

  function handleReset() {
    setTerme("");
    onSearch("");
  }

  return (
    <form className="search-bar" onSubmit={handleSubmit}>
      <input
        type="search"
        placeholder="Rechercher dans les notes"
        value={terme}
        onChange={(event) => setTerme(event.target.value)}
      />
      <button type="submit" disabled={disabled}>
        Rechercher
      </button>
      <button type="button" className="link-button" onClick={handleReset} disabled={disabled}>
        Effacer
      </button>
    </form>
  );
}
