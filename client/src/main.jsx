import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./index.css";

// StrictMode n'existe qu'en developpement: il monte, demonte puis remonte les composants pour
// faire ressortir les effets mal nettoyes. Un double appel reseau au demarrage est donc normal ici.
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
