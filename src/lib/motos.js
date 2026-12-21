/* ============================================================
   BOGNA NI KARAMA · Catalogue des motos courantes à Bamako
   ------------------------------------------------------------
   Chaque modèle cherche sa photo dans public/motos/<id>.jpg.
   Si la photo n'existe pas encore, l'app affiche une illustration.
   Pour ajouter un modèle : ajoutez une ligne ici et sa photo
   dans public/motos/ avec le même identifiant.
   ============================================================ */

export const MOTOS = [
  { id: 'djakarta-125', marque: 'Djakarta', modele: 'Djakarta 125', cc: 125 },
  { id: 'djakarta-110', marque: 'Djakarta', modele: 'Djakarta 110', cc: 110 },
  { id: 'sanili-125', marque: 'Sanili', modele: 'Sanili 125', cc: 125 },
  { id: 'sanili-110', marque: 'Sanili', modele: 'Sanili 110', cc: 110 },
  { id: 'apsonic-125', marque: 'Apsonic', modele: 'Apsonic 125', cc: 125 },
  { id: 'apsonic-110', marque: 'Apsonic', modele: 'Apsonic 110', cc: 110 },
  { id: 'haojue-hj125', marque: 'Haojue', modele: 'Haojue HJ125', cc: 125 },
  { id: 'bajaj-boxer', marque: 'Bajaj', modele: 'Bajaj Boxer', cc: 125 },
  { id: 'honda-cg125', marque: 'Honda', modele: 'Honda CG125', cc: 125 },
  { id: 'ktm-power-k', marque: 'KTM', modele: 'KTM Power K', cc: 110 },
  { id: 'kaiser-125', marque: 'Kaiser', modele: 'Kaiser 125', cc: 125 },
]

export const AUTRE_MOTO_ID = 'autre'

export function imageMoto(id) {
  return `${import.meta.env.BASE_URL}motos/${id}.jpg`
}

export function chercherMotos(texte) {
  const q = (texte || '').toLowerCase().trim()
  if (!q) return MOTOS
  return MOTOS.filter((m) => `${m.marque} ${m.modele} ${m.cc}`.toLowerCase().includes(q))
}

export function trouverMoto(id) {
  return MOTOS.find((m) => m.id === id) || null
}

/* Couleur de repli par marque (illustration sans photo) */
const COULEURS = {
  Djakarta: '#b91c1c',
  Sanili: '#1d4ed8',
  Apsonic: '#047857',
  Haojue: '#7c3aed',
  Bajaj: '#0f172a',
  Honda: '#dc2626',
  KTM: '#ea580c',
  Kaiser: '#0e7490',
}

export function couleurMarque(marque) {
  return COULEURS[marque] || '#475569'
}

/* Crédits des photos du catalogue (obligatoire pour les licences CC BY-SA) */
export const CREDITS_PHOTOS = [
  { modele: 'Honda CG125', auteur: 'Cg125', licence: 'Domaine public', url: 'https://commons.wikimedia.org/wiki/File:CG125_1.jpg' },
  { modele: 'Bajaj Boxer', auteur: 'Cherubino', licence: 'CC BY-SA 3.0', url: 'https://commons.wikimedia.org/wiki/File:Bajaj_Boxer_S.JPG' },
  { modele: 'Haojue HJ125', auteur: 'Horason', licence: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Moto_pour_transport_personnel.jpg' },
  { modele: 'Apsonic 125', auteur: 'Anno16', licence: 'CC0', url: 'https://commons.wikimedia.org/wiki/File:Apsonic_AP125-A.jpg' },
]
