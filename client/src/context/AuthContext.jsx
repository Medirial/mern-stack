import { createContext, useContext, useState } from "react";
import {
  login as loginRequest,
  register as registerRequest,
  setAuthToken
} from "../services/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);

  // Deux endroits recoivent le jeton: le service HTTP, pour l'envoyer dans l'entete, et l'etat
  // React, pour declencher un nouveau rendu. Oublier le premier donne des 401, oublier le second
  // laisse l'interface bloquee sur le formulaire de connexion.
  function appliquerSession(data) {
    setAuthToken(data.token);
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
    setToken(null);
    setUser(null);
  }

  const value = { user, token, signIn, signUp, signOut };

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
