import Note from "../models/Note.js";

// Express 4 ne rattrape pas les rejets de promesses tout seul: une erreur non capturee dans un
// handler async laisserait la requete sans reponse jusqu'au timeout du navigateur.
// D'ou le try/catch systematique qui passe la main a next, donc au middleware d'erreur.

export async function listNotes(req, res, next) {
  try {
    const notes = await Note.find().sort({ updatedAt: -1 });
    res.json(notes);
  } catch (error) {
    next(error);
  }
}

export async function getNote(req, res, next) {
  try {
    const note = await Note.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ message: "Note introuvable" });
    }
    res.json(note);
  } catch (error) {
    next(error);
  }
}

export async function createNote(req, res, next) {
  try {
    // On ne passe pas req.body tel quel a Note.create: on choisit explicitement les champs
    // acceptes, sinon un client curieux pourrait tenter d'ecrire des proprietes non prevues.
    const note = await Note.create({
      title: req.body.title,
      content: req.body.content
    });
    res.status(201).json(note);
  } catch (error) {
    next(error);
  }
}

export async function updateNote(req, res, next) {
  try {
    const note = await Note.findByIdAndUpdate(
      req.params.id,
      { title: req.body.title, content: req.body.content },
      // new renvoie le document apres modification et non la version d'avant.
      // runValidators est indispensable: par defaut les validateurs du schema sont ignores
      // sur une mise a jour, un titre de 500 caracteres passerait sans broncher.
      { new: true, runValidators: true }
    );
    if (!note) {
      return res.status(404).json({ message: "Note introuvable" });
    }
    res.json(note);
  } catch (error) {
    next(error);
  }
}

export async function deleteNote(req, res, next) {
  try {
    const note = await Note.findByIdAndDelete(req.params.id);
    if (!note) {
      return res.status(404).json({ message: "Note introuvable" });
    }
    // 204 signifie "c'est fait, et il n'y a rien a renvoyer". On n'envoie donc aucun corps,
    // le client devra en tenir compte au moment de lire la reponse.
    res.status(204).end();
  } catch (error) {
    next(error);
  }
}
