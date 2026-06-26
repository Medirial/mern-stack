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
    }
  },
  // timestamps ajoute et maintient createdAt et updatedAt tout seul.
  // C'est ce updatedAt qui servira a trier les notes de la plus recemment modifiee a la plus ancienne.
  { timestamps: true }
);

// Mongoose derive le nom de la collection du nom du modele: "Note" donne la collection "notes".
export default mongoose.model("Note", noteSchema);
