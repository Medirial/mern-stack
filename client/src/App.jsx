import { useEffect, useState } from "react";
import { getNotes, createNote, updateNote, deleteNote } from "./services/api.js";
import NoteForm from "./components/NoteForm.jsx";
import NoteList from "./components/NoteList.jsx";

export default function App() {
  const [notes, setNotes] = useState([]);

  useEffect(() => {
    getNotes()
      .then((data) => setNotes(data))
      .catch((error) => console.error(error));
  }, []);

  async function handleCreate(data) {
    const note = await createNote(data);
    setNotes([note, ...notes]);
  }

  async function handleUpdate(id, data) {
    const updated = await updateNote(id, data);
    // map reconstruit le tableau en remplacant la seule note concernee. Comparer les _id
    // est indispensable: la position dans le tableau n'a rien de garanti.
    setNotes(notes.map((note) => (note._id === id ? updated : note)));
  }

  async function handleDelete(id) {
    await deleteNote(id);
    // On ne recharge pas toute la liste apres coup: le serveur a confirme la suppression,
    // retirer l'element localement suffit et evite un aller retour reseau.
    setNotes(notes.filter((note) => note._id !== id));
  }

  return (
    <main className="app">
      <h1>Mes notes</h1>
      <NoteForm onCreate={handleCreate} />
      <NoteList notes={notes} onUpdate={handleUpdate} onDelete={handleDelete} />
    </main>
  );
}
