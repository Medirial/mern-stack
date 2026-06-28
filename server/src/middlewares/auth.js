import jwt from "jsonwebtoken";

export function requireAuth(req, res, next) {
  const header = req.headers.authorization;

  // Le schema "Bearer <jeton>" est la convention HTTP pour un jeton porteur. On refuse tout
  // ce qui ne la respecte pas plutot que d'essayer de deviner ce que le client a voulu envoyer.
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Authentification requise" });
  }

  const token = header.slice("Bearer ".length);

  try {
    // jwt.verify controle la signature et la date d'expiration. Un jeton modifie, meme d'un
    // seul caractere, ne correspondra plus a la signature calculee avec JWT_SECRET.
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    // On ne pose que l'identifiant sur la requete. Recharger l'utilisateur en base a chaque
    // requete serait plus complet, mais couterait une lecture supplementaire pour rien ici.
    req.userId = payload.sub;
    next();
  } catch (error) {
    res.status(401).json({ message: "Session invalide ou expiree" });
  }
}
