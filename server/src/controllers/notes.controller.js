import Note from "../models/Note.js";

// Express 4 ne rattrape pas les rejets de promesses tout seul: une erreur non capturee dans un
// handler async laisserait la requete sans reponse jusqu'au timeout du navigateur.
// D'ou le try/catch systematique qui passe la main a next, donc au middleware d'erreur.

export async function listNotes(req, res, next) {
  try {
    const notes = await Note.find({ owner: req.userId }).sort({ updatedAt: -1 });
    res.json(notes);
  } catch (error) {
    next(error);
  }
}

export async function getNote(req, res, next) {
  try {
    // findOne avec les deux criteres plutot que findById suivi d'une comparaison: la note d'un
    // autre utilisateur renvoie donc 404 et non 403, ce qui ne revele meme pas son existence.
    const note = await Note.findOne({ _id: req.params.id, owner: req.userId });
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
      content: req.body.content,
      // owner vient du jeton verifie, jamais du corps de la requete. Faire confiance a un
      // req.body.owner permettrait a n'importe qui de deposer une note dans le compte d'un autre.
      owner: req.userId
    });
    res.status(201).json(note);
  } catch (error) {
    next(error);
  }
}

export async function updateNote(req, res, next) {
  try {
    const note = await Note.findOneAndUpdate(
      { _id: req.params.id, owner: req.userId },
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
    const note = await Note.findOneAndDelete({ _id: req.params.id, owner: req.userId });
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

export async function attachFile(req, res, next) {
  try {
    // multer a deja ecrit le fichier sur le disque quand ce handler s'execute. On verifie donc
    // la propriete de la note apres coup, et on refuse d'associer le fichier si elle n'est pas
    // a l'utilisateur. Le fichier orphelin reste sur le disque, un vrai projet le supprimerait.
    const note = await Note.findOne({ _id: req.params.id, owner: req.userId });

    if (!note) {
      return res.status(404).json({ message: "Note introuvable" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "Aucun fichier recu" });
    }

    note.attachment = req.file.filename;
    await note.save();

    res.json(note);
  } catch (error) {
    next(error);
  }
}
