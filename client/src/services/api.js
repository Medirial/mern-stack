// Toutes les requetes du client passent par ce module. Le jour ou l'API change d'adresse,
// ou bien ou il faudra ajouter un entete d'authentification, un seul fichier sera a modifier.
const BASE_URL = import.meta.env.VITE_API_URL;

// Les fichiers ne sont pas servis sous /api mais a la racine du serveur. Plutot qu'une seconde
// variable d'environnement a tenir a jour, on retire le suffixe /api de celle qui existe deja.
export const FILES_ORIGIN = BASE_URL.replace(/\/api\/?$/, "");

// Le jeton vit dans une variable de module, pas dans un etat React. Les fonctions ci-dessous
// ne sont pas des composants et n'ont aucun moyen de lire un contexte: c'est le contexte
// d'authentification qui viendra pousser la valeur ici via setAuthToken.
let authToken = null;

export function setAuthToken(token) {
  authToken = token;
}

// Le service ne sait pas deconnecter un utilisateur, il ne connait ni React ni le routeur.
// Il se contente de prevenir celui qui s'est inscrit ici quand le serveur repond 401.
let onUnauthorized = null;

export function setOnUnauthorized(callback) {
  onUnauthorized = callback;
}

async function request(path, options = {}) {
  const envoiFichier = options.body instanceof FormData;

  const config = {
    method: options.method || "GET",
    headers: {}
  };

  // Avec un FormData on ne pose surtout pas Content-Type: le navigateur doit ecrire lui meme
  // multipart/form-data suivi de la frontiere qu'il tire au hasard. L'imposer casse le decodage.
  if (!envoiFichier) {
    config.headers["Content-Type"] = "application/json";
  }

  // On serialise ici plutot que dans chaque appelant: les fonctions publiques manipulent
  // des objets JavaScript ordinaires et n'ont pas a savoir que le transport se fait en JSON.
  if (options.body !== undefined) {
    config.body = envoiFichier ? options.body : JSON.stringify(options.body);
  }

  // Un seul endroit ajoute l'entete d'authentification. Le faire dans chaque appel serait
  // la garantie d'en oublier un, et donc de recevoir un 401 incomprehensible.
  if (authToken) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(`${BASE_URL}${path}`, config);

  // Un 401 signifie que le jeton est absent, expire ou invalide. Sans ce signal, l'interface
  // continuerait a afficher une session ouverte en enchainant les erreurs a chaque action.
  if (response.status === 401 && onUnauthorized) {
    onUnauthorized();
  }

  // 204 veut dire "c'est fait, pas de contenu". Appeler response.json() sur un corps vide
  // leverait une erreur de parsing alors que la requete s'est parfaitement deroulee.
  if (response.status === 204) {
    return null;
  }

  const data = await response.json();

  // fetch ne rejette pas sur un 404 ou un 500, il resout normalement. Sans cette conversion
  // en exception, un appelant croirait avoir recu une note alors qu'il tient un message d'erreur.
  if (!response.ok) {
    const error = new Error(data.message || "Une erreur est survenue");
    error.status = response.status;
    throw error;
  }

  return data;
}

// URLSearchParams se charge de l'encodage: un terme contenant un espace ou un accent passera
// correctement dans l'URL, ce qu'une concatenation a la main aurait vite fait de casser.
export function getNotes({ page = 1, limit = 10, q = "" } = {}) {
  const params = new URLSearchParams({ page, limit });

  if (q !== "") {
    params.set("q", q);
  }

  return request(`/notes?${params.toString()}`);
}

export function getNote(id) {
  return request(`/notes/${id}`);
}

// On renvoie la promesse sans l'attendre: c'est l'appelant, qui connait son contexte React,
// qui decidera quoi faire du resultat et de l'eventuelle erreur.
export function createNote(data) {
  return request("/notes", { method: "POST", body: data });
}

// PUT remplace les champs envoyes. On transmet donc toujours title et content ensemble,
// meme si un seul des deux a change dans le formulaire d'edition.
export function updateNote(id, data) {
  return request(`/notes/${id}`, { method: "PUT", body: data });
}

// Le serveur repond 204 sans corps: request renverra null, il n'y a rien a exploiter en retour.
export function deleteNote(id) {
  return request(`/notes/${id}`, { method: "DELETE" });
}

export function login(credentials) {
  return request("/auth/login", { method: "POST", body: credentials });
}

export function register(credentials) {
  return request("/auth/register", { method: "POST", body: credentials });
}

// Appelee au demarrage avec le jeton retrouve dans le navigateur: si elle repond, la session
// est encore valable et on recupere au passage l'email a afficher.
export function getMe() {
  return request("/auth/me");
}

// FormData imite l'envoi d'un formulaire HTML classique: le nom du champ, ici "file", doit
// correspondre a celui attendu par upload.single cote serveur, sinon multer ignore le fichier.
export function uploadAttachment(id, file) {
  const formData = new FormData();
  formData.append("file", file);
  return request(`/notes/${id}/attachment`, { method: "POST", body: formData });
}
