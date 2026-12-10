/* ============================================================
   BOGNA NI KARAMA · Configuration centrale & données
   ------------------------------------------------------------
   ⚠️ NOTA: Los teléfonos de la empresa se configuran AQUÍ.
   Cualquier cambio en este archivo se refleja en toda la app.
   ============================================================ */

export const ENTREPRISE = {
  nom: 'Bogna Ni Karama',
  devise: 'Dignité & Respect',
  description: 'Moto Taxi à Bamako avec dossier de séparation : voyagez sans contact physique avec le conducteur.',
  activite: 'Moto Taxi avec Dossier',
  ville: 'Bamako, Mali',
  lancement: '2026-08-08',
  partenaire: 'Sunna TV Savana',

  /* 📞 Teléfonos oficiales (actualízalos aquí cuando cambien) */
  telephones: [
    { label: 'Ligne Officielle (Appel & WhatsApp)', numero: '+223 12 34 56 78', whatsapp: true },
  ],
  whatsappPrincipal: '22312345678',
}

/* 📍 12 Barrios principales de Bamako */
export const ZONES = [
  'Badalabougou',
  'Hamdallaye',
  'Lafiabougou',
  'Magnambougou',
  'Kalaban Coura',
  'Sabalibougou',
  'Djélibougou',
  'Faladié',
  'Sogoniko',
  'Missira',
  'Banconi',
  'Niamakoro',
]

/* 🕌 Puntos de referencia comunes en Bamako para orientar sin mapa */
export const REPERES = [
  'Près d\'une Mosquée',
  'Près d\'une Pharmacie',
  'Au Carrefour / Rond-point',
  'Station d\'essence',
  'Grand Marché',
  'Près d\'une École',
  'Hôpital / Clinique',
  'Autre repère',
]

/* 💰 Tarifas orientativas de mototaxi en Bamako */
export const TARIFS = [
  { trajet: 'Même quartier', prix: '500 – 750 FCFA', detail: 'Courte distance sans traversée' },
  { trajet: 'Quartier voisin', prix: '1 000 – 1 500 FCFA', detail: 'Distance moyenne rive droite/gauche' },
  { trajet: 'Traversée du pont / Long trajet', prix: '2 000 – 2 500 FCFA', detail: 'Traversée du fleuve Niger' },
]

export const STATUTS = {
  en_attente:  { libelle: 'En attente',     couleur: '#f59e0b' },
  equipement:  { libelle: 'En équipement',  couleur: '#3b82f6' },
  valide:      { libelle: 'Validé & Équipé', couleur: '#10b981' },
  refuse:      { libelle: 'Refusé',         couleur: '#ef4444' },
  suspendu:    { libelle: 'Suspendu',       couleur: '#6b7280' },
}

/* 🛵 Flota de demostración verificada con dossier (contactos redirigidos a la central de prueba) */
export const DEMO_CHAUFFEURS = [
  { id: '1',  nom: 'Moussa Traoré',    tel: '+223 12 34 56 78', zone: 'Badalabougou',  moto: 'Djakarta 125', immat: 'BKO 4521 MC', experience: 6, dossier: true, statut: 'valide', note: 4.8, courses: 1240, isDemo: true },
  { id: '2',  nom: 'Aliou Coulibaly',  tel: '+223 12 34 56 78', zone: 'Hamdallaye',    moto: 'Sanili 110',   immat: 'BKO 1183 MC', experience: 3, dossier: true, statut: 'valide', note: 4.6, courses: 610,  isDemo: true },
  { id: '3',  nom: 'Ibrahim Keïta',    tel: '+223 12 34 56 78', zone: 'Lafiabougou',   moto: 'Apsonic 125',  immat: 'BKO 9027 MC', experience: 9, dossier: true, statut: 'valide', note: 4.9, courses: 2130, isDemo: true },
  { id: '4',  nom: 'Sekou Diarra',     tel: '+223 12 34 56 78', zone: 'Magnambougou',  moto: 'Djakarta 110', immat: 'BKO 3345 MC', experience: 2, dossier: true, statut: 'valide', note: 4.4, courses: 305,  isDemo: true },
  { id: '5',  nom: 'Bakary Sangaré',   tel: '+223 12 34 56 78', zone: 'Kalaban Coura', moto: 'Sanili 125',   immat: 'BKO 7712 MC', experience: 5, dossier: true, statut: 'valide', note: 4.7, courses: 980,  isDemo: true },
  { id: '6',  nom: 'Oumar Cissé',      tel: '+223 12 34 56 78', zone: 'Sabalibougou',  moto: 'Apsonic 110',  immat: 'BKO 5504 MC', experience: 4, dossier: true, statut: 'valide', note: 4.5, courses: 720,  isDemo: true },
  { id: '7',  nom: 'Adama Sidibé',     tel: '+223 12 34 56 78', zone: 'Djélibougou',   moto: 'Djakarta 125', immat: 'BKO 6690 MC', experience: 7, dossier: true, statut: 'valide', note: 4.8, courses: 1580, isDemo: true },
]

/* ============================================================
   UTILIDADES PARA LLAMADAS Y WHATSAPP (Centralizadas)
   ============================================================ */

/**
 * Limpia cualquier formato de teléfono a solo dígitos.
 */
export function digitsOnly(tel) {
  return String(tel).replace(/\D/g, '')
}

/**
 * Normaliza un número a formato internacional sin '+'.
 * Respeta prefijos internacionales existentes (+34, +223, etc.)
 * y añade 223 únicamente a números locales de 8 dígitos de Malí.
 */
export function normalizeIntlDigits(tel) {
  const raw = String(tel || '').trim()
  const digits = digitsOnly(raw)
  if (!digits) return ENTREPRISE.whatsappPrincipal
  if (raw.startsWith('+')) return digits
  if (raw.startsWith('00')) return digits.slice(2)
  if (digits.length === 8) return `223${digits}`
  return digits
}

/**
 * Genera el enlace nativo para llamada telefónica directa.
 */
export function lienAppel(tel) {
  return `tel:+${normalizeIntlDigits(tel)}`
}

/**
 * Genera el enlace directo de WhatsApp con un texto personalizado.
 */
export function lienWhatsAppDirect(tel, texte) {
  const cleanTarget = normalizeIntlDigits(tel || ENTREPRISE.whatsappPrincipal)
  return `https://wa.me/${cleanTarget}?text=${encodeURIComponent(texte)}`
}

/**
 * Genera el enlace de WhatsApp con mensaje estructurado para pedir moto
 * e incitar al envío de nota de voz con ubicación.
 */
export function lienWhatsApp({ tel, quartier, repere, coords, precision, vocalPrompt = true }) {
  const cleanTarget = normalizeIntlDigits(tel || ENTREPRISE.whatsappPrincipal)

  let msg = `Bonjour Bogna Ni Karama,\n\nJe souhaite commander une moto taxi avec dossier de séparation.\n`

  if (quartier) {
    msg += `📍 Quartier : ${quartier}\n`
  }
  if (repere) {
    msg += `📌 Repère : ${repere}\n`
  }
  if (precision) {
    msg += `📝 Précision : ${precision}\n`
  }
  if (coords && coords.latitude && coords.longitude) {
    msg += `🗺️ Position GPS : https://maps.google.com/?q=${coords.latitude},${coords.longitude}\n`
  }

  if (vocalPrompt) {
    msg += `\n🎙️ Je vous envoie ci-dessous une note vocale pour préciser mon emplacement exact.`
  }

  return `https://wa.me/${cleanTarget}?text=${encodeURIComponent(msg)}`
}

/**
 * Obtiene las iniciales de un nombre (ej. Moussa Traoré -> MT)
 */
export function initiales(nom) {
  return nom ? nom.trim().split(/\s+/).slice(0, 2).map(m => m[0]).join('').toUpperCase() : 'BK'
}
