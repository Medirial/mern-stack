import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // On fige le port au lieu de laisser Vite en choisir un libre: l'origine du client doit
    // correspondre exactement a celle autorisee par le middleware cors cote serveur.
    port: 5173
  }
});
