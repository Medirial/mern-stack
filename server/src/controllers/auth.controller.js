import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

// La convention veut que "sub" (subject) porte l'identifiant du titulaire du jeton. Le contenu
// d'un JWT est signe mais pas chiffre: tout le monde peut le lire, on n'y met donc rien de sensible.
function signToken(user) {
  return jwt.sign({ sub: user.id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d"
  });
}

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
    // Le jeton est joint des l'inscription: l'utilisateur est connecte sans avoir a se reconnecter.
    res.status(201).json({
      token: signToken(user),
      user: { id: user.id, email: user.email }
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email et mot de passe sont obligatoires" });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });

    // Email inconnu et mot de passe faux donnent volontairement la meme reponse. Distinguer les
    // deux cas transformerait le formulaire de connexion en outil pour savoir qui a un compte ici.
    if (!user) {
      return res.status(401).json({ message: "Identifiants invalides" });
    }

    const motDePasseValide = await bcrypt.compare(password, user.passwordHash);
    if (!motDePasseValide) {
      return res.status(401).json({ message: "Identifiants invalides" });
    }

    res.json({
      token: signToken(user),
      user: { id: user.id, email: user.email }
    });
  } catch (error) {
    next(error);
  }
}

// requireAuth a deja verifie la signature du jeton et pose req.userId. On recharge quand meme
// l'utilisateur en base plutot que de renvoyer ce que porte le jeton: un compte peut avoir ete
// supprime depuis, et un jeton reste valide jusqu'a son expiration.
export async function me(req, res, next) {
  try {
    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({ message: "Utilisateur introuvable" });
    }

    res.json({ user: { id: user.id, email: user.email } });
  } catch (error) {
    next(error);
  }
}
