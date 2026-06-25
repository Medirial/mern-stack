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
