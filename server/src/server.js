// Cet import doit rester la toute premiere ligne du fichier. Les modules ES sont evalues
// dans l'ordre des imports, donc dotenv remplit process.env avant que db.js ne soit charge.
import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import notesRoutes from "./routes/notes.routes.js";
import authRoutes from "./routes/auth.routes.js";
import { notFound, errorHandler } from "./middlewares/error.js";
import { uploadsDir } from "./middlewares/upload.js";

// Une variable oubliee sur l'hebergeur produit des pannes difficiles a diagnostiquer: 500 a la
// connexion, base injoignable... On refuse donc de demarrer, en listant tout ce qui manque
// d'un coup plutot que de faire decouvrir les oublis un par un.
const variablesObligatoires = ["MONGODB_URI", "JWT_SECRET"];
const manquantes = variablesObligatoires.filter((nom) => !process.env[nom]);

if (manquantes.length > 0) {
  console.error(`Variables d'environnement manquantes: ${manquantes.join(", ")}`);
  console.error("Copiez server/.env.example vers server/.env et renseignez-les.");
  process.exit(1);
}

const dossierCourant = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.join(dossierCourant, "..", "..", "client", "dist");

const app = express();

// En production le client peut etre servi depuis plusieurs domaines, par exemple avec et sans
// www. cors accepte un tableau d'origines, il suffit donc de decouper la variable sur la virgule.
const originesAutorisees = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origine) => origine.trim());

app.use(cors({ origin: originesAutorisees }));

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

// Attention: ce dossier vit sur le disque de la machine qui execute le serveur. Sur un hebergeur
// a systeme de fichiers ephemere, il est vide a chaque redemarrage et les images disparaissent.
// Un vrai deploiement stockerait les fichiers sur un service externe de type S3.
app.use("/uploads", express.static(uploadsDir));

app.use("/api/auth", authRoutes);
app.use("/api/notes", notesRoutes);

// En production, un seul processus sert l'API et le client construit. En developpement on garde
// deux serveurs, car Vite apporte le rechargement a chaud que ce bloc ne saurait pas fournir.
if (process.env.NODE_ENV === "production") {
  app.use(express.static(clientDist));

  // Le navigateur qui rafraichit /notes demande cette URL au serveur, qui ne connait pas cette
  // route: sans ce renvoi vers index.html il repondrait 404 alors que la page existe cote React.
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/uploads")) {
      return next();
    }
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

// L'ordre compte enormement: Express parcourt les middlewares dans l'ordre de declaration.
// notFound doit donc venir apres toutes les routes, et errorHandler tout a la fin
// puisque c'est lui qui recoit ce que les next(error) lui envoient.
app.use(notFound);
app.use(errorHandler);

// L'hebergeur impose presque toujours le port par la variable PORT. Le 4000 n'est qu'un repli
// pour la machine de developpement, il ne sera jamais utilise en production.
const port = process.env.PORT || 4000;

try {
  await connectDB();
  app.listen(port, () => {
    console.log(`Serveur demarre sur le port ${port}`);
  });
} catch (error) {
  // Un serveur qui repondrait 500 a chaque requete serait pire qu'un serveur qui ne demarre pas.
  // Le code de sortie 1 signale l'echec a nodemon, a Docker ou a l'hebergeur.
  console.error("Impossible de demarrer le serveur:", error.message);
  process.exit(1);
}
