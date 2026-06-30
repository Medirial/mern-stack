import express from "express";
import { register, login, me } from "../controllers/auth.controller.js";
import { requireAuth } from "../middlewares/auth.js";

const router = express.Router();

// Ce routeur restera public: on ne peut pas exiger d'etre authentifie pour creer son compte.
router.post("/register", register);
router.post("/login", login);

// Seule route protegee de ce routeur, d'ou le middleware place sur la ligne plutot qu'un
// router.use global qui fermerait aussi l'inscription et la connexion.
// Elle sert au client a savoir a qui appartient un jeton retrouve dans le navigateur.
router.get("/me", requireAuth, me);

export default router;
