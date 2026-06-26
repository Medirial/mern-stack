import { useEffect, useState } from "react";
import { getNotes } from "./services/api.js";
import NoteList from "./components/NoteList.jsx";

export default function App() {
  const [notes, setNotes] = useState([]);

  // Le composant ne sait plus rien du transport: ni l'URL, ni la methode, ni le format.
  // Il demande des notes, il en recoit. C'est tout l'interet du module de service.
  useEffect(() => {
    getNotes()
      .then((data) => setNotes(data))
      .catch((error) => console.error(error));
  }, []);

  return (
    <main className="app">
      <h1>Mes notes</h1>
      <NoteList notes={notes} />
    </main>
  );
}
