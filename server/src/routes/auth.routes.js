import express from "express";
import { register, login } from "../controllers/auth.controller.js";

const router = express.Router();

// Ce routeur restera public: on ne peut pas exiger d'etre authentifie pour creer son compte.
router.post("/register", register);
router.post("/login", login);

export default router;
