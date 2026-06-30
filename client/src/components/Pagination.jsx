// Composant purement presentationnel: il ne connait ni l'API ni la liste, il annonce seulement
// la page demandee. C'est la page parente qui detient l'etat et declenche le rechargement.
export default function Pagination({ page, totalPages, onChange, disabled }) {
  return (
    <div className="pagination">
      {/* Desactiver aux bornes plutot que masquer: les boutons ne bougent pas d'un rendu a
          l'autre, l'utilisateur ne clique donc jamais a cote par surprise. */}
      <button type="button" onClick={() => onChange(page - 1)} disabled={disabled || page <= 1}>
        Precedent
      </button>
      <span>
        Page {page} sur {totalPages}
      </span>
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={disabled || page >= totalPages}
      >
        Suivant
      </button>
    </div>
  );
}
