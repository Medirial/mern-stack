import { useState } from "react";
import { FILES_ORIGIN } from "../services/api.js";

export default function NoteItem({ note, saving, onUpdate, onDelete, onAttach }) {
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

  async function handleFileChange(event) {
    const fichier = event.target.files[0];
    if (!fichier) {
      return;
    }

    await onAttach(note._id, fichier);

    // On vide l'input apres l'envoi: sans cela, reselectionner le meme fichier ne declencherait
    // aucun change et l'utilisateur croirait que le bouton ne repond plus.
    event.target.value = "";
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
          {/* saving vient du parent et vaut vrai des qu'une ecriture est en cours, y compris
              sur une autre note. C'est volontairement grossier, mais aucun envoi ne se croise. */}
          <button type="button" onClick={handleSave} disabled={saving}>
            Enregistrer
          </button>
          <button type="button" onClick={handleCancel} disabled={saving}>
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
      {/* Le document ne stocke que le nom du fichier, l'URL complete est reconstruite ici.
          C'est aussi ce qui permet de changer d'hebergement sans toucher a la base. */}
      {note.attachment && (
        <img
          className="note-image"
          src={`${FILES_ORIGIN}/uploads/${note.attachment}`}
          alt={`Piece jointe de ${note.title}`}
        />
      )}
      {/* La base ne connait qu'un instant absolu, sans pays ni format: la mise en forme est une
          decision d'affichage. On la fixe en fr-FR plutot que de suivre la locale du navigateur,
          qui donnerait une date differente d'un poste a l'autre. */}
      <small>Modifiee le {new Date(note.updatedAt).toLocaleString("fr-FR")}</small>
      <div className="note-attach">
        <input type="file" accept="image/*" onChange={handleFileChange} disabled={saving} />
      </div>
      <div className="note-actions">
        <button type="button" onClick={() => setEditing(true)} disabled={saving}>
          Modifier
        </button>
        <button type="button" onClick={handleDelete} disabled={saving}>
          Supprimer
        </button>
      </div>
    </li>
  );
}
