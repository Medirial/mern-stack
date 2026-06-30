import { createContext, useContext, useEffect, useState } from "react";
import {
  login as loginRequest,
  register as registerRequest,
  getMe,
  setAuthToken,
  setOnUnauthorized
} from "../services/api.js";

const AuthContext = createContext(null);

// La cle est isolee dans une constante: elle est utilisee a trois endroits et une faute de frappe
// dans l'un d'eux donnerait une session qui ne se restaure jamais, sans aucune erreur visible.
const STORAGE_KEY = "token";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  // Tant que la restauration n'a pas rendu son verdict, on ne sait pas encore si l'utilisateur
  // est connecte. Cet etat evite de traiter "je ne sais pas encore" comme "non connecte".
  const [initializing, setInitializing] = useState(true);

  // Deux endroits recoivent le jeton: le service HTTP, pour l'envoyer dans l'entete, et l'etat
  // React, pour declencher un nouveau rendu. Le localStorage s'ajoute pour survivre au rechargement.
  function appliquerSession(data) {
    setAuthToken(data.token);
    localStorage.setItem(STORAGE_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
  }

  async function signIn(credentials) {
    const data = await loginRequest(credentials);
    appliquerSession(data);
  }

  async function signUp(credentials) {
    const data = await registerRequest(credentials);
    appliquerSession(data);
  }

  function signOut() {
    setAuthToken(null);
    localStorage.removeItem(STORAGE_KEY);
    setToken(null);
    setUser(null);
  }

  useEffect(() => {
    // Le jeton stocke peut etre expire ou signe avec un ancien secret. On ne le croit donc pas
    // sur parole: c'est le serveur qui tranche en repondant, ou non, a /auth/me.
    async function restaurerSession() {
      const jetonStocke = localStorage.getItem(STORAGE_KEY);

      if (!jetonStocke) {
        setInitializing(false);
        return;
      }

      setAuthToken(jetonStocke);

      try {
        const data = await getMe();
        setToken(jetonStocke);
        setUser(data.user);
      } catch (error) {
        localStorage.removeItem(STORAGE_KEY);
        setAuthToken(null);
      } finally {
        setInitializing(false);
      }
    }

    // Le service appellera signOut des qu'une reponse portera un 401, y compris longtemps
    // apres le demarrage, quand le jeton expirera pendant que l'onglet est reste ouvert.
    setOnUnauthorized(signOut);
    restaurerSession();
  }, []);

  const value = { user, token, initializing, signIn, signUp, signOut };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  // Sans cette garde, un composant place hors du provider recevrait null et echouerait plus loin
  // sur un "cannot read properties of null", loin de la vraie cause du probleme.
  if (context === null) {
    throw new Error("useAuth doit etre appele a l'interieur d'un AuthProvider");
  }

  return context;
}
