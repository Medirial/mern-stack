// Toutes les requetes du client passent par ce module. Le jour ou l'API change d'adresse,
// ou bien ou il faudra ajouter un entete d'authentification, un seul fichier sera a modifier.
const BASE_URL = import.meta.env.VITE_API_URL;

async function request(path, options = {}) {
  const config = {
    method: options.method || "GET",
    headers: { "Content-Type": "application/json" }
  };

  // On serialise ici plutot que dans chaque appelant: les fonctions publiques manipulent
  // des objets JavaScript ordinaires et n'ont pas a savoir que le transport se fait en JSON.
  if (options.body !== undefined) {
    config.body = JSON.stringify(options.body);
  }

  const response = await fetch(`${BASE_URL}${path}`, config);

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

export function getNotes() {
  return request("/notes");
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
