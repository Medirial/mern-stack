// Composant de presentation pur: il ne detient aucun etat et ne connait pas l'API.
// On peut le rendre avec un tableau de fausses notes pour verifier son affichage.
export default function NoteList({ notes }) {
  return (
    <ul className="note-list">
      {notes.map((note) => (
        // La cle doit etre stable et unique. L'_id de MongoDB convient parfaitement,
        // contrairement a l'index du tableau qui changerait des qu'une note serait supprimee.
        <li key={note._id} className="note">
          <h2>{note.title}</h2>
          <p>{note.content}</p>
        </li>
      ))}
    </ul>
  );
}
