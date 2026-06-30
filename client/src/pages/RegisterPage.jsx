import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import AuthForm from "../components/AuthForm.jsx";

export default function RegisterPage() {
  const { token } = useAuth();
  const navigate = useNavigate();

  if (token) {
    return <Navigate to="/notes" replace />;
  }

  // L'inscription connecte directement, puisque le serveur renvoie deja un jeton avec le 201.
  // La destination apres succes est donc la meme que pour la connexion.
  return (
    <main className="app">
      <h1>Mes notes</h1>
      <AuthForm
        mode="register"
        onSuccess={() => navigate("/notes")}
        onToggleMode={() => navigate("/login")}
      />
    </main>
  );
}
