// Un composant de presentation minuscule, mais qui evite de repeter le meme balisage a quatre
// endroits differents. Le type choisit seulement la classe CSS, aucune logique n'est cachee ici.
export default function StatusMessage({ type = "info", children }) {
  return <p className={`status status-${type}`}>{children}</p>;
}
