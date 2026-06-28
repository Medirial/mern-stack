import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    // lowercase et trim normalisent l'email avant enregistrement, sinon " Alice@Mail.fr "
    // et "alice@mail.fr" cohabiteraient comme deux comptes distincts.
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    // Le champ s'appelle passwordHash et pas password. Ce n'est pas un detail: chaque relecture
    // du code rappelle ce qui est reellement stocke, et rend une erreur d'ecriture en clair visible.
    passwordHash: {
      type: String,
      required: true
    }
  },
  { timestamps: true }
);

// Attention, unique n'est pas un validateur Mongoose mais une demande d'index unique a MongoDB.
// L'index est cree en arriere plan au demarrage, on garde donc aussi un controle explicite
// dans le controleur pour repondre proprement en 409 plutot qu'en erreur de duplication brute.
export default mongoose.model("User", userSchema);
