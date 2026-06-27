import { useState } from "react";

export default function NoteItem({ note, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);

  async function handleSave() {
    await onUpdate(note._id, { title, content });
    setEditing(false);
  }

  // Annuler ne touche pas au serveur: on recopie simplement les valeurs de la note telle que
  // le parent la connait. C'est la raison pour laquelle le brouillon vit dans un etat separe.
  function handleCancel() {
    setTitle(note.title);
    setContent(note.content);
    setEditing(false);
  }

  function handleDelete() {
    // window.confirm est rudimentaire mais il rend le geste irreversible explicite.
    // Une suppression sans garde-fou est la meilleure facon de perdre une note par un clic de trop.
    if (window.confirm(`Supprimer la note "${note.title}" ?`)) {
      onDelete(note._id);
    }
  }

  if (editing) {
    return (
      <li className="note">
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <textarea
          rows="3"
          value={content}
          onChange={(event) => setContent(event.target.value)}
        />
        <div className="note-actions">
          <button type="button" onClick={handleSave}>
            Enregistrer
          </button>
          <button type="button" onClick={handleCancel}>
            Annuler
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="note">
      <h2>{note.title}</h2>
      <p>{note.content}</p>
      {/* updatedAt arrive en chaine ISO depuis l'API, il faut le reconstruire en Date
          avant de pouvoir le formater dans la langue du navigateur. */}
      <small>Modifiee le {new Date(note.updatedAt).toLocaleString("fr-FR")}</small>
      <div className="note-actions">
        <button type="button" onClick={() => setEditing(true)}>
          Modifier
        </button>
        <button type="button" onClick={handleDelete}>
          Supprimer
        </button>
      </div>
    </li>
  );
}
