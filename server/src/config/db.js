import mongoose from "mongoose";

export async function connectDB() {
  const uri = process.env.MONGODB_URI;

  // On echoue tot et avec un message lisible. Sans cette garde, mongoose.connect recevrait
  // undefined et remonterait une erreur beaucoup moins parlante pour l'apprenant.
  if (!uri) {
    throw new Error(
      "La variable MONGODB_URI est absente. Copiez server/.env.example vers server/.env et renseignez-la."
    );
  }

  const connexion = await mongoose.connect(uri);

  // Afficher l'hote evite le grand classique: croire qu'on travaille sur la base locale
  // alors que le .env pointe encore sur un cluster distant.
  console.log(`MongoDB connecte sur ${connexion.connection.host}`);
}
