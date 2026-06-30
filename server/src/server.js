// Cet import doit rester la toute premiere ligne du fichier. Les modules ES sont evalues
// dans l'ordre des imports, donc dotenv remplit process.env avant que db.js ne soit charge.
import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import notesRoutes from "./routes/notes.routes.js";
import authRoutes from "./routes/auth.routes.js";
import { notFound, errorHandler } from "./middlewares/error.js";
import { uploadsDir } from "./middlewares/upload.js";

const app = express();

// Le navigateur bloque par defaut une requete partant de http://localhost:5173 vers
// http://localhost:4000: ce sont deux origines differentes. Ce middleware ajoute les entetes
// qui autorisent explicitement l'origine du client. On la lit dans l'environnement plutot que
// de l'ecrire en dur, car elle changera en production.
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));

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

// Les fichiers televerses sont servis tels quels, sans passer par un controleur. Ils ne sont
// pas proteges par le jeton: qui connait le nom du fichier peut le lire, ce qui est acceptable
// ici puisque ces noms sont aleatoires, mais serait a revoir pour des documents sensibles.
app.use("/uploads", express.static(uploadsDir));

app.use("/api/auth", authRoutes);
app.use("/api/notes", notesRoutes);

// L'ordre compte enormement: Express parcourt les middlewares dans l'ordre de declaration.
// notFound doit donc venir apres toutes les routes, et errorHandler tout a la fin
// puisque c'est lui qui recoit ce que les next(error) lui envoient.
app.use(notFound);
app.use(errorHandler);

const port = process.env.PORT || 4000;

// Sans secret, jwt.sign echouerait a la premiere connexion et le serveur repondrait 500 sans
// que rien n'explique pourquoi. On prefere refuser de demarrer, tout de suite et clairement.
if (!process.env.JWT_SECRET) {
  console.error(
    "La variable JWT_SECRET est absente. Copiez server/.env.example vers server/.env et renseignez-la."
  );
  process.exit(1);
}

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
