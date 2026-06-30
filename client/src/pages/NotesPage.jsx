import { useEffect, useState } from "react";
import {
  getNotes,
  createNote,
  updateNote,
  deleteNote,
  uploadAttachment
} from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import NoteForm from "../components/NoteForm.jsx";
import NoteList from "../components/NoteList.jsx";
import StatusMessage from "../components/StatusMessage.jsx";

// Le contenu de cette page vient de App.jsx, deplace tel quel. App ne conserve que la table
// des routes: une page par ecran, c'est ce qui rend le fichier de routes lisible d'un coup d'oeil.
export default function NotesPage() {
  const { user, signOut } = useAuth();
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
      setLoading(false);
    }
  }

  // Le test sur le jeton a disparu: ProtectedRoute garantit que cette page n'est montee
  // que pour un utilisateur authentifie, l'appel ne peut donc plus partir sans jeton.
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

  // Le serveur renvoie la note complete apres l'upload. On remplace l'element du tableau au lieu
  // de recharger la liste entiere: une seule note a change, inutile de refaire un GET complet.
  async function handleAttach(id, file) {
    setSaving(true);
    setError(null);
    try {
      const updated = await uploadAttachment(id, file);
      setNotes(notes.map((note) => (note._id === id ? updated : note)));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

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
        onAttach={handleAttach}
      />
    );
  }

  return (
    <main className="app">
      <header className="topbar">
        <h1>Mes notes</h1>
        <div className="topbar-user">
          {/* signOut vide le contexte, ProtectedRoute constate l'absence de jeton au rendu
              suivant et renvoie vers /login: aucune navigation manuelle n'est necessaire ici. */}
          <span>{user.email}</span>
          <button type="button" onClick={signOut}>
            Deconnexion
          </button>
        </div>
      </header>
      <NoteForm onCreate={handleCreate} saving={saving} />
      {renderContent()}
    </main>
  );
}
