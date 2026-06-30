# Concepts

Ce document accompagne le cours etape par etape. Chaque section correspond a une branche du
depot et arrive en meme temps qu'elle: a la fin de l'etape 07, le fichier contient les sept
premieres sections et rien de plus.

Une section suit toujours le meme plan. Le probleme pose la situation concrete que l'etape doit
resoudre, le principe explique le mecanisme mis en jeu, la partie sur le projet renvoie aux
fichiers reellement livres, le piege courant signale l'erreur qui coute le plus de temps, et
l'exercice se termine par sa solution.

## 01 Un depot, deux applications, et un serveur Express en modules ES

### Le probleme

Une application MERN n'est pas un programme, c'est deux programmes qui se parlent. Le serveur
Node tourne sur un port, le client React sur un autre, et chacun a ses dependances, ses scripts
et son cycle de vie. Deux depots separes obligeraient a synchroniser deux historiques pour une
modification qui touche les deux cotes, ce qui est le cas la plupart du temps. Un seul dossier
avec un unique `package.json` melangerait `express` et `react` dans le meme `node_modules`, ce
qui rendrait impossible de savoir ce que le navigateur telecharge reellement.

### Le principe

Un monorepo garde un seul historique git et laisse chaque application autonome. La racine ne
porte aucune dependance, uniquement des scripts qui delegent aux sous-projets. L'option
`--prefix` de npm suffit pour cela: `npm --prefix server install` execute la commande comme si
le terminal etait dans `server`. Il n'y a volontairement pas de workspaces npm ici, car ils
hisseraient les dependances a la racine et masqueraient justement la separation que l'on veut
rendre visible.

Cote serveur, `"type": "module"` dans le `package.json` fait basculer Node en modules ES: on
ecrit `import` et `export`, pas `require`. C'est le meme systeme de modules que celui de React,
ce qui evite d'alterner deux syntaxes entre les deux dossiers.

### Dans le projet

Le `package.json` racine est prive, nomme `mern-notes`, et ne declare aucune dependance. Il
n'expose a cette etape que `install:server` et `dev:server`, les scripts client arrivant a
l'etape 04. Le `.gitignore` racine ignore `node_modules`, `.env` et `dist`, et un second
`.gitignore` dans `server` garde le sous-projet autonome.

`server/package.json` declare `"type": "module"`, `express` en `^4.19.2`, `nodemon` en
devDependance, puis les scripts `dev` (`nodemon src/server.js`) et `start`
(`node src/server.js`).

`server/src/server.js` tient en une vingtaine de lignes: instanciation de l'application,
`app.use(express.json())` pour que `req.body` soit rempli sur les requetes POST et PUT, une
route `GET /api/health` qui repond `{ status: "ok" }`, puis `app.listen` sur
`process.env.PORT || 4000`. La route de sante n'est pas decorative: quand une requete echoue
plus tard dans le cours, elle repond en une seconde a la question de savoir si le serveur ecoute.

### Piege courant

Melanger les deux systemes de modules. Avec `"type": "module"`, un `require("express")` echoue
avec `require is not defined in ES module scope`, et un `import` dans un fichier sans cette
option echoue avec `Cannot use import statement outside a module`. Le message ne designe jamais
le `package.json`, alors que c'est lui qui decide. Deuxieme variante du meme piege: en modules
ES, les chemins relatifs doivent porter leur extension, `import { connectDB } from "./config/db"`
ne resoudra pas, il faut `"./config/db.js"`.

### Exercice

Ajoutez au serveur une route `GET /api/version` qui renvoie le numero de version declare dans
`server/package.json`, sans le recopier en dur dans le code.

Solution. En modules ES, `import ... from "./package.json"` demande une assertion de type encore
instable. Le plus simple et le plus portable est de lire le fichier, en reconstruisant le chemin
a partir de l'URL du module courant puisque `__dirname` n'existe pas ici.

```js
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dossierCourant = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(
  await readFile(path.join(dossierCourant, "..", "package.json"), "utf8")
);

app.get("/api/version", (req, res) => {
  res.json({ version: pkg.version });
});
```

La lecture a lieu une seule fois au chargement du module, pas a chaque requete. Le `await` au
premier niveau du fichier est autorise parce que nous sommes en module ES, c'est le meme
mecanisme qui permettra a l'etape 02 d'ecrire `await connectDB()` avant `app.listen`.


## 02 Connexion a MongoDB et configuration par l'environnement

### Le probleme

Le serveur doit savoir ou se trouve la base. Ecrire `mongodb://127.0.0.1:27017/mern-notes` dans
le code fonctionne sur la machine de developpement et nulle part ailleurs: le jour ou l'on
pointe vers un cluster Atlas, il faut modifier une ligne de source, la commiter, et le mot de
passe du cluster se retrouve dans l'historique git. Il faut aussi decider quand ouvrir la
connexion. Un serveur qui accepte des requetes alors que la base est injoignable repond 500 a
tout, ce qui donne l'illusion d'un bug applicatif.

### Le principe

La configuration qui change d'une machine a l'autre sort du code et passe par des variables
d'environnement. `dotenv` lit un fichier `.env` et remplit `process.env` au demarrage. Le `.env`
reel n'est jamais commite, un `.env.example` versionne joue le role de modele: il documente les
variables attendues avec des valeurs de developpement inoffensives.

Pour la connexion, on applique le principe de l'echec rapide. Plutot que de laisser le serveur
demarrer et echouer requete par requete, on tente la connexion avant `app.listen` et on arrete
le processus avec un code de sortie non nul si elle echoue. C'est ce code de sortie que nodemon,
Docker ou un hebergeur interpretent pour signaler ou relancer.

### Dans le projet

`server/.env.example` contient `PORT=4000` et `MONGODB_URI=mongodb://127.0.0.1:27017/mern-notes`,
avec un commentaire rappelant que la meme variable accepte une chaine Atlas de la forme
`mongodb+srv://utilisateur:motdepasse@cluster.mongodb.net/mern-notes`.

`server/src/config/db.js` exporte `connectDB`. La fonction lit `process.env.MONGODB_URI`, jette
une erreur explicite si la variable est absente au lieu de laisser `mongoose.connect` recevoir
`undefined`, appelle `await mongoose.connect(uri)` et journalise
`connexion.connection.host`. Afficher l'hote evite le classique consistant a croire que l'on
travaille en local alors que le `.env` pointe encore sur un cluster distant.

Dans `server/src/server.js`, `import "dotenv/config"` est la toute premiere ligne du fichier.
Le demarrage devient un `try` autour de `await connectDB()` suivi de `app.listen`, avec un
`catch` qui journalise le message et appelle `process.exit(1)`. La route `GET /api/health`
renvoie desormais aussi `db: mongoose.connection.readyState === 1 ? "up" : "down"`, ce qui
distingue un serveur qui repond d'un serveur reellement capable de lire la base.

### Piege courant

Placer `import "dotenv/config"` apres les autres imports. En modules ES, tous les imports d'un
fichier sont resolus et evalues avant la premiere ligne de code du fichier, et dans l'ordre ou
ils sont ecrits. Si `./config/db.js` est importe avant dotenv, il est evalue avant que
`process.env` ne soit rempli. Ici cela passe inapercu, parce que `db.js` ne lit
`process.env.MONGODB_URI` qu'a l'interieur de la fonction, donc plus tard. Mais un module qui
lirait la variable au niveau superieur, par exemple `const uri = process.env.MONGODB_URI` en
haut du fichier, recevrait `undefined` sans le moindre message d'erreur.

### Exercice

Faites echouer volontairement la connexion en mettant un port inexistant dans `MONGODB_URI`,
par exemple `mongodb://127.0.0.1:27099/mern-notes`. Constatez le comportement, puis rendez
l'echec plus lisible en abaissant le delai d'attente de mongoose a cinq secondes.

Solution. Par defaut mongoose attend trente secondes avant de declarer le serveur introuvable,
et pendant ce temps rien ne s'affiche, ce qui donne l'impression que le processus est fige.
L'option `serverSelectionTimeoutMS` raccourcit cette attente.

```js
const connexion = await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
```

Le `catch` de `server.js` prend alors la main au bout de cinq secondes, affiche
`Impossible de demarrer le serveur:` suivi du message de mongoose, et le processus se termine
avec le code 1. Rien n'ecoute sur le port 4000, ce qui est exactement le comportement voulu:
mieux vaut un serveur absent qu'un serveur qui ment.


## 03 Schema Mongoose et API REST en trois couches

### Le probleme

MongoDB accepte n'importe quel document dans n'importe quelle collection. Rien ne l'empeche de
stocker une note dont le titre est un nombre, une autre sans titre du tout, une troisieme avec
un titre de dix mille caracteres. Cette liberte se paie plus tard, quand le client doit afficher
des donnees dont il ne peut rien presumer. Cote HTTP, le probleme miroir est l'entassement: si
chaque route contient sa validation, sa requete base et sa gestion d'erreur, `server.js` devient
un fichier de plusieurs centaines de lignes ou plus rien ne se trouve.

### Le principe

Mongoose ajoute une couche de schema au dessus de MongoDB. Le schema decrit les champs, leur
type, leurs contraintes et leurs valeurs par defaut, et refuse en amont ce qui ne s'y conforme
pas. C'est une discipline applicative, pas une contrainte de la base, mais elle suffit tant que
toutes les ecritures passent par l'application.

Cote Express, on separe trois responsabilites. Le routeur decrit la surface HTTP, c'est-a-dire
quelles URL existent et quelles methodes elles acceptent. Le controleur fait le travail. Le
middleware d'erreur traduit une exception en reponse HTTP, en un seul endroit. Ainsi la lecture
d'un fichier de routes donne l'API complete en quelques lignes.

### Dans le projet

`server/src/models/Note.js` definit `noteSchema` avec `title` (String, `required`, `trim`,
`maxlength: 120`) et `content` (String, `default: ""`), plus l'option `{ timestamps: true }`
qui ajoute et maintient `createdAt` et `updatedAt`. Le `trim` compte: sans lui un titre compose
uniquement d'espaces satisferait `required` tout en s'affichant vide.

`server/src/controllers/notes.controller.js` expose cinq handlers asynchrones. Chacun est
entoure d'un `try/catch` qui appelle `next(error)`, parce qu'Express 4 ne rattrape pas les
rejets de promesses: une erreur non capturee laisserait la requete sans reponse jusqu'au timeout
du navigateur. `createNote` ne passe pas `req.body` tel quel a `Note.create`, il choisit
explicitement `title` et `content`. `updateNote` utilise `{ new: true, runValidators: true }`.
`deleteNote` repond `204` sans corps.

`server/src/routes/notes.routes.js` monte les cinq routes sur un `express.Router`, avec des
chemins relatifs: `"/"` deviendra `/api/notes` une fois le routeur monte.

`server/src/middlewares/error.js` exporte `notFound` et `errorHandler`. Ce dernier traduit
`ValidationError` et `CastError` en `400`, et tout le reste en `500`, toujours au format
`{ message }`. Dans `server.js`, `app.use("/api/notes", notesRoutes)` precede `notFound` puis
`errorHandler`, dans cet ordre.

### Piege courant

Oublier `runValidators: true` sur une mise a jour. Par defaut, Mongoose n'applique les
validateurs du schema qu'a la creation: `findByIdAndUpdate` accepterait sans broncher un titre
de cinq cents caracteres, alors que `Note.create` l'aurait refuse. Deuxieme piege, la signature
du gestionnaire d'erreurs. Express reconnait un middleware d'erreur au fait qu'il declare quatre
parametres. Retirer `next` parce qu'il n'est pas utilise transforme `errorHandler` en middleware
ordinaire, qui ne sera jamais appele, et les erreurs repartent vers le gestionnaire par defaut
d'Express qui renvoie une page HTML.

### Exercice

Ajoutez au schema un champ `pinned` booleen, par defaut `false`, et faites remonter les notes
epinglees en tete de la liste.

Solution. Le champ se declare comme les autres, et le tri accepte plusieurs cles lues dans
l'ordre.

```js
// models/Note.js
pinned: { type: Boolean, default: false }

// controllers/notes.controller.js
const notes = await Note.find().sort({ pinned: -1, updatedAt: -1 });
```

`pinned: -1` place `true` avant `false`, puisque MongoDB ordonne `false` avant `true` en ordre
croissant. A tri egal sur `pinned`, `updatedAt: -1` reprend la main. Il reste a accepter le
champ dans `createNote` et `updateNote`, sans quoi il ne pourra jamais valoir autre chose que sa
valeur par defaut.


## 04 Deux origines, un navigateur, et le middleware CORS

### Le probleme

Le client React tourne sur `http://localhost:5173`, le serveur Express sur
`http://localhost:4000`. Pour le navigateur ce sont deux origines differentes, car une origine
est le triplet protocole, hote et port. Sa politique de meme origine lui interdit alors de
livrer au JavaScript la reponse d'une requete partie vers l'autre origine. La requete atteint
bien le serveur, celui-ci repond correctement, mais le navigateur jette la reponse et affiche
dans la console un message parlant de `Access-Control-Allow-Origin`. Rien dans les journaux du
serveur ne signale de probleme, ce qui rend la situation deroutante.

### Le principe

CORS est le mecanisme qui permet a un serveur de declarer quelles origines ont le droit de lire
ses reponses. Concretement il ajoute des entetes de reponse, et le navigateur les lit avant de
laisser passer les donnees. C'est bien le serveur qui autorise, pas le client qui s'autorise.
Le middleware `cors` d'Express pose ces entetes et repond aux requetes de verification
prealable que le navigateur envoie avant certaines requetes.

Cote client, Vite injecte au moment du build les variables d'environnement prefixees par
`VITE_`, et uniquement celles-la. Ce prefixe est une barriere volontaire: tout ce qui est
injecte finit dans du JavaScript telecharge par le navigateur, donc lisible par tout le monde.

### Dans le projet

`client` est un projet Vite avec React 18. `client/vite.config.js` fige `server.port` a `5173`
au lieu de laisser Vite choisir un port libre, precisement parce que cette origine doit
correspondre a celle autorisee cote serveur. `client/index.html` ne reference qu'un seul script,
`/src/main.jsx`, a partir duquel Vite construit tout le graphe de dependances.
`client/src/main.jsx` monte `App` dans `#root` a l'interieur de `React.StrictMode`.

`client/.env.example` contient `VITE_API_URL=http://localhost:4000/api`.

Cote serveur, `server/src/server.js` ajoute
`app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }))` avant le montage
des routes, et `CLIENT_URL` rejoint `server/.env.example`.

`client/src/App.jsx` detient un `useState` de notes et un `useEffect` a dependances vides qui
appelle directement `fetch` sur `import.meta.env.VITE_API_URL` suivi de `/notes`. L'appel
reseau est encore ecrit dans le composant, il sera extrait a l'etape 05. Le `package.json`
racine gagne `install:client`, `install:all` et `dev:client`.

### Piege courant

Croire qu'un double appel reseau au demarrage est un bug. `React.StrictMode` monte, demonte puis
remonte les composants en developpement, ce qui execute deux fois les effets et fait apparaitre
deux requetes dans l'onglet reseau. C'est voulu, cela sert a reveler les effets mal nettoyes, et
cela ne se produit pas en production. Autre piege du meme fichier, le tableau de dependances
vide de `useEffect`. L'omettre relance l'effet apres chaque rendu, donc apres chaque `setNotes`,
donc en boucle infinie contre le serveur.

### Exercice

Le serveur repond `404 { message: "Route introuvable" }` pour toute URL inconnue. Verifiez ce
qui se passe si `VITE_API_URL` contient une barre oblique finale, par exemple
`http://localhost:4000/api/`, puis rendez le client insensible a cette faute de frappe.

Solution. La concatenation produit alors `http://localhost:4000/api//notes`. Express ne
normalise pas le double separateur, aucune route ne correspond, et le client recoit un 404 dont
l'origine est invisible dans l'interface. On normalise la base une fois pour toutes, au moment
de la lire.

```js
const BASE_URL = import.meta.env.VITE_API_URL.replace(/\/$/, "");
```

Cette ligne trouvera sa place definitive dans `client/src/services/api.js` a l'etape suivante.
La regle generale vaut au dela de ce cas: une valeur venue de la configuration se normalise a
l'entree, une seule fois, pas a chaque utilisation.


## 05 Un module de service pour tous les appels reseau

### Le probleme

A l'etape precedente, `App.jsx` construisait lui meme l'URL, appelait `fetch`, lisait le JSON et
ignorait le code de statut. Repete dans chaque composant, ce bloc pose trois problemes. La base
de l'API est ecrite a autant d'endroits qu'il y a d'appels. Chaque composant doit se souvenir
des particularites du transport, par exemple qu'un `204` n'a pas de corps a lire. Et surtout,
`fetch` ne rejette pas sur un `404` ou un `500`: la promesse se resout normalement, `data`
contient alors `{ message: "Note introuvable" }`, et le composant l'affiche comme s'il
s'agissait d'une note.

### Le principe

On isole le transport dans un module unique qui expose des fonctions metier. Les composants
demandent des notes, ils en recoivent, ils ignorent tout de la methode HTTP et du format. Ce
module fait aussi la traduction inverse: il transforme une reponse en echec en exception
JavaScript, de sorte que le reste du code puisse utiliser `try/catch` normalement.

Cette normalisation a un cout d'ecriture unique et un benefice repete. Les etapes 12, 14, 15 et
16 ajouteront un entete d'authentification, une deconnexion automatique, la gestion du multipart
et des parametres de requete. Chaque fois, un seul fichier changera.

### Dans le projet

`client/src/services/api.js` definit `BASE_URL` a partir de `import.meta.env.VITE_API_URL` et
une fonction interne `request(path, options = {})`. Cette fonction pose l'entete
`Content-Type: application/json`, serialise `options.body` avec `JSON.stringify` quand un corps
est fourni, appelle `fetch`, renvoie `null` si le statut vaut `204`, lit sinon le corps en JSON,
puis jette une `Error` si `response.ok` est faux. Le message de l'erreur vient de `data.message`,
c'est-a-dire du format uniforme mis en place par `errorHandler` a l'etape 03, et l'erreur porte
une propriete `status` avec le code HTTP.

Le module exporte pour l'instant `getNotes()` et `getNote(id)`. Plus aucun composant n'appelle
`fetch`.

`client/src/App.jsx` utilise `getNotes()` dans son `useEffect` et conserve l'etat. L'affichage
part dans `client/src/components/NoteList.jsx`, un composant de presentation pur qui recoit la
prop `notes` et n'a aucune connaissance de l'API. On peut le rendre avec un tableau de fausses
notes pour verifier son affichage. Le serveur n'est pas modifie a cette etape.

### Piege courant

Utiliser l'index du tableau comme cle de liste. `notes.map((note, i) => <li key={i}>)` semble
fonctionner jusqu'a la premiere suppression: React associe l'etat interne d'un element a sa cle,
donc supprimer la deuxieme note decale toutes les cles et l'etat local des elements suivants
part sur la mauvaise note. `NoteList.jsx` utilise `note._id`, qui est stable et unique. Le piege
deviendra visible a l'etape 07, quand chaque element portera son propre mode edition.

### Exercice

Un appel vers une API arretee echoue avec `TypeError: Failed to fetch`, message qui ne veut rien
dire pour un utilisateur. Faites en sorte que `request` produise un message comprehensible dans
ce cas.

Solution. `fetch` ne rejette que sur une panne reseau, precisement le cas a traiter. On entoure
l'appel et on remplace l'erreur.

```js
let response;
try {
  response = await fetch(`${BASE_URL}${path}`, config);
} catch {
  throw new Error("Serveur injoignable, verifiez qu'il est bien demarre");
}
```

Le `try` ne couvre que `fetch`, volontairement. L'etendre a la lecture du JSON et au test sur
`response.ok` masquerait les erreurs applicatives derriere ce message reseau, et un `404`
deviendrait un probleme de serveur injoignable.


## 06 Formulaire controle et mise a jour de l'etat sans rechargement

### Le probleme

Un formulaire HTML classique envoie ses champs et recharge la page. Dans une application React,
ce rechargement detruit tout l'etat en memoire et remet l'interface a zero, ce qui annule
l'interet d'un client riche. Il faut donc intercepter la soumission, envoyer les donnees en
arriere plan, et refleter le resultat dans l'interface. Se pose alors une question moins
evidente: que doit-on afficher apres l'envoi, ce que l'utilisateur a saisi, ou ce que le serveur
a reellement enregistre ?

### Le principe

Un champ controle tire sa valeur affichee de l'etat React et remonte chaque frappe par
`onChange`. L'etat devient la seule source de verite, le DOM n'est qu'un reflet. Vider le
formulaire apres l'envoi se reduit alors a une affectation d'etat.

Pour la reponse, on insere dans la liste la note renvoyee par le serveur, pas celle saisie dans
le formulaire. Elle seule porte l'`_id` genere par MongoDB, ainsi que `createdAt` et `updatedAt`.
Sans `_id`, la cle de liste serait `undefined` et la premiere tentative de modification ou de
suppression viserait `/api/notes/undefined`.

Enfin, une mise a jour d'etat cree toujours une nouvelle reference. React compare les references
pour decider s'il doit rendre a nouveau, donc `notes.push(note)` modifierait le tableau sans que
rien ne s'affiche.

### Dans le projet

`client/src/services/api.js` gagne `createNote(data)`, qui appelle
`request("/notes", { method: "POST", body: data })`. La fonction renvoie la promesse sans
l'attendre: c'est l'appelant, qui connait son contexte React, qui decidera quoi faire du
resultat.

`client/src/components/NoteForm.jsx` detient `title` et `content` dans deux `useState`. Son
`handleSubmit` appelle `event.preventDefault()`, puis `await onCreate({ title, content })`, puis
remet les deux champs a la chaine vide. Le bouton est desactive tant que `title.trim() === ""`,
ce qui reproduit cote client la contrainte `trim` du schema Mongoose et evite un aller retour
reseau pour rien. La feuille `index.css` ajoute au passage un style pour `button:disabled`, car
un bouton desactive invisible laisse l'utilisateur cliquer sans comprendre.

`client/src/App.jsx` ajoute `handleCreate`, qui appelle `createNote`, recupere la note renvoyee
et fait `setNotes([note, ...notes])`. Aucun `GET` complet n'est relance. `NoteForm` est rendu au
dessus de `NoteList`. Le serveur, capable de repondre en POST depuis l'etape 03, n'est pas
modifie.

### Piege courant

Oublier `event.preventDefault()`. Le symptome est spectaculaire et trompeur: la page se recharge,
la note apparait pourtant dans la liste rechargee, et l'on conclut que tout fonctionne. En
realite deux choses se sont produites, l'appel `fetch` et une soumission native, et toute la
session en memoire a ete perdue. A l'etape 12, ce meme oubli deconnectera l'utilisateur a chaque
soumission de formulaire.

### Exercice

Empechez la creation d'une note dont le titre depasse 120 caracteres, la limite du schema, sans
attendre la reponse du serveur.

Solution. Le compteur et la condition vivent dans le composant, la contrainte reste dupliquee
mais avec une constante partagee dans le fichier.

```js
const LONGUEUR_MAX = 120;
const tropLong = title.length > LONGUEUR_MAX;
const submitDisabled = title.trim() === "" || tropLong;
```

Un `<small>{title.length} / {LONGUEUR_MAX}</small>` sous le champ rend la limite visible avant
qu'elle ne soit atteinte. Cette verification cote client ne remplace pas celle du schema, elle
la double: le serveur reste seul juge, puisque rien n'empeche d'appeler l'API directement.


## 07 Edition locale et suppression, le cycle CRUD complet

### Le probleme

Modifier une note pose une question de placement de l'etat. Si le formulaire d'edition partage
son etat avec la note affichee, chaque frappe modifie deja la liste, et le bouton Annuler n'a
plus rien a restaurer. Si l'etat d'edition remonte dans le composant parent, celui-ci doit
suivre quelle ligne est en cours de modification, ce qui complique la liste sans rien apporter.

La suppression pose un autre probleme: elle est irreversible et se declenche par un seul clic,
juste a cote du bouton Modifier.

### Le principe

Le brouillon d'edition est un etat local, propre a chaque element de la liste, distinct de la
note detenue par le parent. Tant que l'utilisateur n'a pas enregistre, les deux divergent
librement. Annuler consiste alors simplement a recopier les valeurs du parent dans le brouillon,
sans aucun appel reseau.

Pour la mise a jour de la liste apres une reponse serveur, deux operations suffisent. `map`
reconstruit le tableau en remplacant le seul element concerne, `filter` reconstruit le tableau
sans lui. Les deux renvoient un nouveau tableau, donc une nouvelle reference, ce que React
attend.

### Dans le projet

`client/src/services/api.js` gagne `updateNote(id, data)` en `PUT` et `deleteNote(id)` en
`DELETE`. Le commentaire du fichier rappelle que `PUT` remplace les champs envoyes, donc que
`title` et `content` voyagent toujours ensemble meme si un seul a change, et que `DELETE` recoit
un `204` dont `request` fait un `null`.

`client/src/components/NoteItem.jsx` detient trois etats: `editing`, `title` et `content`, les
deux derniers initialises depuis `note`. En mode lecture il affiche le titre, le contenu, la date
formatee par `new Date(note.updatedAt).toLocaleString("fr-FR")`, et les boutons Modifier et
Supprimer. En mode edition il affiche les deux champs controles et les boutons Enregistrer et
Annuler. `handleCancel` recopie `note.title` et `note.content` puis referme le mode edition.
`handleDelete` passe par `window.confirm` avant d'appeler `onDelete`.

`client/src/components/NoteList.jsx` ne fait plus que distribuer un `NoteItem` par note en
transmettant `onUpdate` et `onDelete`. `client/src/App.jsx` implemente `handleUpdate`, qui
remplace l'element via `map` en comparant les `_id`, et `handleDelete`, qui le retire via
`filter`.

### Piege courant

Croire que `useState(note.title)` se remet a jour quand la prop `note` change. L'argument de
`useState` n'est lu qu'au premier rendu du composant, ensuite il est ignore. Tant que la cle de
liste reste la meme, l'element n'est pas remonte et le brouillon garde son ancienne valeur. Ici
cela ne se voit pas, parce que le brouillon est justement cense diverger. Mais si les notes
etaient rechargees depuis le serveur, un element ouvert en edition afficherait toujours l'ancien
texte. La parade habituelle consiste a donner au bloc d'edition une cle qui inclut `updatedAt`,
ce qui force le remontage a chaque modification distante.

### Exercice

Le bouton Enregistrer accepte un titre vide, alors que le serveur repondra `400` avec un message
de validation Mongoose peu lisible. Bloquez le cas dans le composant.

Solution. La condition est la meme que dans `NoteForm`, appliquee au brouillon.

```js
const enregistrementImpossible = title.trim() === "";

<button type="button" onClick={handleSave} disabled={enregistrementImpossible}>
  Enregistrer
</button>
```

Le controle serveur reste indispensable et il fonctionne deja: `updateNote` passe
`runValidators: true`, la contrainte `required` du schema est donc appliquee aussi sur les mises
a jour. Le blocage cote client ne fait qu'eviter un aller retour et un message technique.


## 08 Les trois etats d'un appel asynchrone, et le quatrieme cas

### Le probleme

Jusqu'ici, une erreur reseau finissait dans `console.error` et l'utilisateur restait devant une
page vide, sans savoir si les donnees arrivaient, si elles etaient absentes ou si quelque chose
avait echoue. Ces trois situations produisent exactement le meme ecran, alors qu'elles appellent
trois reactions differentes: attendre, creer une note, ou reessayer.

Un second probleme vient du temps de reponse. Tant qu'une creation voyage, rien n'empeche
l'utilisateur de recliquer, et deux notes identiques apparaissent.

### Le principe

Un appel asynchrone traverse trois etats: en cours, en echec, termine. L'interface doit pouvoir
les distinguer, ce qui demande de les representer explicitement dans l'etat du composant. On y
ajoute un quatrieme cas d'affichage, le succes avec zero resultat, qui n'est pas une erreur mais
merite son propre message.

On separe aussi la lecture de l'ecriture. `loading` accompagne le chargement de la liste et peut
donc remplacer l'affichage. `saving` accompagne une ecriture et ne doit surtout pas faire
disparaitre la liste, il sert seulement a desactiver les commandes pendant l'envoi.

### Dans le projet

`client/src/components/StatusMessage.jsx` est un composant de presentation minuscule qui recoit
`type` et `children` et rend un paragraphe dont la classe est `status status-info` ou
`status status-error` selon le type. Il evite de repeter le meme balisage a quatre endroits.

`client/src/App.jsx` ajoute `loading` initialise a `true`, `error` a `null` et `saving` a
`false`. Le chargement passe par une fonction nommee `loadNotes`, sortie du `useEffect` pour
pouvoir etre rappelee par le bouton Reessayer. Elle suit le schema `try`, `catch` qui pose
`err.message`, `finally` qui remet `loading` a `false`. Le commentaire du fichier explique le
choix de `finally`: poser `loading` a `false` dans les deux branches marcherait aussi, mais on
finirait par en oublier une.

`renderContent` traite les quatre cas dans l'ordre: `loading`, puis `error` avec le bouton
Reessayer, puis `notes.length === 0`, puis la liste. Les trois handlers d'ecriture recoivent le
meme traitement et positionnent `saving`. `NoteForm` et `NoteItem` recoivent `saving` et
desactivent leurs boutons, le libelle du bouton d'envoi devenant `Envoi en cours...`.

### Piege courant

Oublier de remettre `error` a `null` au debut de chaque appel. Un message d'erreur affiche une
fois reste alors a l'ecran pour toujours, y compris apres un rechargement reussi, et
l'utilisateur conclut que l'application est cassee alors qu'elle fonctionne. Le symptome inverse
existe aussi: si `renderContent` teste `error` avant `loading`, un clic sur Reessayer affiche
l'ancienne erreur pendant toute la duree du nouvel appel.

### Exercice

Le bouton Reessayer fonctionne, mais rien ne se passe si le serveur reste injoignable pendant
plusieurs secondes: aucun retour visuel ne distingue le clic d'un bouton mort. Ajoutez un
compteur de tentatives dans le message d'erreur.

Solution. Un etat supplementaire suffit, incremente dans le `catch`.

```js
const [tentatives, setTentatives] = useState(0);

// dans le catch de loadNotes
setError(err.message);
setTentatives((n) => n + 1);
```

Puis dans le rendu de l'erreur, on affiche le compteur entre parentheses des la deuxieme
tentative. La forme fonctionnelle `setTentatives((n) => n + 1)` est preferable a
`setTentatives(tentatives + 1)`:
elle lit la valeur la plus recente au moment de la mise a jour, ce qui compte des que plusieurs
appels peuvent se terminer dans un ordre imprevisible.


## 09 Inscription et hachage du mot de passe

### Le probleme

Un compte utilisateur suppose de verifier plus tard qu'une personne connait bien son mot de
passe. La solution naive consiste a le stocker et a comparer les chaines. Elle est
inacceptable: une fuite de la base livre en clair les identifiants de tout le monde, et comme
les mots de passe sont largement reutilises, la fuite deborde immediatement sur d'autres
services. Chiffrer ne resout rien non plus, puisque le serveur devrait detenir la cle de
dechiffrement a cote des donnees.

### Le principe

On stocke une empreinte, produite par une fonction a sens unique. Retrouver le mot de passe a
partir de l'empreinte est impossible autrement qu'en essayant des candidats. Verifier consiste a
recalculer l'empreinte du mot de passe fourni et a la comparer.

Une fonction de hachage generique comme SHA-256 ne convient pas, elle est trop rapide: un
attaquant en teste des milliards par seconde. bcrypt est concu pour etre lent, avec un cout
reglable exprime en tours. Il integre aussi un sel aleatoire dans chaque empreinte, ce qui fait
que deux utilisateurs ayant le meme mot de passe ont deux empreintes differentes, et rend
inutilisables les tables precalculees.

### Dans le projet

`server/src/models/User.js` definit `userSchema` avec `email` (String, `required`, `unique`,
`lowercase`, `trim`) et `passwordHash` (String, `required`), plus `timestamps`. Le champ
s'appelle `passwordHash` et non `password`, choix delibere: chaque relecture du code rappelle ce
qui est reellement stocke, et une ecriture en clair saute aux yeux. Les options `lowercase` et
`trim` normalisent l'email, sans quoi deux comptes distincts pourraient coexister pour la meme
personne.

`server/src/controllers/auth.controller.js` expose `register`. Le handler verifie la presence de
`email` et `password`, impose au moins huit caracteres, cherche un utilisateur existant avec cet
email normalise et repond `409` le cas echeant, puis appelle `await bcrypt.hash(password, 10)`
avant `User.create`. La reponse `201` est construite champ par champ,
`{ user: { id, email } }`, jamais l'objet utilisateur entier.

`server/src/routes/auth.routes.js` expose `POST /register` et le routeur est monte sur
`/api/auth` dans `server.js`, avant `notFound`. Le client n'est pas modifie, la verification se
fait par `curl`: deux inscriptions avec le meme email donnent `409`, et le document en base
contient un hash commencant par `$2`.

### Piege courant

Compter sur `unique: true` pour valider l'unicite. Ce n'est pas un validateur Mongoose mais une
demande d'index unique adressee a MongoDB. L'index est cree en arriere plan au demarrage, donc
il peut ne pas exister encore, et surtout une violation remonte comme une erreur de duplication
brute avec le code 11000, que `errorHandler` traduirait en `500`. D'ou le controle explicite
dans le controleur, qui permet de repondre `409` avec un message clair. Autre piege, oublier
`await` devant `bcrypt.hash`: la fonction renvoie une promesse, et le document enregistre
contiendrait `[object Promise]` en guise de hash, sans la moindre erreur.

### Exercice

Le controle explicite de l'email existant laisse une fenetre: deux inscriptions simultanees
peuvent passer le test toutes les deux avant qu'aucune n'ait ecrit. Traitez proprement l'erreur
de duplication qui en resulte.

Solution. MongoDB refuse la seconde ecriture grace a l'index unique, avec `error.code === 11000`.
Il suffit de le reconnaitre dans `errorHandler` pour repondre comme le controleur.

```js
if (err.code === 11000) {
  return res.status(409).json({ message: "Cette valeur est deja utilisee" });
}
```

Ce cas s'ajoute avant le test sur `ValidationError`. La verification du controleur reste utile,
elle produit un message plus precis dans le cas courant, et l'index reste la garantie de dernier
recours puisqu'il est applique par la base elle meme.


## 10 Connexion et emission d'un jeton signe

### Le probleme

HTTP est sans memoire. Le serveur qui vient de verifier un mot de passe ne se souviendra de rien
a la requete suivante. Redemander les identifiants a chaque appel est hors de question, et les
conserver cote client pour les rejouer reviendrait a les exposer en permanence. Il faut donc un
element de preuve, delivre une fois a la connexion, que le client presentera ensuite, et que le
serveur pourra verifier sans consulter d'etat conserve entre les requetes.

### Le principe

Un JSON Web Token est un objet JSON accompagne d'une signature calculee avec une cle secrete
detenue par le serveur. Le contenu, appele charge utile, n'est pas chiffre: n'importe qui peut
le decoder et le lire. Ce qu'un tiers ne peut pas faire, c'est en fabriquer un dont la signature
correspond, ni modifier un jeton existant sans invalider sa signature.

Deux consequences pratiques. On ne met dans un jeton rien qui doive rester secret, seulement un
identifiant. Et la duree de validite est inscrite dans le jeton lui meme, ce qui borne les
degats en cas de vol, puisque le serveur ne tient aucune liste de jetons revocables.

Une regle de securite s'ajoute cote reponses: un email inconnu et un mot de passe faux doivent
produire exactement la meme reponse. Les distinguer transformerait le formulaire de connexion en
outil pour savoir qui possede un compte.

### Dans le projet

`jsonwebtoken` rejoint les dependances, et `JWT_SECRET` puis `JWT_EXPIRES_IN=7d` rejoignent
`server/.env.example`, avec un commentaire indiquant que le secret doit etre long, aleatoire et
different en production.

Dans `server/src/controllers/auth.controller.js`, la fonction interne `signToken(user)` retourne
`jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "7d" })`.
La cle `sub`, pour subject, est la convention pour l'identifiant du titulaire.

Le handler `login` cherche l'utilisateur par email normalise, compare avec
`await bcrypt.compare(password, user.passwordHash)`, et renvoie dans les deux cas d'echec le
meme `401 { message: "Identifiants invalides" }`. En cas de succes il repond
`{ token, user: { id, email } }`. `register` renvoie desormais le meme couple, de sorte que
l'inscription connecte directement.

`POST /login` rejoint `server/src/routes/auth.routes.js`. Dans `server/src/server.js`, une garde
verifie au demarrage que `process.env.JWT_SECRET` est defini et arrete le processus sinon. Le
client reste inchange a cette etape.

### Piege courant

Croire qu'un JWT est confidentiel parce qu'il ressemble a une suite de caracteres illisible. Ce
n'est que du base64: coller un jeton dans n'importe quel decodeur affiche la charge utile en
clair. Y placer un email, un role ou pire un mot de passe revient a le publier. Deuxieme piege,
un secret par defaut ecrit dans le code, du type `process.env.JWT_SECRET || "dev"`. Il permet de
demarrer sans configuration, et le jour ou la variable manque en production, le serveur signe
tous les jetons avec un secret public connu de quiconque a lu le depot. D'ou la garde qui arrete
le processus plutot qu'un repli silencieux.

### Exercice

Un jeton valable sept jours reste utilisable une semaine s'il est vole. Reduisez la duree a une
heure et observez ce que recoit le client une fois le delai passe.

Solution. Il suffit de changer la valeur dans `server/.env`, sans toucher au code puisqu'elle est
lue depuis l'environnement.

```
JWT_EXPIRES_IN=1h
```

Au dela du delai, `jwt.verify` leve une `TokenExpiredError`. Le middleware de l'etape 11 la
rattrape et repond `401 { message: "Session invalide ou expiree" }`. Le client de l'etape 14
reagira a ce `401` en purgeant le stockage et en renvoyant vers la page de connexion. Une duree
courte se paie donc en reconnexions frequentes, ce que les applications reelles compensent par
un jeton de rafraichissement, hors perimetre de ce cours.


## 11 Verifier le jeton et cloisonner les donnees par utilisateur

### Le probleme

Le serveur sait delivrer un jeton, mais l'API des notes reste ouverte a tous et la collection est
commune: chaque utilisateur voit et modifie les notes de tout le monde. Deux manques distincts se
cumulent. L'authentification, savoir qui envoie la requete, et l'autorisation, decider a quelles
donnees cette personne a droit. Traiter la premiere sans la seconde donnerait une API ou tout
utilisateur connecte accede a tout.

Repeter la verification dans chaque handler serait par ailleurs la garantie d'oublier la route
ajoutee dans six mois.

### Le principe

Un middleware est une fonction placee devant les handlers, qui inspecte la requete, l'enrichit et
appelle `next`, ou repond immediatement et arrete la chaine. C'est le bon endroit pour verifier
un jeton: une seule ligne `router.use(...)` protege toutes les routes du routeur, presentes et
futures.

Pour le cloisonnement, la regle est de faire descendre l'identite dans le filtre de chaque
requete base, plutot que de charger un document puis de comparer apres coup. Le filtre porte
l'autorisation, donc une note appartenant a quelqu'un d'autre est simplement introuvable.
Repondre `404` plutot que `403` est delibere: un `403` confirmerait l'existence de la ressource.

### Dans le projet

`server/src/middlewares/auth.js` exporte `requireAuth`. Il lit `req.headers.authorization`,
refuse en `401` si l'entete est absente ou ne commence pas par `Bearer `, extrait le jeton, le
passe a `jwt.verify` dans un `try/catch`, pose `req.userId = payload.sub` et appelle `next()`.
En cas d'echec il repond `401 { message: "Session invalide ou expiree" }`.

`server/src/models/Note.js` gagne `owner`, un `ObjectId` avec `ref: "User"`, `required: true` et
`index: true`. L'index sert a toutes les lectures, puisqu'elles filtrent desormais sur ce champ.

`server/src/routes/notes.routes.js` place `router.use(requireAuth)` avant toutes les routes.
Dans `server/src/controllers/notes.controller.js`, `listNotes` filtre sur `{ owner: req.userId }`,
`createNote` force `owner: req.userId` sans jamais lire `req.body.owner`, et `getNote`,
`updateNote` et `deleteNote` passent a `findOne`, `findOneAndUpdate` et `findOneAndDelete` avec
le filtre `{ _id: req.params.id, owner: req.userId }`.

Attention avant de tester: les notes creees aux etapes precedentes n'ont pas de champ `owner` et
n'apparaitront plus jamais. Videz la collection `notes`. Le client, qui n'envoie pas encore de
jeton, recevra des `401` jusqu'a l'etape 12.

### Piege courant

Accepter `owner` depuis le corps de la requete, par exemple en ecrivant
`Note.create({ ...req.body, owner: req.userId })`. L'ordre des cles fait que `req.userId`
l'emporte ici, mais inverser les deux lignes suffirait a laisser n'importe quel client deposer
une note dans le compte d'un autre. La regle est simple: une donnee qui porte une autorisation ne
vient jamais du client, elle vient du jeton verifie. Second piege, l'extraction du jeton avec
`header.split(" ")[1]`, qui casse silencieusement si l'entete contient un espace en trop. Le code
livre utilise `header.slice("Bearer ".length)` apres avoir verifie le prefixe.

### Exercice

`requireAuth` ne pose que `req.userId`, donc un handler qui voudrait afficher l'email doit
recharger l'utilisateur lui meme. Ajoutez un middleware optionnel qui attache l'utilisateur
complet a la requete, sans remplacer `requireAuth`.

Solution. On le declare a part et on le place apres `requireAuth`, uniquement sur les routes qui
en ont besoin.

```js
import User from "../models/User.js";

export async function loadUser(req, res, next) {
  try {
    const user = await User.findById(req.userId).select("-passwordHash");
    if (!user) {
      return res.status(401).json({ message: "Session invalide ou expiree" });
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}
```

Le `.select("-passwordHash")` exclut le hash de la lecture, ce qui evite qu'il ne circule par
inadvertance. Ce middleware coute une lecture en base par requete, raison pour laquelle il reste
optionnel: `requireAuth` seul suffit partout ou l'identifiant est la seule information utile.


## 12 Contexte React et transport du jeton

### Le probleme

Le serveur exige maintenant un jeton, le client n'en envoie aucun, et toutes les requetes vers
`/api/notes` repondent `401`. Deux questions se posent en meme temps. Ou vit le jeton cote
client, sachant que le formulaire de connexion, la barre superieure et la liste des notes en ont
besoin, mais qu'ils sont disperses dans l'arbre des composants ? Et comment le joindre a chaque
requete sans le passer en argument a toutes les fonctions du service ?

Faire descendre `token` et `user` de props en props fonctionnerait, au prix de composants
intermediaires qui recoivent des donnees dont ils n'ont aucun usage.

### Le principe

Un contexte React cree un canal direct entre un fournisseur et n'importe quel descendant, sans
traverser les composants intermediaires. On y place non seulement les donnees, mais aussi les
actions qui les modifient, ce qui evite que chaque consommateur ne reinvente la sequence de
connexion.

Pour le service HTTP, le contexte ne convient pas: `api.js` n'est pas un composant et n'a aucun
moyen de lire un contexte. Le jeton y vit donc dans une variable de module, alimentee par le
contexte via une fonction exportee. Les deux emplacements sont complementaires: la variable de
module sert a envoyer l'entete, l'etat React sert a declencher un nouveau rendu.

### Dans le projet

`client/src/services/api.js` ajoute `let authToken = null`, la fonction exportee
`setAuthToken(token)`, et dans `request` un `if (authToken)` qui pose
`config.headers.Authorization`. Un seul endroit ajoute l'entete, donc aucun appel ne peut
l'oublier. Les fonctions `login(credentials)` et `register(credentials)` appellent
`/auth/login` et `/auth/register` en `POST`.

`client/src/context/AuthContext.jsx` definit `AuthProvider`, qui detient `user` et `token`. Sa
fonction interne `appliquerSession(data)` appelle `setAuthToken`, `setToken` et `setUser`, et
elle est partagee par `signIn` et `signUp`. `signOut` remet les trois a `null`. Le hook `useAuth`
lit le contexte et jette une erreur explicite s'il vaut `null`, c'est-a-dire si le composant est
place hors du provider.

`client/src/components/AuthForm.jsx` est un formulaire unique pour les deux modes: la prop `mode`
vaut `"login"` ou `"register"` et choisit le libelle et la fonction appelee. Il affiche le
message d'erreur renvoye par l'API, qui est lisible precisement parce que `api.js` normalise les
erreurs depuis l'etape 05.

`client/src/main.jsx` enveloppe `App` dans `AuthProvider`. `client/src/App.jsx` affiche
`AuthForm` quand `token` est `null`, sinon l'interface des notes avec l'email et un bouton
Deconnexion, et son `useEffect` depend desormais de `token`. Le jeton n'est conserve qu'en
memoire: un rechargement de page deconnecte, ce que corrigera l'etape 14.

### Piege courant

Mettre a jour le service sans mettre a jour l'etat, ou l'inverse. Oublier `setAuthToken` donne
une interface qui affiche les notes mais recoit des `401` sur chaque appel. Oublier `setToken`
laisse l'interface bloquee sur le formulaire de connexion alors que les requetes passeraient. Le
code livre les regroupe dans `appliquerSession` pour rendre l'oubli impossible. Piege voisin:
declarer `const value = { user, token, signIn, signUp, signOut }` recree un objet a chaque rendu
du provider, ce qui fait rendre a nouveau tous les consommateurs. C'est sans consequence a cette
echelle, mais c'est ce que `useMemo` sert a corriger sur une application plus grande.

### Exercice

Ajoutez au contexte un booleen `estConnecte`, pour que les composants n'aient plus a tester
`token !== null` eux memes.

Solution. La valeur se derive de l'etat existant, elle ne demande aucun `useState`
supplementaire.

```js
const value = {
  user,
  token,
  estConnecte: token !== null,
  signIn,
  signUp,
  signOut
};
```

Le point important est de ne pas creer un second etat qu'il faudrait tenir synchronise avec
`token`. Une valeur derivable se calcule, elle ne se stocke pas: deux sources de verite pour la
meme information finissent toujours par diverger.


## 13 Routage client et garde devant les pages privees

### Le probleme

`App.jsx` decide de ce qu'il affiche avec un `if` sur le jeton. Cette solution ne tient pas au
dela de deux ecrans. L'URL ne change jamais, donc il est impossible de partager un lien vers une
page, le bouton Precedent du navigateur sort de l'application, et un rechargement ramene toujours
au meme point. En prime, `App.jsx` accumule la table des ecrans, l'etat des notes, les handlers
et le rendu, ce qui en fait le fichier le plus long du projet.

### Le principe

Un routeur cote client associe des URL a des composants et met a jour l'affichage sans demander
de page au serveur. L'URL redevient un etat consultable et partageable.

La protection des pages privees se fait par une route de mise en page. Une route sans `path` sert
uniquement a envelopper ses enfants: elle rend un composant garde, qui verifie la condition
d'acces et rend soit une redirection, soit un `Outlet`, l'emplacement ou le routeur injecte la
route enfant correspondante. Ajouter une page privee plus tard revient a la glisser dans ce bloc,
sans dupliquer la moindre verification.

### Dans le projet

`react-router-dom` en `^6` rejoint les dependances du client.

`client/src/pages/LoginPage.jsx` et `client/src/pages/RegisterPage.jsx` rendent `AuthForm` dans
le mode correspondant, appellent `useNavigate` pour aller vers `/notes` apres succes, et
redirigent immediatement avec `<Navigate to="/notes" replace />` si un jeton existe deja.
`AuthForm` n'a pas change: il ignore tout du routage et se contente d'appeler les callbacks
qu'on lui donne.

`client/src/pages/NotesPage.jsx` recoit tel quel ce qui concernait les notes dans `App.jsx`:
etats, `loadNotes`, handlers, rendu de `NoteForm` et `NoteList`, barre superieure avec l'email et
le bouton Deconnexion. Le test sur le jeton disparait de son `useEffect`, puisque la page n'est
montee que pour un utilisateur authentifie.

`client/src/components/ProtectedRoute.jsx` lit `token` via `useAuth` et rend
`<Navigate to="/login" replace />` si le jeton est absent, sinon `<Outlet />`.

`client/src/main.jsx` place `BrowserRouter` a l'exterieur d'`AuthProvider`, de sorte que le
contexte puisse utiliser les outils de navigation. `client/src/App.jsx` ne contient plus que la
table des routes: `/` redirige vers `/notes`, `/login` et `/register` sont publiques, `/notes`
est enfant d'une route `element={<ProtectedRoute />}`, et `*` affiche une page introuvable avec
un `Link` vers l'accueil.

### Piege courant

Utiliser une balise `<a href="/notes">` au lieu de `Link`. Le lien fonctionne visuellement, mais
il declenche une navigation native: le navigateur demande la page au serveur, l'application
React redemarre de zero, et tout l'etat en memoire disparait, y compris le jeton tant qu'il n'est
pas persiste. Second piege, oublier `replace` sur `Navigate`. Sans lui, la redirection empile une
entree d'historique, et le bouton Precedent ramene sur la page redirigee, qui redirige aussitot:
l'utilisateur se retrouve prisonnier de son propre historique.

### Exercice

Un utilisateur non connecte qui ouvre `/notes` arrive sur `/login`, puis se retrouve sur `/notes`
apres connexion, ce qui tombe juste par hasard. Faites en sorte que la destination d'origine soit
respectee, meme s'il s'agit d'une autre page privee.

Solution. `Navigate` peut transporter un etat, que la page de connexion relit ensuite.

```js
// ProtectedRoute.jsx
const location = useLocation();
if (!token) {
  return <Navigate to="/login" replace state={{ from: location.pathname }} />;
}

// LoginPage.jsx
const location = useLocation();
const destination = location.state?.from || "/notes";
<AuthForm mode="login" onSuccess={() => navigate(destination, { replace: true })} />
```

Le repli sur `/notes` est indispensable: l'etat de navigation est vide quand l'utilisateur arrive
directement sur `/login`. Le `replace` a la navigation finale evite de laisser `/login` dans
l'historique, ou le bouton Precedent renverrait vers un formulaire desormais inutile.


## 14 Persistance de la session et restauration au demarrage

### Le probleme

Le jeton vit dans un `useState`, donc en memoire. Un rafraichissement de page, une fermeture
d'onglet, un clic sur un lien externe suivi d'un retour, et l'utilisateur doit se reconnecter.
Le stocker dans le navigateur resout ce point mais en ouvre un autre: au demarrage, le client
detient une chaine de caracteres dont il ignore tout. Elle peut avoir expire, avoir ete signee
avec un ancien secret, ou correspondre a un compte supprime depuis.

Un troisieme probleme apparait ensuite. Le jeton peut expirer pendant que l'onglet reste ouvert.
L'interface continue d'afficher une session ouverte et enchaine les erreurs a chaque action.

### Le principe

`localStorage` conserve une paire cle valeur dans le navigateur, en dehors du cycle de vie de la
page. Ce que l'on y relit n'est jamais une preuve: c'est le serveur qui tranche, en repondant ou
non a une route protegee.

Cette verification prend du temps, et pendant ce laps il existe un troisieme etat qui n'est ni
connecte ni deconnecte, mais indetermine. Le representer explicitement evite de traiter le
silence comme un refus.

Pour l'expiration en cours de session, le service HTTP est le seul a voir passer tous les codes
de reponse, mais il ne connait ni React ni le routeur. On inverse donc la dependance: il expose
un point d'accroche, et le contexte y enregistre sa fonction de deconnexion.

### Dans le projet

Cote serveur, `server/src/controllers/auth.controller.js` ajoute le handler `me`, qui recharge
l'utilisateur a partir de `req.userId` et renvoie `{ user: { id, email } }`. Recharger plutot
que de renvoyer le contenu du jeton n'est pas gratuit: un compte peut avoir ete supprime alors
que son jeton reste valide. `server/src/routes/auth.routes.js` expose
`router.get("/me", requireAuth, me)`, le middleware etant place sur la ligne et non par un
`router.use` global qui fermerait aussi l'inscription.

Cote client, `api.js` ajoute `getMe()`, la variable `onUnauthorized`, la fonction exportee
`setOnUnauthorized(callback)`, et dans `request` l'appel du callback quand
`response.status === 401`.

`client/src/context/AuthContext.jsx` isole la cle dans `const STORAGE_KEY = "token"`, utilisee a
trois endroits. `appliquerSession` ecrit dans `localStorage`, `signOut` l'efface. Un etat
`initializing` demarre a `true`, et un `useEffect` de montage enregistre `signOut` via
`setOnUnauthorized` puis lance `restaurerSession`: cette fonction lit le jeton stocke, appelle
`setAuthToken`, appelle `getMe`, purge le stockage dans le `catch`, et repasse `initializing` a
`false` dans le `finally`.

`client/src/components/ProtectedRoute.jsx` affiche `Verification de la session...` tant que
`initializing` est vrai.

### Piege courant

Omettre l'etat `initializing` et laisser `ProtectedRoute` tester `token` seul. Au premier rendu,
la restauration n'a pas encore repondu, `token` vaut `null`, et la redirection vers `/login`
part avant meme que `/auth/me` n'ait ete interroge. Le symptome est desagreable: la connexion
fonctionne, mais tout rechargement direct sur `/notes` renvoie au formulaire, ce qui donne
l'impression que le stockage ne fonctionne pas alors qu'il fonctionne parfaitement.

### Exercice

Ouvrir l'application dans deux onglets, se deconnecter dans le premier, et le second continue
d'afficher les notes jusqu'a la prochaine requete. Synchronisez les onglets.

Solution. Le navigateur emet un evenement `storage` dans les autres onglets lorsqu'une cle change.

```js
useEffect(() => {
  function surChangement(event) {
    if (event.key === STORAGE_KEY && event.newValue === null) {
      setAuthToken(null);
      setToken(null);
      setUser(null);
    }
  }

  window.addEventListener("storage", surChangement);
  return () => window.removeEventListener("storage", surChangement);
}, []);
```

L'evenement n'est jamais emis dans l'onglet qui a fait la modification, ce qui evite toute
boucle. La fonction de nettoyage renvoyee par l'effet est obligatoire: sans elle, chaque montage
ajouterait un ecouteur de plus, et `React.StrictMode` en developpement rendrait le doublon
immediatement visible.


## 15 Recevoir un fichier, le stocker et le servir

### Le probleme

Tout ce qui a circule jusqu'ici etait du JSON, un format texte que `express.json()` sait lire. Un
fichier binaire ne se transporte pas ainsi: le convertir en base64 pour le glisser dans un champ
JSON gonfle sa taille d'un tiers et oblige le serveur a tout charger en memoire.

Une fois le fichier recu, deux decisions restent a prendre. Sous quel nom l'ecrire, sachant que le
nom fourni par le client peut contenir des `../`, ecraser un fichier existant ou entrer en collision
avec un autre envoi. Et que stocker dans le document: un chemin, une URL complete, ou autre chose.

### Le principe

L'encodage `multipart/form-data` decoupe le corps de la requete en parties separees par une
frontiere tiree au hasard, chacune avec ses propres entetes. `multer` lit ce format en flux et ecrit
chaque fichier sur le disque au fur et a mesure.

Le nom du fichier est genere par le serveur, jamais repris du client, et son extension est deduite
du type accepte plutot que du nom d'origine. Le document ne stocke que ce nom, pas un chemin absolu
ni une URL: deplacer le dossier ou changer de domaine ne demande alors aucune migration.

### Dans le projet

`server/src/middlewares/upload.js` reconstruit le chemin du dossier a partir de
`fileURLToPath(import.meta.url)`, puisque `__dirname` n'existe pas en modules ES, et exporte
`uploadsDir`. Une table `extensionsParType` associe `image/png` a `.png`, `image/jpeg` a `.jpg` et
`image/webp` a `.webp`. Elle sert deux fois: `fileFilter` n'accepte que les types listes par
`Object.keys(extensionsParType)` et rejette les autres avec une `MulterError`, pour que le
middleware d'erreur reponde `400`; et `multer.diskStorage` compose le nom avec `Date.now()`, un
tirage aleatoire et l'extension lue dans cette meme table. Rien de ce que le client envoie ne
participe au nommage. `limits.fileSize` vaut 2 Mo.

`server/uploads/.gitkeep` est commite et le `.gitignore` racine contient `server/uploads/*` puis
`!server/uploads/.gitkeep`: le dossier existe apres un clone, sans fichier televerse versionne.

`Note.js` gagne `attachment: { type: String, default: null }`. Le controleur ajoute `attachFile`,
qui verifie que la note appartient a `req.userId`, ecrit `req.file.filename` dans `attachment` et
renvoie la note. La route `POST /:id/attachment` passe par `upload.single("file")`. `server.js` sert
le dossier avec `app.use("/uploads", express.static(uploadsDir))`, et `errorHandler` traite
`err instanceof multer.MulterError` en `400`. Les fichiers servis depuis `/uploads` ne passent par
aucun controle de jeton: qui connait le nom d'un fichier peut le lire, y compris sans compte. C'est
la raison pour laquelle ce nom est aleatoire et non devinable.

Cote client, `request` detecte `options.body instanceof FormData` et ne pose alors ni
`Content-Type` ni `JSON.stringify`. `api.js` exporte `FILES_ORIGIN`, derive de `BASE_URL` en
retirant le suffixe `/api`, et `uploadAttachment(id, file)`. `NoteItem.jsx` propose un
`input type="file"`, vide sa valeur apres l'envoi, et affiche l'image si `note.attachment` existe.

### Piege courant

Poser soi meme l'entete `Content-Type: multipart/form-data` sur un envoi de `FormData`. Le serveur a
besoin de la frontiere, que seul le navigateur connait puisqu'il la tire au hasard et l'ajoute a
l'entete quand on le laisse faire. L'imposer produit un entete sans frontiere: `multer` ne trouve
aucune partie, `req.file` reste `undefined`, et la cause reste invisible dans la reponse `400`.

Le second piege est de croire que le type MIME prouve quelque chose. Il est declare par le client.
Si l'extension venait du nom d'origine, un envoi declare `image/png` mais nomme `piege.html` serait
ecrit sur le disque avec l'extension `.html`, puis renvoye par `express.static` avec un
`Content-Type: text/html`, donc execute par le navigateur. Le jeton etant dans `localStorage` depuis
l'etape 14, et le client partageant la meme origine que l'API en production a partir de l'etape 17,
le chemin d'un XSS stocke vers le vol de session serait complet. C'est pour cette raison que
l'extension est derivee du type autorise et non du nom recu.

### Exercice

Remplacer la piece jointe d'une note laisse l'ancien fichier sur le disque pour toujours. Faites le
supprimer.

Solution. On efface l'ancien fichier avant d'enregistrer le nouveau nom, dans `attachFile`.

```js
import { unlink } from "node:fs/promises";
import path from "node:path";
import { uploadsDir } from "../middlewares/upload.js";

if (note.attachment) {
  await unlink(path.join(uploadsDir, note.attachment)).catch(() => {});
}
note.attachment = req.file.filename;
```

Le `.catch(() => {})` est volontaire: un fichier deja absent, apres un redeploiement sur un systeme
de fichiers ephemere par exemple, ne doit pas faire echouer l'envoi. La suppression de la note
laisse encore son fichier orphelin, ce qui appelle le meme traitement dans `deleteNote`.


## 16 Pagination et recherche cote serveur

### Le probleme

`listNotes` renvoie toutes les notes de l'utilisateur. Avec vingt notes cela ne se voit pas, avec
cinq mille la requete devient lente, la reponse pese plusieurs megaoctets et le navigateur doit
rendre une liste que personne ne lira. Filtrer cote client ne resout rien, puisqu'il faut avoir
tout telecharge pour filtrer.

La recherche pose un probleme voisin mais distinct: elle doit se faire la ou sont les donnees, et
elle prend en entree du texte fourni par un utilisateur, texte qui va servir a construire un
motif de recherche.

### Le principe

La pagination decoupe la collection en tranches. Le client demande une page et une taille, le
serveur repond avec la tranche correspondante et le nombre total d'elements, indispensable pour
savoir combien de pages existent. La reponse cesse donc d'etre un tableau nu et devient un objet
qui decrit l'extrait renvoye.

Tout ce qui arrive par la chaine de requete est une chaine de caracteres, ou rien du tout. Ces
valeurs se convertissent et se bornent: sans plafond, une seule requete avec une limite enorme
suffit a saturer le serveur.

Pour la recherche, une expression reguliere construite a partir d'une saisie brute est une prise
directe sur le moteur d'execution. Les caracteres speciaux doivent etre neutralises avant la
construction du motif.

### Dans le projet

`server/src/controllers/notes.controller.js` ajoute la fonction `echapperRegExp`, qui prefixe
d'un antislash les caracteres speciaux. `listNotes` calcule
`page = Math.max(1, Number(req.query.page) || 1)` et
`limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10))`, lit `q` seulement s'il s'agit
d'une chaine, et construit le filtre a partir de `{ owner: req.userId }` en ajoutant un `$or` sur
`title` et `content` quand `q` n'est pas vide.

Les deux requetes partent ensemble dans un `Promise.all`, la recherche paginee avec `sort`,
`skip` et `limit` et le `countDocuments` sur le meme filtre: etant independantes, les lancer en
parallele coute le temps de la plus lente. La reponse est `{ items, page, limit, total, totalPages }`.

Cote client, `getNotes({ page, limit, q })` construit la chaine de requete avec
`URLSearchParams`. `client/src/components/SearchBar.jsx` est un champ controle qui remonte le
terme a la soumission, pas a chaque frappe. `client/src/components/Pagination.jsx` affiche
Precedent, `Page X sur Y` et Suivant, boutons desactives aux bornes plutot que masques.

`client/src/pages/NotesPage.jsx` ajoute les etats `page` et `query`, et son `useEffect` depend
des deux. `handleSearch` remet `page` a `1` avant de poser le terme. Apres une creation ou une
suppression, `loadNotes` est rappele au lieu de modifier le tableau local. L'etat vide distingue
`Aucune note pour le moment` de `Aucun resultat pour "..."`.

### Piege courant

Chercher sans remettre la page a `1`. L'utilisateur est en page 4, il lance une recherche qui ne
donne que deux resultats, le serveur repond honnetement avec une tranche vide, et l'interface
affiche un message d'absence de resultat alors que des resultats existent en page 1. Second
piege, continuer a inserer la note creee en tete du tableau local. La liste affichee n'est plus
la collection mais un extrait trie: la note inseree apparaitrait a un emplacement que le serveur
ne confirmerait pas, et le compteur de pages serait faux jusqu'au prochain rechargement.

### Exercice

Rendre la taille de page reglable par l'utilisateur, tout en respectant le plafond de 50 impose
par le serveur.

Solution. Un etat de plus dans la page, transmis a `getNotes`, et un selecteur qui remet la
pagination a zero comme le fait la recherche.

```js
const [limit, setLimit] = useState(10);

useEffect(() => {
  loadNotes();
}, [page, query, limit]);

function handleLimitChange(valeur) {
  setPage(1);
  setLimit(Number(valeur));
}
```

Le retour a la page 1 est la meme precaution que pour la recherche: passer de 10 a 50 elements
par page divise le nombre de pages, et la page courante peut se retrouver hors bornes. Le
plafond du serveur reste la seule garantie qui compte, un selecteur limite a trois valeurs
n'empeche personne d'appeler l'API avec `limit=100000`.


## 17 Rendre l'application configurable et capable de se servir elle meme

### Le probleme

En developpement, deux processus tournent et se parlent par CORS: Vite sert le client avec
rechargement a chaud, Express sert l'API. Cette organisation ne se transpose pas telle quelle sur
un hebergeur, ou l'on veut generalement un seul processus, un seul domaine, et donc plus de
requete inter-origines du tout.

Trois autres points restent en suspens. Le serveur lit une dizaine de variables d'environnement
et n'en verifie que deux au coup par coup, si bien qu'un oubli sur l'hebergeur se manifeste par
une panne obscure. `CLIENT_URL` n'accepte qu'une seule origine, alors qu'un site est souvent
joignable avec et sans `www`. Enfin, rafraichir `/notes` en production demande cette URL au
serveur, qui ne connait pas cette route.

### Le principe

Toute la configuration passe par l'environnement, et le serveur la valide au demarrage en une
seule fois, en listant tout ce qui manque plutot que de faire decouvrir les oublis un par un.

Pour l'unification, Express sert le dossier construit du client en statique et renvoie
`index.html` pour toute requete qui ne vise ni l'API ni les fichiers. Le routeur React prend
alors le relais dans le navigateur, et l'URL demandee retrouve son sens. Ce bloc n'est actif
qu'en production, car en developpement Vite apporte le rechargement a chaud qu'il ne saurait pas
fournir.

### Dans le projet

`server/src/server.js` commence par une boucle sur `["MONGODB_URI", "JWT_SECRET"]` qui collecte
les variables absentes et appelle `process.exit(1)` avec la liste complete. `CLIENT_URL` est
decoupee sur la virgule et chaque origine est nettoyee avant d'etre passee a `cors`, qui accepte
un tableau. Le port se lit dans `process.env.PORT`, avec `4000` en repli local.

Le bloc conditionne par `process.env.NODE_ENV === "production"` sert `client/dist` en statique,
puis intercepte `app.get("*")` en laissant passer vers `next()` tout chemin commencant par `/api`
ou `/uploads`, et renvoie sinon `index.html`. Il est place apres les routes API et avant
`notFound`. Un commentaire rappelle que `server/uploads` vit sur le disque de la machine et
disparait sur un hebergeur a systeme de fichiers ephemere, cas ou un service de stockage externe
s'impose.

Le `package.json` racine gagne `build` (`npm --prefix client run build`) et `start`
(`npm --prefix server start`), a cote des scripts d'installation et de developpement.
`server/.env.example` liste desormais `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`,
`CLIENT_URL` et `NODE_ENV`. `client/.env.example` precise que `VITE_API_URL` est figee au moment
du build. Le `.gitignore` racine couvre `node_modules`, `.env`, `dist` et `server/uploads` sauf
le `.gitkeep`.

### Piege courant

Croire que `VITE_API_URL` se lit au demarrage du serveur. Vite ne fournit pas un mecanisme de
configuration a l'execution: il remplace `import.meta.env.VITE_API_URL` par sa valeur litterale
dans les fichiers generes. Definir la variable sur l'hebergeur apres coup n'a aucun effet, le
client continue d'appeler `http://localhost:4000/api` depuis le domaine de production. Il faut
la definir avant `npm run build`, et reconstruire pour la changer. En production, l'API etant
servie par le meme domaine, `/api` suffit comme valeur.

### Exercice

Verifiez le mode production en local, sans hebergeur, et constatez que rafraichir `/notes` ne
renvoie plus `404`.

Solution. On construit le client, puis on demarre le serveur avec `NODE_ENV=production`.

```
npm run build
NODE_ENV=production npm start
```

Sous Windows PowerShell, la premiere commande devient `$env:NODE_ENV="production"` sur une ligne
separee. Tout se joue alors sur `http://localhost:4000`, y compris l'interface, et le port 5173
n'est plus utilise. Deux verifications valent la peine: ouvrir directement
`http://localhost:4000/notes` doit afficher la page des notes et non une erreur, et
`http://localhost:4000/api/health` doit continuer a repondre en JSON, ce qui confirme que le
filtre sur `/api` fonctionne. Si le client appelle encore `localhost:4000` depuis un vrai
deploiement, c'est que `VITE_API_URL` n'avait pas la bonne valeur au moment du build.
