import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import "./index.css";

// Rappel utile maintenant que les pages chargent des donnees: StrictMode n'agit qu'en
// developpement et monte deux fois chaque composant. La requete de chargement part donc deux
// fois dans l'onglet reseau. Ce n'est pas un bug, et le build de production ne le fait pas.

// BrowserRouter est place a l'exterieur d'AuthProvider: le contexte d'authentification pourra
// ainsi utiliser les outils de navigation si besoin, alors que l'inverse serait impossible.
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
