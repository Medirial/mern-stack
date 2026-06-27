import { useState } from "react";

export default function NoteForm({ onCreate, saving }) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  // Champs controles: la valeur affichee vient toujours de l'etat React, jamais du DOM.
  // C'est ce qui permet de vider les champs apres l'envoi en une simple affectation d'etat.
  async function handleSubmit(event) {
    // Sans cet appel, le navigateur rechargerait la page et l'application repartirait de zero.
    event.preventDefault();
    await onCreate({ title, content });
    setTitle("");
    setContent("");
  }

  // On refuse le titre compose uniquement d'espaces, exactement comme le fait le trim du schema
  // Mongoose. saving s'ajoute a la condition: sans lui, un double clic creerait deux notes.
  const submitDisabled = title.trim() === "" || saving;

  return (
    <form className="note-form" onSubmit={handleSubmit}>
      <input
        type="text"
        placeholder="Titre"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <textarea
        rows="3"
        placeholder="Contenu"
        value={content}
        onChange={(event) => setContent(event.target.value)}
      />
      <button type="submit" disabled={submitDisabled}>
        {saving ? "Envoi en cours..." : "Ajouter la note"}
      </button>
    </form>
  );
}
