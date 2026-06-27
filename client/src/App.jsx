import { useEffect, useState } from "react";
import { getNotes, createNote, updateNote, deleteNote } from "./services/api.js";
import NoteForm from "./components/NoteForm.jsx";
import NoteList from "./components/NoteList.jsx";
import StatusMessage from "./components/StatusMessage.jsx";

export default function App() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // saving couvre les ecritures. On le distingue de loading car il ne doit pas faire disparaitre
  // la liste affichee, seulement empecher un deuxieme envoi pendant que le premier voyage.
  const [saving, setSaving] = useState(false);

  // La fonction est nommee et sortie du useEffect pour pouvoir etre rappelee par le bouton Reessayer.
  async function loadNotes() {
    setLoading(true);
    setError(null);
    try {
      const data = await getNotes();
      setNotes(data);
    } catch (err) {
      setError(err.message);
    } finally {
      // finally s'execute que l'appel ait reussi ou echoue. Poser loading a false dans les deux
      // branches fonctionnerait aussi, mais on finirait tot ou tard par oublier une branche.
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotes();
  }, []);

  async function handleCreate(data) {
    setSaving(true);
    setError(null);
    try {
      const note = await createNote(data);
      setNotes([note, ...notes]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate(id, data) {
    setSaving(true);
    setError(null);
    try {
      const updated = await updateNote(id, data);
      setNotes(notes.map((note) => (note._id === id ? updated : note)));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    setSaving(true);
    setError(null);
    try {
      await deleteNote(id);
      setNotes(notes.filter((note) => note._id !== id));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // Les quatre etats possibles sont traites explicitement. Une erreur avalee dans la console
  // laisse un utilisateur devant une page vide sans savoir ce qui s'est passe.
  function renderContent() {
    if (loading) {
      return <StatusMessage type="info">Chargement des notes...</StatusMessage>;
    }

    if (error) {
      return (
        <StatusMessage type="error">
          {error}{" "}
          <button type="button" onClick={loadNotes}>
            Reessayer
          </button>
        </StatusMessage>
      );
    }

    if (notes.length === 0) {
      return <StatusMessage type="info">Aucune note pour le moment</StatusMessage>;
    }

    return (
      <NoteList
        notes={notes}
        saving={saving}
        onUpdate={handleUpdate}
        onDelete={handleDelete}
      />
    );
  }

  return (
    <main className="app">
      <h1>Mes notes</h1>
      <NoteForm onCreate={handleCreate} saving={saving} />
      {renderContent()}
    </main>
  );
}
