import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import AuthForm from "../components/AuthForm.jsx";

export default function LoginPage() {
  const { token } = useAuth();
  const navigate = useNavigate();

  // Un utilisateur deja connecte n'a rien a faire sur le formulaire de connexion.
  if (token) {
    return <Navigate to="/notes" replace />;
  }

  // AuthForm n'a pas change: il ignore tout du routage et se contente d'appeler les callbacks
  // qu'on lui donne. C'est la page, qui elle connait react-router, qui decide ou aller ensuite.
  return (
    <main className="app">
      <h1>Mes notes</h1>
      <AuthForm
        mode="login"
        onSuccess={() => navigate("/notes")}
        onToggleMode={() => navigate("/register")}
      />
    </main>
  );
}
