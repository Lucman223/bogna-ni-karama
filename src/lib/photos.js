/* ============================================================
   BOGNA NI KARAMA · Photos du dossier chauffeur
   ------------------------------------------------------------
   - Compression sur le téléphone avant tout envoi (données mobiles
     chères à Bamako) : 1280 px max, JPEG qualité 0,72.
   - Brouillon : les photos sont gardées dans IndexedDB pour ne rien
     perdre si l'app se ferme ou si la connexion coupe.
   ============================================================ */

const MAX_COTE = 1280
const QUALITE = 0.72

function chargerImage(fichier) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(fichier)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image illisible')) }
    img.src = url
  })
}

/** Réduit et compresse une photo. Renvoie un data URL JPEG. */
export async function compresserPhoto(fichier, rotation = 0) {
  const img = await chargerImage(fichier)
  const ratio = Math.min(1, MAX_COTE / Math.max(img.width, img.height))
  const w = Math.round(img.width * ratio)
  const h = Math.round(img.height * ratio)
  const tourne = rotation % 180 !== 0
  const canvas = document.createElement('canvas')
  canvas.width = tourne ? h : w
  canvas.height = tourne ? w : h
  const ctx = canvas.getContext('2d')
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((rotation * Math.PI) / 180)
  ctx.drawImage(img, -w / 2, -h / 2, w, h)
  return canvas.toDataURL('image/jpeg', QUALITE)
}

/** Fait tourner de 90° une photo déjà compressée (data URL). */
export async function tournerPhoto(dataUrl) {
  const blob = await (await fetch(dataUrl)).blob()
  return compresserPhoto(blob, 90)
}

export function dataUrlVersBlob(dataUrl) {
  const [entete, base64] = dataUrl.split(',')
  const mime = entete.match(/:(.*?);/)[1]
  const binaire = atob(base64)
  const octets = new Uint8Array(binaire.length)
  for (let i = 0; i < binaire.length; i++) octets[i] = binaire.charCodeAt(i)
  return new Blob([octets], { type: mime })
}

/* ---------- Stockage local (IndexedDB) ---------- */

const DB_NOM = 'bogna-ni-karama'
const STORE = 'photos'

function ouvrirDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB indisponible')); return }
    const req = indexedDB.open(DB_NOM, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function operation(mode, fn) {
  const db = await ouvrirDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = fn(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(req ? req.result : undefined)
    tx.onerror = () => reject(tx.error)
  })
}

export async function sauverPhotos(cle, photos) {
  try { await operation('readwrite', (s) => s.put(photos, cle)) } catch (err) { console.warn('Photos non sauvegardées :', err) }
}

export async function lirePhotos(cle) {
  try { return (await operation('readonly', (s) => s.get(cle))) || {} } catch { return {} }
}

export async function effacerPhotos(cle) {
  try { await operation('readwrite', (s) => s.delete(cle)) } catch { /* rien */ }
}
