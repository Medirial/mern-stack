import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import StatusMessage from "./StatusMessage.jsx";

export default function AuthForm({ mode, onToggleMode, onSuccess }) {
  const { signIn, signUp } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Un seul composant pour connexion et inscription: les deux formulaires ont les memes champs
  // et le meme traitement, seuls le libelle et la fonction appelee changent. Deux composants
  // separes auraient surtout duplique le code de gestion des erreurs.
  const connexion = mode === "login";

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (connexion) {
        await signIn({ email, password });
      } else {
        await signUp({ email, password });
      }
      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      // Le message vient du serveur: "Identifiants invalides", "Un compte existe deja...".
      // C'est tout l'interet d'avoir normalise les erreurs dans api.js des l'etape 05.
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const envoiImpossible = email.trim() === "" || password === "" || submitting;

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <h2>{connexion ? "Connexion" : "Creer un compte"}</h2>

      {error && <StatusMessage type="error">{error}</StatusMessage>}

      <input
        type="email"
        placeholder="Adresse email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      {/* type="password" ne protege rien sur le reseau, il masque simplement la saisie a l'ecran.
          C'est HTTPS, en production, qui empeche de lire le mot de passe en transit. */}
      <input
        type="password"
        placeholder="Mot de passe"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <button type="submit" disabled={envoiImpossible}>
        {submitting ? "Envoi en cours..." : connexion ? "Se connecter" : "S'inscrire"}
      </button>

      <button type="button" className="link-button" onClick={onToggleMode}>
        {connexion ? "Pas encore de compte ? S'inscrire" : "Deja un compte ? Se connecter"}
      </button>
    </form>
  );
}
