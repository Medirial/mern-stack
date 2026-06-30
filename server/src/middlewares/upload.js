import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";

// __dirname n'existe pas en modules ES. On le reconstruit a partir de l'URL du fichier courant,
// sinon le chemin dependrait du dossier depuis lequel la commande node a ete lancee.
const dossierCourant = path.dirname(fileURLToPath(import.meta.url));
export const uploadsDir = path.join(dossierCourant, "..", "..", "uploads");

// Cette table sert deux fois: elle dit quels types sont acceptes, et elle impose l'extension
// que le fichier portera sur le disque. Rien de ce que le client envoie ne participe au nommage.
const extensionsParType = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp"
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // On ne reutilise jamais le nom envoye par le client: il pourrait contenir des "../" ou
    // ecraser un fichier existant. Horodatage plus tirage aleatoire rendent la collision improbable.
    const suffixe = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;

    // On aurait pu garder path.extname(file.originalname), mais alors un envoi declare image/png
    // et nomme "piege.html" atterrirait en .html dans un dossier servi par express.static, donc
    // renvoye en text/html et execute par le navigateur. L'extension vient de la table, point.
    const extension = extensionsParType[file.mimetype];
    cb(null, `${suffixe}${extension}`);
  }
});

export const upload = multer({
  storage,
  // Sans plafond, un seul envoi pourrait remplir le disque du serveur. Multer coupe la reception
  // des que la limite est depassee et signale l'erreur, il n'attend pas la fin du transfert.
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const typesAcceptes = Object.keys(extensionsParType);

    if (!typesAcceptes.includes(file.mimetype)) {
      // Le mimetype est declare par le client, il n'est donc pas une preuve. C'est un premier
      // filtre honnete, pas une securite: une verification serieuse lirait les premiers octets.
      // On rejette avec une MulterError pour que le middleware d'erreur reponde 400 et non 500.
      const erreur = new multer.MulterError("LIMIT_UNEXPECTED_FILE");
      erreur.message = "Seules les images PNG, JPEG et WebP sont acceptees";
      return cb(erreur);
    }

    cb(null, true);
  }
});
