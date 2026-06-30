import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

// Ce composant n'affiche rien par lui meme: il sert de garde devant un groupe de routes.
// Outlet est l'emplacement ou react-router injectera la route enfant qui correspond a l'URL.
export default function ProtectedRoute() {
  const { token } = useAuth();

  // replace remplace l'entree courante dans l'historique au lieu d'en ajouter une. Sans lui,
  // le bouton Precedent ramenerait sur /notes, qui redirigerait aussitot vers /login.
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
