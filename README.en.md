# 05 MERN stack

Build a notes application with authentication on MongoDB, Express, React and Node, one step at
a time, so that each piece of the stack is introduced when the application actually needs it.

## Prerequisites

Node.js 20 or later and npm. A running MongoDB instance, either a local `mongod` reachable at
`mongodb://127.0.0.1:27017` or a free MongoDB Atlas cluster, whose connection string goes in the
same variable. A tool to call the API directly, `curl` or any HTTP client, is useful for the
server only steps. On the language side, modern JavaScript is assumed (modules, async and await,
destructuring, array methods) plus enough React to read a function component. The repository is
a simple monorepo: `server` holds the Express API in ES modules, `client` holds the Vite and
React front end. There are no npm workspaces, each application has its own `package.json` and
its own `npm install`.

## Install and run

From the repository root, install both applications:

```
npm run install:all
```

Then create the two configuration files by copying the committed templates:

```
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Open `server/.env` and set at least `MONGODB_URI` and `JWT_SECRET`. The `.env` files are ignored
by git and never leave your machine. Only the `.env.example` files are versioned.

The server and the client run as two separate processes, so use two terminals:

```
npm run dev:server
npm run dev:client
```

The API answers on `http://localhost:4000`, starting with `http://localhost:4000/api/health`,
and the client is served on `http://localhost:5173`. From step 17 on, `npm run build` produces
`client/dist` and `npm run start` runs the server alone, which serves the built client when
`NODE_ENV` is set to `production`.

Dependencies change during the course: Mongoose and dotenv at step 02, cors at step 04, bcryptjs
at step 09, jsonwebtoken at step 10, react-router-dom at step 13, multer at step 15. Run the
install again after switching to a branch whose `package.json` has changed.

## Following the course through the branches

Each step is a branch. The code on branch `step-NN-slug` is the state of the project once that
step is finished, including the comments that explain the choices made.

```
git checkout step-01-initialisation-monorepo
git checkout step-02-connexion-mongodb
```

Branch names stay in French because they are the actual branch names in the repository.

The recommended rhythm is to read the matching section of [CONCEPTS.en.md](CONCEPTS.en.md),
switch to the branch, read the delivered code, then do the exercise at the end of the section
before moving on. Comparing two consecutive branches with
`git diff step-10-connexion-et-jwt step-11-routes-protegees-serveur` shows exactly what the step
added. Step 11 attaches an owner to every note, so notes created before that step have no owner
and must be removed from the collection before testing.

The full ordered list of branches is in [AVANCEMENT.en.md](AVANCEMENT.en.md).

## Related documents

[AVANCEMENT.en.md](AVANCEMENT.en.md) tracks progress as a checklist.
[CONCEPTS.en.md](CONCEPTS.en.md) explains the concept behind each step, the trap that comes with
it, and a solved exercise.
[README.md](README.md) is the French version of this document.
