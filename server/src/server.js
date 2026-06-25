import express from "express";

const app = express();

// Sans ce middleware, req.body reste undefined sur les requetes POST et PUT.
// Express ne lit pas le corps de la requete tout seul, il faut lui dire quel format attendre.
app.use(express.json());

// On commence toujours par une route de sante. Si elle repond, on sait que le serveur ecoute
// et que le routage fonctionne, ce qui evite de chercher un bug de code alors que rien ne tourne.
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// L'hebergeur impose presque toujours son propre port via process.env.PORT.
// Le 4000 n'est qu'un repli confortable pour la machine de developpement.
const port = process.env.PORT || 4000;

app.listen(port, () => {
  console.log(`Serveur demarre sur http://localhost:${port}`);
});
