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


## 02 Connecting to MongoDB and externalising configuration

### The problem

The server of step 01 stores nothing. Adding a database raises two questions at once. Where does
the connection string live, given that it differs on every machine and must never be committed,
and when is the connection opened, given that a request arriving before the database is ready
would fail in a confusing way.

### The idea

Configuration that changes between environments belongs in the environment, not in the code. The
`dotenv` package reads a `.env` file at startup and copies its content into `process.env`. The
real `.env` is ignored by git; a committed `.env.example` documents the expected keys so that a
newcomer knows what to fill in.

The connection is opened once, before `app.listen`, and a failure stops the process. A server that
listens without a database only produces a stream of 500 responses, which is harder to diagnose
than a process that refuses to start with a clear message.

### In this project

`server/.env.example` holds `PORT=4000` and
`MONGODB_URI=mongodb://127.0.0.1:27017/mern-notes`, with a comment showing the Atlas form
`mongodb+srv://user:password@cluster.mongodb.net/mern-notes`. Switching from a local database to a
hosted one changes one line of configuration and no line of code.

`server/src/config/db.js` exports `connectDB`. It reads `process.env.MONGODB_URI`,
throws an explicit error when the variable is missing, calls `mongoose.connect`, then logs the
host it reached. Logging the host is not decoration: it catches the case where you believe you
are working locally while the `.env` still points at a remote cluster.

`server/src/server.js` starts with `import "dotenv/config";` on the very first line,
then wraps the startup:

```js
try {
  await connectDB();
  app.listen(port, () => { ... });
} catch (error) {
  console.error("Impossible de demarrer le serveur:", error.message);
  process.exit(1);
}
```

Top level `await` works because the server is an ES module. The health route now also reports
`db: mongoose.connection.readyState === 1 ? "up" : "down"`, so a single call distinguishes a
process that answers from a process that can actually read data.

### Common mistake

Placing `import "dotenv/config"` after the other imports. ES module imports are evaluated in
order and before any statement in the file body, so a module that reads `process.env` at load time
sees empty values. The symptom is a `MONGODB_URI` that looks correct in the file yet arrives as
`undefined`. The same trap explains why `import dotenv from "dotenv"; dotenv.config();` placed
halfway down the file is unreliable.

A close second is committing `.env` because it was created before `.gitignore`. Git keeps tracking
files it already knows; `git rm --cached server/.env` is needed to undo that.

### Exercise

Make the server fail at startup with a readable message when `MONGODB_URI` points at a database
name that is empty, for instance `mongodb://127.0.0.1:27017/`.

Solution.

```js
const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error("La variable MONGODB_URI est absente.");
}

if (!/\/[^/?]+(\?|$)/.test(uri.replace(/^mongodb(\+srv)?:\/\/[^/]+/, ""))) {
  throw new Error("MONGODB_URI ne precise aucun nom de base de donnees.");
}
```

Mongoose would otherwise connect to the default `test` database and everything would appear to
work until you look for your documents in the wrong place.


## 03 Note model and a REST API in three layers

### The problem

MongoDB accepts any document shape. That freedom becomes a problem the day one note has a `title`,
another a `titre`, and a third a title of four thousand characters. The second problem is
structure: writing five route handlers inline in `server.js` works for five routes and collapses
at twenty.

### The idea

Mongoose adds a schema on top of a schemaless database. The schema declares the fields, their
types, their constraints and their defaults, and validates every write. On top of that, the API is
split into three layers with one responsibility each. The router describes the HTTP surface, the
controller does the work, and an error middleware turns exceptions into responses. Express
recognises an error middleware by its four parameter signature, `(err, req, res, next)`.

### In this project

`server/src/models/Note.js` defines `title` as a required, trimmed String limited to
120 characters and `content` as a String defaulting to the empty string, with
`{ timestamps: true }`. `trim` matters more than it looks: without it a title made only of spaces
satisfies `required` and displays as blank. `timestamps` maintains `createdAt` and `updatedAt`,
and it is `updatedAt` that drives the sort.

`server/src/controllers/notes.controller.js` exports `listNotes`, `getNote`,
`createNote`, `updateNote` and `deleteNote`. Every handler is async and wrapped in `try/catch`
that calls `next(error)`, because Express 4 does not catch rejected promises on its own: an
unhandled rejection leaves the request hanging until the browser times out. `updateNote` uses:

```js
const note = await Note.findByIdAndUpdate(
  req.params.id,
  { title: req.body.title, content: req.body.content },
  { new: true, runValidators: true }
);
```

`new: true` returns the document after the change instead of before it, and `runValidators: true`
is not optional: Mongoose skips schema validators on updates by default, so a 500 character title
would go straight through. `deleteNote` answers `204` with no body.

`server/src/routes/notes.routes.js` declares the five routes on an `express.Router`,
with paths relative to the mount point. `server/src/middlewares/error.js` exports
`notFound` and `errorHandler`, which maps `ValidationError` and `CastError` to 400 and everything
else to 500, always as `{ message }`. In `server.js`, `notFound` and `errorHandler` are mounted
last, after the routes.

### Common mistake

Passing `req.body` directly to `Note.create`. Whatever the client sends is written, including
fields you never declared. The controller instead names the accepted fields one by one, which is
the same discipline that will keep `owner` safe at step 11.

The other classic is mounting `notFound` before the routes. Express walks middlewares in
declaration order, so every request would answer 404 before reaching a handler.

### Exercise

Add an optional `pinned` boolean to the schema, default `false`, and make the list return pinned
notes first.

Solution.

```js
pinned: { type: Boolean, default: false }
```

```js
const notes = await Note.find().sort({ pinned: -1, updatedAt: -1 });
```

Mongoose sorts on several keys in the order they are written, and `-1` on a boolean puts `true`
first. Remember to add `pinned` to the field list in `createNote` and `updateNote`, otherwise the
value can never be set through the API even though the schema accepts it.


## 04 React client and the CORS authorisation

### The problem

The client runs on `http://localhost:5173` and the API on `http://localhost:4000`. Same machine,
same protocol, different ports, and that is enough for the browser to call them different origins.
The request leaves, the server answers, and the browser throws the answer away with a console
message about `Access-Control-Allow-Origin`. Nothing in the server logs suggests a problem, which
makes the first encounter memorable.

### The idea

The same origin policy is enforced by the browser, not by the server. It is the server that must
declare which foreign origins are allowed to read its responses, through response headers. The
`cors` middleware writes those headers and answers the preflight `OPTIONS` request that the
browser sends before any non trivial call. The allowed origin is read from the environment,
because it will be a real domain in production.

On the client side, Vite exposes only variables prefixed with `VITE_` to the browser bundle. That
prefix is a safety rule: anything not prefixed stays on the build machine and cannot leak into
shipped JavaScript.

### In this project

`client/package.json` pulls React and ReactDOM in `^18`, with `vite` and
`@vitejs/plugin-react` as dev dependencies. `client/vite.config.js` pins
`server.port` to `5173` rather than letting Vite pick a free port, because the origin must match
exactly what the server allows. `client/index.html` contains only `<div id="root">` and a module
script pointing at `/src/main.jsx`, which is where Vite starts building the dependency graph.

`client/.env.example` holds `VITE_API_URL=http://localhost:4000/api`.

On the server, `server/src/server.js` adds one line before the routes:

```js
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
```

and `server/.env.example` gains `CLIENT_URL=http://localhost:5173`.

`client/src/App.jsx` calls `fetch` directly inside a `useEffect` with an empty
dependency array, stores the parsed array in a `notes` state and renders title and content. The
call is written in the component on purpose; step 05 explains why it has to move. The root
`package.json` gains `install:client`, `install:all` and `dev:client`; running both servers means
opening two terminals, with no extra dependency.

### Common mistake

Forgetting the empty dependency array on `useEffect`. The effect then runs after every render,
`setNotes` triggers a render, and the component loops through requests until the tab freezes.

The other one is misreading the CORS error as a server bug. The server did answer, correctly, with
a 200. Checking the network tab shows the response present but blocked, which points at headers
rather than at the handler. Note also that in development React StrictMode mounts, unmounts and
remounts components, so seeing the initial request twice is expected.

### Exercise

Display a message when the API is unreachable instead of leaving the list empty.

Solution.

```jsx
const [erreur, setErreur] = useState(null);

useEffect(() => {
  fetch(`${import.meta.env.VITE_API_URL}/notes`)
    .then((response) => response.json())
    .then(setNotes)
    .catch(() => setErreur("API injoignable"));
}, []);
```

Render `erreur` above the list when it is not null. This is a first sketch of the state handling
that step 08 formalises, and it already shows that `fetch` only rejects on a network failure, not
on a 404 or a 500.


## 05 A single HTTP service on the client

### The problem

The `fetch` call of step 04 lives inside the component. With four more calls to come, the base
URL, the JSON headers, the status checks and the error handling would be copied five times. The
day an `Authorization` header becomes mandatory, five places need editing and one will be missed.
Worse, `fetch` does not reject on a 404 or a 500, so a component that only chains `.then` happily
stores an error payload where it expected a note.

### The idea

Put every network call behind one module. Components ask for data by name and receive plain
JavaScript objects; they know nothing about URLs, verbs, serialisation or status codes. Inside the
module, a private `request` function centralises the boring parts and, above all, normalises
failure: any non `ok` response becomes a thrown `Error` carrying a readable message and the HTTP
status. From then on `try/catch` works the way it does for synchronous code.

### In this project

`client/src/services/api.js` reads `BASE_URL` from `import.meta.env.VITE_API_URL`
and defines:

```js
const response = await fetch(`${BASE_URL}${path}`, config);

if (response.status === 204) {
  return null;
}

const data = await response.json();

if (!response.ok) {
  const error = new Error(data.message || "Une erreur est survenue");
  error.status = response.status;
  throw error;
}

return data;
```

The `204` shortcut matters because `response.json()` on an empty body throws a parsing error even
though the request succeeded. The `error.status` property lets callers behave differently on a 401
without parsing message text, which step 14 relies on. Serialisation happens here too: when
`options.body` is defined it is passed through `JSON.stringify`, so public functions accept
ordinary objects. Only `getNotes()` and `getNote(id)` are exported at this step.

`client/src/App.jsx` now calls `getNotes()` in its effect, and the rendering moves to
`client/src/components/NoteList.jsx`, a presentational component that receives a
`notes` prop, holds no state and knows nothing about the API. Its key is `note._id`. The server is
untouched at this step.

### Common mistake

Keying the list on the array index. As long as the list only grows at the end nothing breaks, but
delete the first note and React reuses the wrong DOM nodes, which shows up later as an edit form
pre filled with the previous note. `_id` is stable and unique, so it is the right key.

The other mistake is a service that swallows errors and returns `null` on failure. The caller then
cannot distinguish "no data" from "the call failed", and the message from the server is lost.
Throwing keeps the information.

### Exercise

Add a `getNotesCount()` function that returns the number of notes without changing the API.

Solution.

```js
export async function getNotesCount() {
  const notes = await request("/notes");
  return notes.length;
}
```

It reuses `request`, so it inherits the error handling for free. Note that this fetches every
document just to count them, which is exactly the pattern step 16 replaces with a server side
`countDocuments`.


## 06 Creating a note from a controlled form

### The problem

The application can read notes and the API can create them since step 03, but nothing connects the
two. A plain HTML form would post to the server and reload the page, which throws away the whole
React state. And once the note is created, the list has to reflect it without a full page refresh.

### The idea

A controlled input takes its displayed value from React state and reports every keystroke through
`onChange`. The state is the single source of truth, the DOM only mirrors it. That is what makes
clearing the form after submission a one line assignment, and what makes validation possible
before anything is sent.

The submit handler calls `event.preventDefault()` to cancel the browser navigation, then does the
work itself. After a successful POST, the state is updated with the document returned by the
server rather than the values typed in the form, because only the server version carries the
identifier and the timestamps generated by MongoDB.

### In this project

`client/src/services/api.js` adds one function:

```js
export function createNote(data) {
  return request("/notes", { method: "POST", body: data });
}
```

It returns the promise without awaiting it. The caller knows its React context and decides what to
do with the result and with a possible error.

`client/src/components/NoteForm.jsx` holds `title` and `content` in two `useState`
hooks, disables the button while `title.trim() === ""`, and its `handleSubmit` calls
`event.preventDefault()`, then `await onCreate({ title, content })`, then clears both fields. The
`trim` check mirrors the `trim` on the Mongoose schema, so an all spaces title is rejected without
a round trip.

`client/src/App.jsx` owns the handler:

```js
async function handleCreate(data) {
  const note = await createNote(data);
  setNotes([note, ...notes]);
}
```

A new array is built; `notes.push(note)` would mutate the existing one. React compares references
to decide whether to re render, and a mutation in place is invisible to that comparison. `NoteForm`
renders above `NoteList`. The server is unchanged, since it has accepted POST since step 03.

### Common mistake

Passing `value` to an input without an `onChange`. React then pins the field to a value that never
changes and typing appears to do nothing, with a console warning about a controlled component
without a change handler. The mirror mistake is omitting `value` entirely, which gives an
uncontrolled field that React cannot clear after submission.

Forgetting `event.preventDefault()` produces a full page reload and a list that resets, which is
easy to mistake for a failed request.

### Exercise

Prevent the same title being created twice in a row while the list is displayed.

Solution.

```js
const dejaPresent = notes.some(
  (note) => note.title.trim().toLowerCase() === title.trim().toLowerCase()
);
```

Pass the result down as a prop and add it to the disabled condition of the button. This is a
client side convenience only: a second browser tab could still create the duplicate, so a real
guarantee would need a unique index in MongoDB, exactly as `User.email` gets one at step 09.


## 07 Editing and deleting, the complete CRUD cycle

### The problem

Two operations are missing. Editing needs a place to keep the draft while the user types, because
the note displayed comes from the parent and must not change until the save succeeds. Deleting is
irreversible and one misplaced click destroys data. Both raise the same question: which component
owns which piece of state.

### The idea

Local state belongs where it is used. Whether a row is in edit mode concerns that row alone, so it
lives in the row. The list of notes is shared by the form, the list and every handler, so it lives
in the parent. Keeping a draft separate from the source note is what makes Cancel possible: it
restores the parent values without touching the network.

Immutable updates apply here too. `map` rebuilds the array replacing one element, `filter`
rebuilds it without one element, both produce a new reference that React can detect.

### In this project

`client/src/services/api.js` adds `updateNote(id, data)` in PUT and `deleteNote(id)`
in DELETE. The server answers 204 on delete, so `request` returns `null` and there is nothing to
read back.

`client/src/components/NoteItem.jsx` is new. It holds `editing`, `title` and
`content`, initialised from the note. In display mode it shows the title, the content, the update
date formatted with `new Date(note.updatedAt).toLocaleString("fr-FR")` (the API sends an ISO
string, not a Date), and two buttons. In edit mode it shows two controlled fields plus Save and
Cancel. `handleCancel` copies the parent values back and leaves edit mode without any request.
`handleDelete` guards with `window.confirm` before calling `onDelete`.

`client/src/components/NoteList.jsx` now renders one `NoteItem` per note and passes
`onUpdate` and `onDelete` through. `client/src/App.jsx` implements both handlers:

```js
setNotes(notes.map((note) => (note._id === id ? updated : note)));
```

```js
setNotes(notes.filter((note) => note._id !== id));
```

Comparing `_id` rather than relying on position is required, since the order can change on the
next reload.

### Common mistake

Lifting the edit mode into `NoteList` or `App`. It forces the parent to track which row is being
edited, to pass that identifier down, and to reset it after every operation, for no benefit.

The subtler mistake is initialising `useState(note.title)` and expecting it to follow later prop
changes. The initial value is only read on the first render; if the parent replaces the note, the
draft keeps the old text. Here the draft is refreshed by Cancel and by leaving edit mode, which is
enough, but it explains why syncing state from props usually needs a `key` change or an effect.

### Exercise

Disable the Save button while the title field is empty, as `NoteForm` already does.

Solution.

```jsx
<button type="button" onClick={handleSave} disabled={title.trim() === ""}>
  Enregistrer
</button>
```

Without it, saving an empty title sends the PUT, `runValidators: true` makes Mongoose reject it,
the error middleware answers 400, and the message would be lost until step 08 adds error display.


## 08 Loading, error and empty states

### The problem

Up to now every failure ends in `console.error`. The user sees an empty page and cannot tell an
empty notebook from a server that is down, from a request still in flight. And nothing prevents a
double click from sending the same creation twice.

### The idea

An asynchronous call has more than two outcomes. There is the pending state, the failed state, the
successful but empty state, and the successful with data state. Each one deserves its own branch
in the render, otherwise two very different situations look identical on screen.

Reads and writes deserve separate flags. A read replaces the content, so `loading` can hide the
list. A write happens next to content that is already displayed, so `saving` must not blank the
screen; it only disables the controls to prevent a second submission while the first is in
flight. `finally` is the right place to clear a flag, since it runs on both branches.

### In this project

`client/src/components/StatusMessage.jsx` is a four line presentational component
receiving `type` (`"info"` or `"error"`) and `children`, and applying `status status-${type}`.

`client/src/App.jsx` gains `loading` (initially `true`), `error` (initially `null`)
and `saving` (initially `false`). The initial fetch moves into a named `loadNotes` function so the
retry button can call it again:

```js
async function loadNotes() {
  setLoading(true);
  setError(null);
  try {
    const data = await getNotes();
    setNotes(data);
  } catch (err) {
    setError(err.message);
  } finally {
    setLoading(false);
  }
}
```

A `renderContent` function covers the four cases in order: loading shows
`Chargement des notes...`, an error shows the message plus a `Reessayer` button wired to
`loadNotes`, an empty array shows `Aucune note pour le moment`, and otherwise the list is
rendered. `handleCreate`, `handleUpdate` and `handleDelete` follow the same shape with `saving`
around the call, and `saving` flows down to `NoteForm` and `NoteItem`, whose buttons carry
`disabled={saving}` and whose submit label becomes `Envoi en cours...`.

### Common mistake

Testing `error` before `loading`, or testing `notes.length === 0` first. Order decides what the
user sees: with the empty check first, "no notes yet" flashes on every load and appears again when
the server is unreachable, which is simply wrong. Loading, then error, then empty, then data.

The other mistake is forgetting `setError(null)` at the start of a retry. The old message stays on
screen next to fresh data and looks like a bug that keeps coming back.

### Exercise

Keep the list visible while a reload is in progress instead of replacing it with the loading
message.

Solution.

```js
if (loading && notes.length === 0) {
  return <StatusMessage type="info">Chargement des notes...</StatusMessage>;
}
```

Then render the list with a `disabled` or dimmed style while `loading` is true. This is the same
reasoning that separates `saving` from `loading`: showing a spinner over existing content is
usually less disruptive than removing the content.


## 09 Registration and password hashing

### The problem

Every note in the collection belongs to everyone. Adding accounts means storing passwords, and a
stored password is a liability: databases leak, backups get copied, developers read documents in a
shell. Storing what the user typed is never acceptable, and encrypting it is barely better since
whoever holds the key holds every password.

### The idea

A password is not stored, it is hashed. A hash function is one way: from the password it produces a
fixed string, and from that string nothing brings the password back. Verification works by hashing
the submitted password again and comparing the results, which is why a login check never needs the
original value.

`bcrypt` adds two things a plain hash lacks. It generates a random salt per password, so two
identical passwords produce different hashes and precomputed tables are useless. And it is
deliberately slow, with a configurable cost, so brute force costs real time. The salt travels
inside the resulting string, which is why `bcrypt.compare` needs nothing else.

### In this project

`server/src/models/User.js` declares `email` as required, unique, lowercase and
trimmed, and `passwordHash` as a required String, with timestamps. `lowercase` and `trim`
normalise before writing; without them `" Alice@Mail.fr "` and `"alice@mail.fr"` would coexist as
two accounts. The field is named `passwordHash`, not `password`, so that every reading of the code
states what is really stored and an accidental plaintext write stands out.

`server/src/controllers/auth.controller.js` implements `register`. It rejects a
missing email or password with 400, imposes at least 8 characters, looks for an existing user with
`User.findOne({ email: email.toLowerCase().trim() })` and answers 409 if there is one, then:

```js
const passwordHash = await bcrypt.hash(password, 10);
const user = await User.create({ email, passwordHash });

res.status(201).json({ user: { id: user.id, email: user.email } });
```

The cost of 10 is the usual compromise. The response is built field by field: returning the
document would expose `passwordHash`.

`server/src/routes/auth.routes.js` exposes `POST /register` and is mounted on
`/api/auth` in `server.js`. The client is untouched; check with `curl` that a second registration
with the same email answers 409 and that the stored hash starts with `$2`.

### Common mistake

Trusting `unique: true` as a validator. It is not one, it asks MongoDB for a unique index, the
index is built in the background, and a duplicate surfaces as a raw driver error with code 11000
rather than a clean 409. The explicit `findOne` check in the controller is what produces the
readable answer.

The other mistake is returning the user document as is. `res.json(user)` ships the hash to the
browser, where it has no business being.

### Exercise

Reject an email that does not look like an address before touching the database.

Solution.

```js
const emailValide = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

if (!emailValide) {
  return res.status(400).json({ message: "Adresse email invalide" });
}
```

Place it next to the length check. This kind of pattern only filters obvious typos; the only real
proof that an address exists is sending a message to it and waiting for a confirmation click.


## 10 Login and issuing a JWT

### The problem

Accounts exist but nothing carries an identity from one request to the next. HTTP has no memory:
each call arrives alone, with no notion of who sent it. Asking for the email and the password on
every request is obviously out of the question, and keeping a session table in memory would break
as soon as the server restarts or runs in two processes.

### The idea

A JSON Web Token is a small self describing string signed with a server secret. It contains a
payload, a header and a signature. The client stores it and sends it back on every request; the
server verifies the signature and knows who is calling, without storing anything.

Two properties deserve attention. A JWT is signed, not encrypted: anyone can decode and read the
payload, so nothing confidential goes in it. And it stays valid until it expires, since there is
no server side record to revoke, which is why the expiry is kept short.

### In this project

`server/.env.example` adds `JWT_SECRET` and `JWT_EXPIRES_IN=7d`, with a comment
stating that the secret must be long, random and different in production, because whoever knows it
can forge a valid token for any account.

`server/src/controllers/auth.controller.js` adds a private helper:

```js
function signToken(user) {
  return jwt.sign({ sub: user.id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d"
  });
}
```

`sub`, for subject, is the conventional claim for the token holder. The `login` handler looks the
user up by normalised email, compares with `await bcrypt.compare(password, user.passwordHash)`,
and answers the exact same `401 { message: "Identifiants invalides" }` for an unknown email and
for a wrong password. Distinguishing the two would turn the login form into a tool for discovering
which addresses have an account here.

On success it returns `{ token, user: { id, email } }`, and `register` now returns the same pair,
so signing up logs you in directly. `POST /login` joins the auth router.
`server/src/server.js` refuses to start when `JWT_SECRET` is missing: without it,
`jwt.sign` would fail on the first login with an opaque 500. The client is unchanged.

### Common mistake

Putting sensitive data in the payload, such as a role that the client could read, or worse, the
password hash. Paste any token into a decoder and the payload appears in clear text. Only put
identifiers there.

Second mistake: a short, guessable or committed secret. A secret of `secret` means anyone can
craft a token with any `sub` and impersonate every user. Third: assuming a token can be cancelled.
Signing out only removes it from the client; the token itself stays valid until it expires.

### Exercise

Add the email to the token payload and read it back without a database call.

Solution.

```js
jwt.sign({ sub: user.id, email: user.email }, process.env.JWT_SECRET, { ... });
```

`jwt.verify` then returns `{ sub, email, iat, exp }` and the middleware of step 11 could set
`req.userEmail = payload.email`. The trade off is real: no extra read, but the value is frozen at
signing time, so a user who changes their address keeps the old one until the token expires. That
is exactly why step 14 reloads the user for `GET /auth/me`.


## 11 Protected routes and note ownership

### The problem

Tokens are issued but the notes API still ignores them. Anyone can call `GET /api/notes` and read
every note in the database, and `PUT /api/notes/:id` lets anyone modify a document that belongs to
someone else. Two things are missing: checking the token, and scoping the data to its owner.

### The idea

Verifying a token is the same work on every protected route, which makes it a middleware. It runs
before the handler, either rejects the request or attaches the identity to `req`, and the handlers
below can then assume an authenticated caller.

Scoping the data means the filter, not a check after the fact. Loading a document and then
comparing its owner works, but it is one forgotten comparison away from a leak. Putting the owner
in the query itself makes the mistake impossible: a document that does not match is simply not
found. And "not found" is the right answer, not "forbidden", since 403 would confirm that the note
exists.

### In this project

`server/src/middlewares/auth.js` exports `requireAuth`. It reads
`req.headers.authorization`, rejects with 401 when it is absent or does not start with `Bearer `,
slices the token off, and verifies it:

```js
const payload = jwt.verify(token, process.env.JWT_SECRET);
req.userId = payload.sub;
next();
```

`jwt.verify` checks both the signature and the expiry, and throws on failure, so the `catch`
answers 401 with a session invalid or expired message.

`server/src/models/Note.js` gains `owner` as a required indexed `ObjectId`
referencing `User`. The index is not cosmetic: every read now filters on that field.

`server/src/routes/notes.routes.js` places `router.use(requireAuth)` before all the
routes, so one line closes the whole API and no route added later can be left unprotected.

`server/src/controllers/notes.controller.js` applies the filter everywhere.
`listNotes` uses `Note.find({ owner: req.userId })`, `createNote` forces `owner: req.userId` and
never reads it from the body, and the three single document handlers switch to `findOne`,
`findOneAndUpdate` and `findOneAndDelete` with `{ _id: req.params.id, owner: req.userId }`. Notes
created before this step have no `owner` and must be deleted from the collection before testing.
The client does not send a token yet, so it receives 401 until step 12.

### Common mistake

Reading the owner from `req.body`. A client can send anything, so trusting `req.body.owner` lets
anyone drop a note into another account or read someone else's data. The only trustworthy source
is the verified token.

The other mistake is placing `router.use(requireAuth)` after the route declarations. Middlewares
apply to what follows them, so the routes above stay wide open while everything looks protected.

### Exercise

Also expose the owner email on a note without a second request.

Solution.

```js
const notes = await Note.find({ owner: req.userId })
  .sort({ updatedAt: -1 })
  .populate("owner", "email");
```

`populate` replaces the `ObjectId` with the referenced document, restricted here to `email`. It
costs a second query executed by Mongoose, which is why it is worth it for a display and pointless
here, where every note belongs to the caller anyway.


## 12 React authentication context

### The problem

The server now answers 401 to everything. The client needs to log in, keep the token, attach it to
every request and let several components know whether a user is signed in. Passing `user` and
`token` down through props would thread them through components that have no interest in them,
and the HTTP service is not a component at all, so it cannot read a hook.

### The idea

Context solves the sharing part. A provider holds the state at the top of the tree and any
descendant reads it directly, whatever the depth. A custom hook wraps `useContext` and throws when
called outside the provider, which turns a confusing null dereference into a precise message.

The service part is solved differently. Since `api.js` is a plain module, the token is stored in a
module level variable and the context pushes it in through an exported setter. One place adds the
header, so it can never be forgotten on a call.

### In this project

`client/src/services/api.js` adds `let authToken = null`, an exported
`setAuthToken(token)`, and inside `request`:

```js
if (authToken) {
  config.headers.Authorization = `Bearer ${authToken}`;
}
```

It also adds `login(credentials)` and `register(credentials)` posting to `/auth/login` and
`/auth/register`.

`client/src/context/AuthContext.jsx` defines `AuthProvider`, holding `user` and
`token`, and a private `appliquerSession` that calls `setAuthToken`, `setToken` and `setUser`. Two
destinations receive the token on purpose: the service, so it goes out on the wire, and React
state, so the interface re renders. Missing the first gives 401s, missing the second leaves the
login form on screen after a successful login. `signIn` and `signUp` call the service then apply
the session, `signOut` resets all three. `useAuth` throws when the context is `null`.

`client/src/components/AuthForm.jsx` is a single controlled form for both modes: a
`mode` prop of `"login"` or `"register"` picks the label and the action, the error message from the
API is displayed through `StatusMessage`, and a text button toggles between the two modes.

`client/src/main.jsx` wraps `App` in `AuthProvider`, and `App.jsx` shows `AuthForm`
when `token` is null, otherwise the notes interface with the email and a sign out button. The token
lives in memory only: reloading the page signs you out, which step 14 fixes.

### Common mistake

Declaring hooks after an early return. In `App.jsx` every `useState` and `useEffect` sits above the
`if (!token)` branch, because React requires the same hooks in the same order on every render. A
`useState` placed after a conditional return breaks as soon as the condition flips.

The other mistake is reading `user.email` while `user` is still null, during the render that
follows sign out but precedes the redirect.

### Exercise

Expose an `isAuthenticated` boolean from the context instead of testing `token` everywhere.

Solution.

```js
const value = { user, token, isAuthenticated: token !== null, signIn, signUp, signOut };
```

Consumers then read `const { isAuthenticated } = useAuth()`. The benefit is not the shorter test
but the single definition: at step 14, being authenticated will also require the session check to
be finished, and only one line will need to change.


## 13 Client routing and route guards

### The problem

`App.jsx` decides what to display with an `if` on the token. It works with two screens and stops
working with four: there is no URL to bookmark, the back button does nothing useful, and the login
screen and the notes screen cannot be linked to. Meanwhile `App` accumulates the notes state, the
auth mode state and the whole layout.

### The idea

A router maps URLs to components. The address bar becomes application state that the browser
already knows how to save, share and navigate. `react-router-dom` declares routes as JSX, and a
route without a `path` acts purely as a wrapper for its children, which is what makes a guard
possible: one component checks the condition and either redirects or renders `<Outlet />`, the
placeholder where the matching child route is injected.

Pages are the natural unit. One page per screen keeps the route table readable at a glance and
gives each screen a place to own its state.

### In this project

`react-router-dom` in `^6` joins `client/package.json`.

`client/src/pages/LoginPage.jsx` and `RegisterPage.jsx` render `AuthForm` in the
matching mode, call `useNavigate` to reach `/notes` on success, and return
`<Navigate to="/notes" replace />` immediately when a token already exists. `AuthForm` itself is
unchanged: it knows nothing about routing and only calls the callbacks it is given.

`client/src/pages/NotesPage.jsx` receives everything that concerned notes in
`App.jsx`, moved as is: `notes`, `loading`, `error`, `saving`, `loadNotes`, the three handlers, the
rendering and the sign out button. The token test inside the effect disappears, because
`ProtectedRoute` guarantees the page is only mounted for an authenticated user.

`client/src/components/ProtectedRoute.jsx` is short:

```jsx
if (!token) {
  return <Navigate to="/login" replace />;
}

return <Outlet />;
```

`replace` overwrites the current history entry instead of adding one; without it the back button
would return to `/notes`, which redirects again, trapping the user.

`main.jsx` wraps everything in `BrowserRouter`, outside `AuthProvider`, so the auth context can use
navigation if needed. `App.jsx` now holds only the route table: `/` redirects to `/notes`, `/login`
and `/register` are public, `/notes` is a child of `element={<ProtectedRoute />}`, and `*` renders
a short not found page with a `Link` home. No business logic changed at this step.

### Common mistake

Putting the `*` route before the others. React Router 6 keeps the best match, but ordering still
matters for readability and for nested groups, and a catch all placed high is a reliable way to
lose an afternoon.

Using `<a href="/notes">` instead of `<Link to="/notes">` is the other one: a real anchor reloads
the whole application from the server, which empties the in memory auth state.

### Exercise

Send the user back to the page they wanted after logging in, instead of always to `/notes`.

Solution.

```jsx
const location = useLocation();
return <Navigate to="/login" state={{ from: location.pathname }} replace />;
```

In `LoginPage`, read `const { state } = useLocation()` and navigate to `state?.from || "/notes"`.
The router carries arbitrary state along a redirect, which avoids putting the return address in
the URL where it could be tampered with.


## 14 Session persistence

### The problem

The token lives in a React state, and React state disappears with the page. Pressing F5 signs the
user out, which is unusable. Storing the token in the browser is only half the answer: on the next
load the application holds a string and knows nothing about who it belongs to, whether it is still
valid, or whether the signing secret has changed since.

### The idea

`localStorage` survives reloads and tab closures. It is the right place for a token but not a
source of truth: a stored token can be expired, revoked by a secret rotation, or belong to a
deleted account. The server decides, through a route that answers only for a valid token and
returns the matching user.

That check is asynchronous, which creates a third state. Between the first render and the answer,
the application does not yet know whether the user is signed in, and treating that as "signed out"
would bounce a direct reload of `/notes` to the login page. An `initializing` flag keeps "I do not
know yet" distinct from "no".

### In this project

On the server, `server/src/controllers/auth.controller.js` adds `me`, which uses the
`req.userId` set by `requireAuth`, reloads the user and returns `{ user: { id, email } }`. It
reloads rather than trusting the payload because the account may have been deleted while the token
is still valid. `server/src/routes/auth.routes.js` exposes
`router.get("/me", requireAuth, me)`, with the middleware on that line only, since register and
login stay public.

On the client, `getMe()` joins `api.js`. `client/src/context/AuthContext.jsx`
isolates the key in `const STORAGE_KEY = "token"`, writes it in `appliquerSession`, removes it in
`signOut`, and restores the session in a mount effect:

```js
setAuthToken(jetonStocke);
try {
  const data = await getMe();
  setToken(jetonStocke);
  setUser(data.user);
} catch (error) {
  localStorage.removeItem(STORAGE_KEY);
  setAuthToken(null);
} finally {
  setInitializing(false);
}
```

`ProtectedRoute.jsx` shows `Verification de la session...` while `initializing` is true.

`api.js` also gains `setOnUnauthorized(callback)`, called whenever a response carries a 401, and
`AuthProvider` registers its `signOut` on mount, so a token expiring in an open tab signs the user
out instead of producing an error on every action.

### Common mistake

Skipping `initializing` and testing the token alone. On a direct load of `/notes` the first render
happens before `getMe` answers, the guard sees `null` and redirects, and the session that was
perfectly valid is lost. The bug is intermittent on a fast local server and systematic on a slow
connection.

The other mistake is trusting the stored token without asking the server. The interface then shows
a signed in user whose every request answers 401.

### Exercise

Sign out every open tab at once when one of them signs out.

Solution.

```js
useEffect(() => {
  function onStorage(event) {
    if (event.key === STORAGE_KEY && event.newValue === null) {
      signOut();
    }
  }
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}, []);
```

The `storage` event fires in the other tabs of the same origin, never in the one that made the
change, which is exactly the behaviour needed here. Returning the cleanup function matters: without
it every remount would add another listener.


## 15 Uploading an attachment

### The problem

`express.json()` reads JSON, and a JSON body cannot carry binary data without inflating it through
base64. A file arrives as `multipart/form-data`, split into parts with a randomly chosen boundary.
Once the bytes are received, three questions follow: where to write them, under what name, and how
to serve them back.

### The idea

`multer` parses multipart bodies. Used as a middleware in front of a handler, it writes the file to
disk and fills `req.file`. Two limits are non negotiable: a maximum size, because an unbounded upload
can fill the disk, and a type filter, because a gallery has no reason to accept anything else.

The stored name is generated by the server, never taken from the client, and its extension comes
from the accepted type rather than from the original name. The document stores that file name only,
not a full path or URL, so moving the folder or changing the domain requires no migration.

### In this project

`server/src/middlewares/upload.js` rebuilds the missing `__dirname` with
`path.dirname(fileURLToPath(import.meta.url))`, since ES modules do not define it and a relative
path would depend on the directory `node` was launched from. One table then drives both decisions:

```js
const extensionsParType = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp"
};
```

`fileFilter` accepts a mimetype only when it appears in `Object.keys(extensionsParType)` and rejects
the rest with a `MulterError`, so the error middleware answers 400 rather than 500. The file name is
`Date.now()`, a random number and the extension read in that same table, so nothing sent by the
client takes part in the naming. `limits.fileSize` is 2 MB.

`Note.js` gains `attachment: { type: String, default: null }`. The controller adds `attachFile`,
which checks that the note belongs to `req.userId`, stores `req.file.filename` and returns the note.
The route is `router.post("/:id/attachment", upload.single("file"), attachFile)`. Multer has already
written the file when the handler runs, so a rejected upload leaves an orphan on disk.

`server.js` serves the folder with `app.use("/uploads", express.static(uploadsDir))`, and
`errorHandler` maps `err instanceof multer.MulterError` to 400. Nothing in that path checks the
token: anyone who knows a file name can read it, which is exactly why the name is random and not
guessable. `server/uploads/.gitkeep` plus the `server/uploads/*` and `!server/uploads/.gitkeep` lines
in the root `.gitignore` keep the folder in the repository without any uploaded file.

On the client, `request` detects `options.body instanceof FormData` and then sets neither
`Content-Type` nor `JSON.stringify`. `uploadAttachment(id, file)` builds the `FormData` with the
field name `"file"`, `FILES_ORIGIN` is derived from `VITE_API_URL` by stripping the `/api` suffix,
and `NoteItem.jsx` offers a file input showing `${FILES_ORIGIN}/uploads/${note.attachment}`.

### Common mistake

Setting `Content-Type: multipart/form-data` by hand on a `FormData` request. The browser must write
that header itself because it has to append the boundary it generated; forcing it produces a body
the server cannot decode, and multer reports no file at all. A field name mismatch between
`formData.append("file", file)` and `upload.single("file")` has the same symptom: multer ignores the
part and `req.file` stays undefined.

The deeper mistake is trusting the mimetype. It is declared by the client and proves nothing. Had
the extension been taken from the original name, an upload declared as `image/png` but named
`piege.html` would land on disk as `.html`, and `express.static` would later serve it with
`Content-Type: text/html`, which the browser executes. Since step 14 the token lives in
`localStorage`, and from step 17 the client and the API share one origin in production, so the route
from a stored XSS to a stolen session would be complete. Deriving the extension from the allowed
type closes it.

### Exercise

Delete the previous image when a note receives a new one.

Solution.

```js
if (note.attachment) {
  await fs.promises.unlink(path.join(uploadsDir, note.attachment)).catch(() => {});
}
note.attachment = req.file.filename;
```

The empty catch is deliberate: a missing file must not fail the upload. Without it, every replaced
image stays on disk forever, like the orphans left by a rejected upload.


## 16 Pagination and search

### The problem

`GET /api/notes` returns every note the user owns. With twenty notes nobody notices; with two
thousand the query is slow, the payload is large and the browser renders a list nobody scrolls.
Filtering on the client would be worse, since the whole collection would still travel over the
network. Both the slice and the filter belong on the server.

### The idea

Query parameters carry the request options: which page, how many items, which search term. They
arrive as strings, or missing, or absurd, so each one is converted and bounded before use. An
unbounded `limit` is a denial of service in one request.

Returning a bare array stops working once there is pagination: the client needs the total to draw
the controls. The response becomes an object describing the slice, which means every piece of
client code that read the list has to be adapted.

### In this project

`server/src/controllers/notes.controller.js` rewrites `listNotes`:

```js
const page = Math.max(1, Number(req.query.page) || 1);
const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
```

When `q` is not empty, the filter gains `$or` on `title` and `content` with a case insensitive
`RegExp` built from an escaped term, through a small `echapperRegExp` helper. Escaping is a real
protection: a pattern such as `(((((a` can make the regex engine work for seconds, and a well
chosen one saturates the server. The two queries run together:

```js
const [items, total] = await Promise.all([
  Note.find(filtre).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
  Note.countDocuments(filtre)
]);
```

They are independent, so running them in parallel costs the slower one instead of the sum. The
response is `{ items, page, limit, total, totalPages }`.

On the client, `getNotes({ page, limit, q })` builds the query string with `URLSearchParams`, which
encodes spaces and accents correctly. `SearchBar.jsx` is a controlled field submitting on Enter or
on the button, plus a clear button; searching on every keystroke would send one request per
character, which is what a debounce is for and is left aside here. `Pagination.jsx` shows
`Page X sur Y` with Previous and Next disabled at the bounds rather than hidden, so the buttons do
not jump between renders.

`NotesPage.jsx` adds `page` and `query` state and a `useEffect` depending on both, reads
`data.items` and `data.totalPages`, and resets `setPage(1)` on a new search: staying on page 4 of a
result that has two pages would show an empty list read as "no results". After a creation or a
deletion it calls `loadNotes()` again instead of editing the local array, because the list is now
only a slice of the collection. The empty state distinguishes an empty notebook from a search with
no match.

### Common mistake

Forgetting `data.items` and keeping `setNotes(data)`. The state becomes an object, `notes.map` is
not a function or the list simply renders empty, and nothing in the console points at the response
shape having changed.

The other mistake is deep pagination with `skip`. MongoDB walks and discards the skipped documents,
so page 500 is measurably slower than page 1. Cursor based pagination on `updatedAt` avoids it, at
the cost of losing direct page numbers.

### Exercise

Let the user choose the page size among 5, 10 and 25.

Solution.

```jsx
<select value={limit} onChange={(event) => { setPage(1); setLimit(Number(event.target.value)); }}>
  {[5, 10, 25].map((n) => <option key={n} value={n}>{n} par page</option>)}
</select>
```

Add `limit` to the effect dependencies and pass it to `getNotes({ page, limit, q })`. Resetting the
page is required for the same reason as on search: the current page number may not exist once the
size changes. The server already clamps `limit` to 50, so a hand crafted request changes nothing.


## 17 Preparing for deployment

### The problem

Everything works with two processes, two ports and a local `.env`. A host offers none of that. It imposes its own port, provides variables through a dashboard rather than a file,
serves a single domain, and often gives a file system wiped on every restart. A missing variable
there does not produce a clear error, it produces a 500 on login or an unreachable database.

### The idea

Configuration is validated at startup, all at once, with a message listing what is missing. Failing
immediately is far cheaper than discovering the omissions one request at a time.

In production, one process can serve both the API and the built client. Express serves
`client/dist` as static files and falls back to `index.html` for anything that is not an API or an
uploads path, because a browser refreshing `/notes` asks the server for that URL and the server
knows nothing about React routes. In development the two servers stay separate, since Vite provides
hot reloading that this fallback cannot.

### In this project

`server/src/server.js` opens with the check below.

```js
const manquantes = ["MONGODB_URI", "JWT_SECRET"].filter((nom) => !process.env[nom]);

if (manquantes.length > 0) {
  console.error(`Variables d'environnement manquantes: ${manquantes.join(", ")}`);
  process.exit(1);
}
```

`CLIENT_URL` is split on commas and trimmed, then handed to `cors` as an array, so a client
reachable with and without `www` needs no code change. The production block sits after the API
routes and before `notFound`:

```js
if (process.env.NODE_ENV === "production") {
  app.use(express.static(clientDist));

  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/uploads")) {
      return next();
    }
    res.sendFile(path.join(clientDist, "index.html"));
  });
}
```

A comment above the static uploads mount recalls that `server/uploads` lives on the machine disk
and disappears on an ephemeral file system, where a real deployment would use an external object
store. `package.json` adds `build` (`npm --prefix client run build`) and `start`
(`npm --prefix server start`) alongside the install and dev scripts, and
`server/.env.example` is complete with `PORT`, `MONGODB_URI`, `JWT_SECRET`,
`JWT_EXPIRES_IN`, `CLIENT_URL` and `NODE_ENV`.

### Common mistake

Expecting `VITE_API_URL` to be read at runtime. Vite substitutes the literal string into the
generated files, so changing the variable on the host after the build has no effect whatsoever;
the client must be rebuilt. When the API is served from the same domain, `/api` is the right value.

The other mistake is placing the `app.get("*")` fallback before the API routes. Every request would
then receive `index.html`, including `GET /api/notes`, and the client would fail parsing HTML as
JSON.

### Exercise

Refuse to start in production when `JWT_SECRET` still holds the example value.

Solution.

```js
if (
  process.env.NODE_ENV === "production" &&
  process.env.JWT_SECRET.startsWith("changez-cette-valeur")
) {
  console.error("JWT_SECRET est encore la valeur d'exemple.");
  process.exit(1);
}
```

Place it right after the missing variables check. Shipping the example secret is worse than shipping
none: nothing fails, the application runs, and anyone who has read the repository can forge a token
for any account.
