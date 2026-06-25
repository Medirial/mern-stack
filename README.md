# 05 MERN stack

Construire une application de notes avec authentification, un serveur Express relie a MongoDB
et un client React, en introduisant chaque brique de l'integration front et back au moment ou
le projet en a reellement besoin.

## Prerequis

Node.js 20 ou plus recent et npm. Un terminal, un editeur de texte et un client HTTP comme
`curl` ou celui de votre editeur suffisent pour les etapes serveur. Cote langage, il faut etre
a l'aise avec le JavaScript moderne (fonctions flechees, destructuration, spread, `map` et
`filter`, promesses et `async` / `await`) et connaitre les bases de React: composants,
`useState`, `useEffect` et props.

Une instance MongoDB accessible est indispensable a partir de l'etape 02. Deux options
equivalentes pour le cours: un serveur MongoDB installe localement et joignable sur
`mongodb://127.0.0.1:27017`, ou un cluster gratuit MongoDB Atlas dont la chaine de connexion a
la forme `mongodb+srv://utilisateur:motdepasse@cluster.mongodb.net/mern-notes`. Le code ne fait
aucune difference entre les deux, seule la valeur de `MONGODB_URI` change.

Le depot est un monorepo simple, sans workspaces npm: `server` et `client` ont chacun leur
`package.json` et leur propre installation.

## Installation et lancement

Depuis la racine du depot:

```
npm run install:all
```

Ce script enchaine `npm --prefix server install` et `npm --prefix client install`. Le script
`install:client` n'existe qu'a partir de l'etape 04, avant cette branche seul `install:server`
est disponible.

Copiez ensuite les modeles de configuration:

```
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Sous Windows PowerShell, utilisez `Copy-Item server/.env.example server/.env`. Les fichiers
`.env` ne sont jamais commites, les `.env.example` documentent les variables attendues.
`server/.env.example` apparait a l'etape 02 et `client/.env.example` a l'etape 04. A partir de
l'etape 10, renseignez `JWT_SECRET` avec une valeur longue et aleatoire, sinon le serveur refuse
de demarrer.

Le serveur et le client tournent dans deux terminaux distincts:

```
npm run dev:server
npm run dev:client
```

Le serveur ecoute sur `http://localhost:4000` et expose `GET /api/health` pour verifier qu'il
repond et que la base est joignable. Le client Vite ecoute sur `http://localhost:5173`, port
fige dans `client/vite.config.js` parce que le middleware `cors` du serveur n'autorise que cette
origine.

Les dependances evoluent au fil du cours: `mongoose` et `dotenv` a l'etape 02, `cors` a
l'etape 04, `bcryptjs` a l'etape 09, `jsonwebtoken` a l'etape 10, `react-router-dom` a
l'etape 13, `multer` a l'etape 15. Apres un changement de branche, relancez l'installation si
un `package.json` a change.

## Suivre le cours par les branches

Chaque etape est une branche. Le code de la branche `step-NN-slug` est l'etat du projet une fois
l'etape terminee, commentaires d'explication compris.

```
git checkout step-01-initialisation-monorepo
git checkout step-11-routes-protegees-serveur
```

Le rythme conseille est de lire la section correspondante de [CONCEPTS.md](CONCEPTS.md), de
basculer sur la branche, de lire le code livre, puis de faire l'exercice de fin de section avant
de passer a la suite. Comparer deux branches consecutives avec
`git diff step-04-client-react-et-cors step-05-service-http-client` montre exactement ce que
l'etape a apporte.

Une precaution a l'etape 11: les notes creees avant cette branche n'ont pas de champ `owner` et
n'apparaitront plus jamais. Videz la collection `notes` avant de tester.

La liste ordonnee complete des branches se trouve dans [AVANCEMENT.md](AVANCEMENT.md).

## Documents lies

[AVANCEMENT.md](AVANCEMENT.md) suit la progression sous forme de cases a cocher.
[CONCEPTS.md](CONCEPTS.md) explique le concept de chaque etape, le piege qui l'accompagne et un
exercice corrige.
[README.en.md](README.en.md) est la version anglaise de ce document.
