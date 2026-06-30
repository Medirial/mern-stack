import mongoose from "mongoose";

const noteSchema = new mongoose.Schema(
  {
    // trim est important ici: sans lui, un titre compose uniquement d'espaces passerait
    // la contrainte required tout en s'affichant vide dans l'interface.
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    // Une note sans corps est un cas legitime, on met donc une valeur par defaut
    // plutot qu'une contrainte. Le document aura toujours le champ, jamais undefined.
    content: {
      type: String,
      default: ""
    },
    // On stocke le nom du fichier, pas un chemin absolu ni une URL complete. Deplacer le dossier
    // ou changer de domaine ne demandera alors aucune migration des documents existants.
    attachment: {
      type: String,
      default: null
    },
    // Le proprietaire est obligatoire: une note sans owner serait invisible pour tout le monde
    // et impossible a rattacher apres coup. L'index accelere le filtrage, qui a lieu sur chaque
    // requete de liste puisque toutes les lectures sont desormais restreintes a un utilisateur.
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    }
  },
  // timestamps ajoute et maintient createdAt et updatedAt tout seul.
  // C'est ce updatedAt qui servira a trier les notes de la plus recemment modifiee a la plus ancienne.
  { timestamps: true }
);

// Mongoose derive le nom de la collection du nom du modele: "Note" donne la collection "notes".
export default mongoose.model("Note", noteSchema);
