import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import "./index.css";

// AuthProvider enveloppe App et non l'inverse: un contexte n'est lisible que par les composants
// situes sous son fournisseur. Le placer ici, a la racine, le rend accessible partout.
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
);
