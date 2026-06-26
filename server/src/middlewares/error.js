export function notFound(req, res) {
  res.status(404).json({ message: "Route introuvable" });
}

// Attention a la signature: Express reconnait un gestionnaire d'erreurs au fait qu'il declare
// quatre parametres. Retirer next, meme inutilise, transformerait cette fonction en middleware
// ordinaire qui ne serait jamais appele.
export function errorHandler(err, req, res, next) {
  // Un titre trop long ou manquant est une faute du client, pas du serveur: 400 et non 500.
  if (err.name === "ValidationError") {
    return res.status(400).json({ message: err.message });
  }

  // CastError arrive quand l'identifiant fourni n'a pas la forme d'un ObjectId MongoDB.
  // Sans ce cas, une URL comme /api/notes/abc renverrait une erreur serveur alarmante.
  if (err.name === "CastError") {
    return res.status(400).json({ message: "Identifiant invalide" });
  }

  console.error(err);
  // Le client recoit toujours la meme forme { message }, ce qui simplifiera enormement
  // le code de gestion des erreurs cote React.
  res.status(500).json({ message: "Erreur serveur" });
}
