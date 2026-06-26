import { useEffect, useState } from "react";

export default function App() {
  const [notes, setNotes] = useState([]);

  // Le tableau de dependances vide est essentiel: l'effet ne s'execute qu'apres le premier rendu.
  // Sans lui, setNotes declencherait un nouveau rendu, qui relancerait l'effet, en boucle infinie.
  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/notes`)
      .then((response) => response.json())
      .then((data) => setNotes(data))
      .catch((error) => console.error(error));
  }, []);

  // L'appel reseau est ecrit directement dans le composant pour l'instant. C'est volontaire:
  // on verra a l'etape suivante pourquoi il faut le sortir dans un module de service.
  return (
    <main className="app">
      <h1>Mes notes</h1>
      <ul className="note-list">
        {notes.map((note) => (
          <li key={note._id} className="note">
            <h2>{note.title}</h2>
            <p>{note.content}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
