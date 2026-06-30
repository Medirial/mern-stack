import { Link, Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import NotesPage from "./pages/NotesPage.jsx";

function NotFoundPage() {
  return (
    <main className="app">
      <h1>Page introuvable</h1>
      {/* Link, et non une balise a: un vrai lien rechargerait toute l'application depuis
          le serveur, alors que Link se contente de changer l'URL et de rejouer les routes. */}
      <Link to="/">Retour a l'accueil</Link>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/notes" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Une route sans path sert uniquement a envelopper ses enfants. Toutes les routes
          privees ajoutees plus tard n'auront qu'a etre glissees dans ce bloc. */}
      <Route element={<ProtectedRoute />}>
        <Route path="/notes" element={<NotesPage />} />
      </Route>

      {/* Le chemin * attrape tout ce qui n'a correspondu a rien au dessus. Il doit rester
          en dernier, react-router retient la premiere route qui correspond. */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
