import { useEffect, useState } from "react";
import { getNotes, createNote } from "./services/api.js";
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
    // On insere la note renvoyee par le serveur, pas celle saisie dans le formulaire:
    // elle seule porte l'_id, createdAt et updatedAt generes par MongoDB.
    const note = await createNote(data);

    // Un nouveau tableau, jamais notes.push(...): React compare les references pour decider
    // s'il doit rendre a nouveau, une mutation en place passerait totalement inapercue.
    setNotes([note, ...notes]);
  }

  return (
    <main className="app">
      <h1>Mes notes</h1>
      <NoteForm onCreate={handleCreate} />
      <NoteList notes={notes} />
    </main>
  );
}
