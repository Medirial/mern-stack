import Note from "../models/Note.js";

// Express 4 ne rattrape pas les rejets de promesses tout seul: une erreur non capturee dans un
// handler async laisserait la requete sans reponse jusqu'au timeout du navigateur.
// D'ou le try/catch systematique qui passe la main a next, donc au middleware d'erreur.

// Les caracteres speciaux d'une expression reguliere sont neutralises avant construction du
// motif. Sans cela, une recherche sur "(((((a" ferait travailler le moteur pendant des secondes,
// et un motif bien choisi suffirait a saturer le serveur.
function echapperRegExp(valeur) {
  return valeur.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listNotes(req, res, next) {
  try {
    // Tout ce qui vient de req.query est une chaine, ou undefined, ou n'importe quoi. On le
    // convertit et on le borne: un limit=100000 viderait la memoire du serveur d'un seul appel.
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";

    const filtre = { owner: req.userId };

    if (q !== "") {
      const motif = new RegExp(echapperRegExp(q), "i");
      filtre.$or = [{ title: motif }, { content: motif }];
    }

    // Les deux requetes sont independantes: les lancer en parallele coute le temps de la plus
    // lente au lieu de la somme des deux. Elles partagent le meme filtre, donc le meme decompte.
    const [items, total] = await Promise.all([
      Note.find(filtre)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Note.countDocuments(filtre)
    ]);

    // La reponse n'est plus un tableau nu: le client a besoin du total pour dessiner sa pagination.
    res.json({
      items,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    });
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
