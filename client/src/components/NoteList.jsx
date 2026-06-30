import NoteItem from "./NoteItem.jsx";

// NoteList ne fait plus que distribuer: chaque NoteItem gere son propre mode edition.
// Remonter cet etat ici obligerait a suivre quelle ligne est en cours de modification.
export default function NoteList({ notes, saving, onUpdate, onDelete, onAttach }) {
  return (
    <ul className="note-list">
      {notes.map((note) => (
        <NoteItem
          key={note._id}
          note={note}
          saving={saving}
          onUpdate={onUpdate}
          onDelete={onDelete}
          onAttach={onAttach}
        />
      ))}
    </ul>
  );
}
