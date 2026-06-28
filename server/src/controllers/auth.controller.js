import bcrypt from "bcryptjs";
import User from "../models/User.js";

export async function register(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email et mot de passe sont obligatoires" });
    }

    // Une longueur minimale est le garde-fou le plus simple. On la verifie ici plutot que dans
    // le schema car le schema ne voit jamais le mot de passe en clair, seulement son hash.
    if (password.length < 8) {
      return res
        .status(400)
        .json({ message: "Le mot de passe doit contenir au moins 8 caracteres" });
    }

    const existant = await User.findOne({ email: email.toLowerCase().trim() });
    if (existant) {
      // 409 Conflict decrit exactement la situation: la requete est valide mais entre en conflit
      // avec l'etat actuel de la ressource.
      return res.status(409).json({ message: "Un compte existe deja avec cet email" });
    }

    // Le second argument est le cout du hachage. 10 tours representent le compromis habituel:
    // assez lent pour decourager une attaque par force brute, assez rapide pour une connexion.
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({ email, passwordHash });

    // On construit la reponse champ par champ. Renvoyer l'utilisateur entier exposerait
    // le passwordHash, qui n'a strictement rien a faire hors de la base.
    res.status(201).json({ user: { id: user.id, email: user.email } });
  } catch (error) {
    next(error);
  }
}
