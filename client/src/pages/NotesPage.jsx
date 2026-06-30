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
import SearchBar from "../components/SearchBar.jsx";
import Pagination from "../components/Pagination.jsx";
import StatusMessage from "../components/StatusMessage.jsx";

export default function NotesPage() {
  const { user, signOut } = useAuth();
  const [notes, setNotes] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function loadNotes() {
    setLoading(true);
    setError(null);
    try {
      // La reponse n'est plus un tableau: le serveur renvoie desormais un objet qui decrit
      // l'extrait renvoye. Oublier data.items donnerait une liste vide sans la moindre erreur.
      const data = await getNotes({ page, q: query });
      setNotes(data.items);
      setTotalPages(data.totalPages);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Le rechargement suit la page et la recherche. Le tableau de dependances remplace tout appel
  // manuel a loadNotes apres un changement de page: il suffit de poser le nouvel etat.
  useEffect(() => {
    loadNotes();
  }, [page, query]);

  function handleSearch(terme) {
    // Repartir de la page 1 est indispensable: rester en page 4 sur un resultat qui n'en compte
    // que deux afficherait une liste vide, ce que l'utilisateur lirait comme "aucun resultat".
    setPage(1);
    setQuery(terme);
  }

  async function handleCreate(data) {
    setSaving(true);
    setError(null);
    try {
      await createNote(data);
      // La liste affichee n'est qu'un extrait trie par updatedAt decroissant. Rustiner le tableau
      // local ferait diverger l'affichage de la page que le serveur renverrait vraiment: une note
      // modifiee doit remonter en tete, une creation peut chasser la derniere de la page.
      // Toutes les ecritures se terminent donc par un rechargement, sans exception.
      await loadNotes();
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
      await updateNote(id, data);
      await loadNotes();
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
      await loadNotes();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAttach(id, file) {
    setSaving(true);
    setError(null);
    try {
      await uploadAttachment(id, file);
      await loadNotes();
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
      // Deux situations tres differentes derriere une liste vide: un carnet neuf, ou une
      // recherche infructueuse. Le meme message pour les deux laisserait l'utilisateur perplexe.
      return (
        <StatusMessage type="info">
          {query === "" ? "Aucune note pour le moment" : `Aucun resultat pour "${query}"`}
        </StatusMessage>
      );
    }

    return (
      <>
        <NoteList
          notes={notes}
          saving={saving}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          onAttach={handleAttach}
        />
        <Pagination page={page} totalPages={totalPages} onChange={setPage} disabled={saving} />
      </>
    );
  }

  return (
    <main className="app">
      <header className="topbar">
        <h1>Mes notes</h1>
        <div className="topbar-user">
          <span>{user.email}</span>
          <button type="button" onClick={signOut}>
            Deconnexion
          </button>
        </div>
      </header>
      <NoteForm onCreate={handleCreate} saving={saving} />
      <SearchBar onSearch={handleSearch} disabled={loading} />
      {renderContent()}
    </main>
  );
}
