// Cet import doit rester la toute premiere ligne du fichier. Les modules ES sont evalues
// dans l'ordre des imports, donc dotenv remplit process.env avant que db.js ne soit charge.
import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";

const app = express();

// Sans ce middleware, req.body reste undefined sur les requetes POST et PUT.
// Express ne lit pas le corps de la requete tout seul, il faut lui dire quel format attendre.
app.use(express.json());

// readyState vaut 1 quand la connexion est etablie. Exposer cette information dans /api/health
// permet de distinguer un serveur qui repond d'un serveur reellement capable de lire la base.
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    db: mongoose.connection.readyState === 1 ? "up" : "down"
  });
});

// L'hebergeur impose presque toujours son propre port via process.env.PORT.
// Le 4000 n'est qu'un repli confortable pour la machine de developpement.
const port = process.env.PORT || 4000;

try {
  await connectDB();
  app.listen(port, () => {
    console.log(`Serveur demarre sur http://localhost:${port}`);
  });
} catch (error) {
  // Un serveur qui repondrait 500 a chaque requete serait pire qu'un serveur qui ne demarre pas.
  // Le code de sortie 1 signale l'echec a nodemon, a Docker ou a l'hebergeur.
  console.error("Impossible de demarrer le serveur:", error.message);
  process.exit(1);
}
