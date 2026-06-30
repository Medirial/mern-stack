# Progress

One line per step, in course order. Tick a box once the branch has been read, run and its
exercise completed.

- [x] step-01-initialisation-monorepo : root package.json orchestrating server and client, plus an Express server in ES modules with a health route
- [x] step-02-connexion-mongodb : Mongoose connection opened before listen, configuration moved to .env, health route reporting the database state
- [x] step-03-modele-note-et-api-rest : Note schema and the five CRUD routes split into router, controller and error middleware
- [x] step-04-client-react-et-cors : Vite and React client on port 5173, cors middleware on the server, first fetch written inside the component
- [x] step-05-service-http-client : all network calls moved into services/api.js, which normalises errors, and NoteList extracted from App
- [x] step-06-creation-de-note : controlled NoteForm posting a note and inserting the document returned by the server into local state
- [x] step-07-edition-et-suppression : NoteItem with a local edit mode, confirmed deletion, and update and delete handlers in App
- [x] step-08-chargement-et-erreurs : loading, error and saving states, a reusable loadNotes with a retry button, and a StatusMessage component
- [x] step-09-inscription-et-hachage : User model storing passwordHash, register handler with bcrypt hashing and a 409 on duplicate email
- [x] step-10-connexion-et-jwt : login handler comparing the hash and signing a JWT, register returning a token too, JWT_SECRET checked at startup
- [x] step-11-routes-protegees-serveur : requireAuth middleware reading the Bearer token, owner field on notes, every query scoped to the current user
- [x] step-12-contexte-auth-react : AuthProvider holding user and token, setAuthToken pushing the token into the HTTP service, AuthForm for login and signup
- [x] step-13-routes-protegees-client : react-router-dom pages, ProtectedRoute guarding /notes with Outlet, App reduced to the route table
- [x] step-14-persistance-de-session : token stored in localStorage, GET /auth/me restoring the user at startup, automatic sign out on any 401
- [x] step-15-upload-de-fichier : multer disk storage with size and type limits, attachment field on notes, uploads served statically and displayed
- [ ] step-16-pagination-et-recherche : listNotes reading page, limit and q, returning items with totals, plus SearchBar and Pagination on the client
- [ ] step-17-preparation-deploiement : required variables checked at startup, comma separated CORS origins, and client/dist served by Express in production
