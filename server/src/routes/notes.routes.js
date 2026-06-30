import express from "express";
import {
  listNotes,
  getNote,
  createNote,
  updateNote,
  deleteNote,
  attachFile
} from "../controllers/notes.controller.js";
import { requireAuth } from "../middlewares/auth.js";
import { upload } from "../middlewares/upload.js";

const router = express.Router();

// router.use place le middleware devant toutes les routes declarees ensuite. Une seule ligne
// ferme donc l'API entiere, et on ne risque pas d'oublier de proteger une route ajoutee plus tard.
router.use(requireAuth);

// Un routeur est une mini application montee sur un prefixe. Les chemins ecrits ici sont
// donc relatifs: "/" correspondra a /api/notes une fois le routeur monte dans server.js.
// Il separe aussi le "quoi" du "comment": ce fichier decrit la surface HTTP, le controleur
// decrit le travail. On lit ainsi l'API entiere sans ouvrir une seule fonction metier.
router.get("/", listNotes);
router.post("/", createNote);
router.get("/:id", getNote);
router.put("/:id", updateNote);
router.delete("/:id", deleteNote);

// upload.single lit un corps multipart et n'en retient qu'un seul champ fichier, ici "file".
// Le nom doit correspondre exactement a celui utilise cote client dans le FormData.
router.post("/:id/attachment", upload.single("file"), attachFile);

export default router;
