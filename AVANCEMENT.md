# Avancement

Une ligne par etape, dans l'ordre du cours. Cochez une case une fois la branche lue, executee et
son exercice termine.

- [x] step-01-initialisation-monorepo : package.json racine d'orchestration, serveur Express en ESM et route GET /api/health
- [x] step-02-connexion-mongodb : connexion Mongoose au demarrage, configuration externalisee dans .env et etat de la base dans /api/health
- [x] step-03-modele-note-et-api-rest : schema Note avec timestamps, controleur CRUD, routeur /api/notes et middlewares notFound et errorHandler
- [x] step-04-client-react-et-cors : client Vite et React 18, variable VITE_API_URL et middleware cors autorisant l'origine du client
- [x] step-05-service-http-client : module services/api.js qui centralise fetch, gere le 204 et transforme les reponses en echec en exceptions
- [x] step-06-creation-de-note : formulaire controle NoteForm, POST /api/notes et insertion de la note renvoyee en tete de l'etat local
- [x] step-07-edition-et-suppression : NoteItem avec mode edition local, PUT et DELETE, mise a jour de l'etat par map et filter
- [ ] step-08-chargement-et-erreurs : etats loading, error et saving, composant StatusMessage, bouton Reessayer et blocage des doubles envois
- [ ] step-09-inscription-et-hachage : modele User avec passwordHash, hachage bcrypt en dix tours et POST /api/auth/register repondant 409 sur doublon
- [ ] step-10-connexion-et-jwt : POST /api/auth/login, signature d'un JWT portant sub, reponse 401 uniforme et garde sur JWT_SECRET au demarrage
- [ ] step-11-routes-protegees-serveur : middleware requireAuth, champ owner indexe sur les notes et filtrage systematique par proprietaire
- [ ] step-12-contexte-auth-react : AuthProvider et hook useAuth, entete Authorization pose par le service, AuthForm pour connexion et inscription
- [ ] step-13-routes-protegees-client : react-router-dom, pages LoginPage, RegisterPage et NotesPage, garde ProtectedRoute avec Outlet
- [ ] step-14-persistance-de-session : jeton conserve dans localStorage, restauration par GET /api/auth/me et deconnexion automatique sur 401
- [ ] step-15-upload-de-fichier : multer en stockage disque, champ attachment sur la note, dossier /uploads servi en statique et apercu de l'image
- [ ] step-16-pagination-et-recherche : parametres page, limit et q sur la liste, reponse paginee items plus totalPages, SearchBar et Pagination
- [ ] step-17-preparation-deploiement : controle des variables obligatoires, origines cors multiples et service de client/dist en production
