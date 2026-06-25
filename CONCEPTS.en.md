# Concepts

This document follows the same order as the course. Each section matches one step and one branch
of the repository, and covers the problem the step answers, the idea behind it, how that idea is
applied to the notes application, the mistake that usually comes with it, and a short exercise
followed by its solution.

Read a section before checking out the matching branch, then read the delivered code with the
section in mind. The file names quoted here are the ones actually present in that branch, under
`server` for the Express API and `client` for the React front end.

## 01 Monorepo layout and an Express server in ES modules

### The problem

A full stack project is two programs, not one. The API runs under Node, the interface runs in a
browser, and each has its own dependencies, its own build tool and its own start command. Put
them in the same folder without a plan and the two dependency trees collide. Put them in two
separate repositories and every change that crosses the boundary needs two commits, two clones
and a matching pair of versions.

### The idea

A monorepo keeps the two applications in one repository but not in one package. Each application
owns its `package.json` and installs into its own `node_modules`. The root package exists only to
carry the commands that operate on the subfolders, using `npm --prefix <folder>` so that npm runs
inside that folder. No npm workspaces here: workspaces hoist dependencies into a shared tree,
which is convenient but hides which application really depends on what.

The server side uses ES modules. Setting `"type": "module"` in `server/package.json` makes `import`
the only syntax available, aligns the server with the client, and enables top level `await`.

### In this project

`package.json` is private, named `mern-notes`, has no dependencies at all, and
declares `install:server` running `npm --prefix server install` and `dev:server` running
`npm --prefix server run dev`. The two matching client scripts arrive at step 04.

`server/package.json` declares `"type": "module"`, `express` in `^4.19`, `nodemon` as
a dev dependency, and the two scripts `dev` (`nodemon src/server.js`) and `start`
(`node src/server.js`). The pair matters: `nodemon` restarts on every file change during
development, `node` runs the process once in production.

`server/src/server.js` is deliberately short:

```js
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

const port = process.env.PORT || 4000;
```

`express.json()` is what fills `req.body` on POST and PUT. Without it, the property stays
`undefined` and the cause is not obvious. The health route comes first because it separates two
questions that beginners tend to merge: is the server listening at all, and is my feature
correct. `.gitignore` ignores `node_modules`, `.env` and `dist`.

### Common mistake

Running `npm install express` from the repository root. The dependency lands in the root
`package.json` and in a root `node_modules`, the server appears to work because Node walks up the
directory tree looking for modules, and the day the server folder is deployed alone, Express is
missing. Install inside `server`, or use `npm --prefix server install <package>`.

The second frequent mistake is mixing module systems: writing `require("express")` in a package
declared as `"type": "module"` throws `require is not defined in ES module scope`.

### Exercise

Add a route `GET /api/version` that answers with the Node version running the process and the
value of `PORT` actually in use.

Solution.

```js
app.get("/api/version", (req, res) => {
  res.json({ node: process.version, port });
});
```

Declare it after `const port` is defined, or read `process.env.PORT` again inside the handler.
`process.version` is a plain string such as `v20.11.0`. Nothing here needs a dependency, which is
the point: most of what a small API does is already in Node and Express.
