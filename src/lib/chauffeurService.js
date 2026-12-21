/* ============================================================
   BOGNA NI KARAMA · Servicio de datos y conductores
   ------------------------------------------------------------
   Abstrae el acceso: usa Supabase si está conectado,
   o almacenamiento local seguro de demostración.
   ============================================================ */

import { supabase, isSupabaseConnected } from './supabase.js'
import { DEMO_CHAUFFEURS } from './data.js'
import { sauverPhotos, effacerPhotos, dataUrlVersBlob } from './photos.js'

const LOCAL_STORAGE_KEY = 'bogna_chauffeurs_v2'
const BUCKET_DOSSIERS = 'dossiers-chauffeurs'

function getLocalChauffeurs() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY)
    if (!raw) return DEMO_CHAUFFEURS
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEMO_CHAUFFEURS
  } catch {
    return DEMO_CHAUFFEURS
  }
}

function saveLocalChauffeurs(liste) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(liste))
  } catch (err) {
    console.error('Error guardando en localStorage:', err)
  }
}

/**
 * Lista los conductores validados.
 * Opcionalmente filtra por zona o búsqueda.
 */
export async function listerChauffeurs({ zone, recherche } = {}) {
  if (isSupabaseConnected()) {
    try {
      let query = supabase
        .from('chauffeurs')
        .select('*')
        .eq('statut', 'valide')
        .order('note', { ascending: false })

      if (zone) query = query.eq('zone', zone)
      if (recherche) {
        query = query.or(
          `nom.ilike.%${recherche}%,zone.ilike.%${recherche}%,moto.ilike.%${recherche}%`
        )
      }

      const { data, error } = await query
      if (!error && data) return data
    } catch (err) {
      console.warn('Supabase no disponible, usando datos locales:', err)
    }
  }

  /* Modo local */
  const todos = getLocalChauffeurs()
  let liste = todos.filter(c => c.statut === 'valide')

  if (zone && zone !== 'Tous') {
    liste = liste.filter(c => c.zone.toLowerCase() === zone.toLowerCase())
  }

  if (recherche) {
    const q = recherche.toLowerCase().trim()
    liste = liste.filter(c =>
      c.nom.toLowerCase().includes(q) ||
      c.zone.toLowerCase().includes(q) ||
      (c.moto && c.moto.toLowerCase().includes(q)) ||
      (c.immat && c.immat.toLowerCase().includes(q))
    )
  }

  return liste.sort((a, b) => (b.note || 0) - (a.note || 0))
}

/**
 * Registra una nueva solicitud de conductor para equipar su moto con el soporte.
 */
export async function inscrireChauffeur(datos) {
  const nuevoChauffeur = {
    id: 'ch_' + Date.now(),
    nom: datos.nom.trim(),
    tel: datos.tel.trim(),
    zone: datos.zone,
    moto: datos.moto || 'Djakarta',
    immat: datos.immat || 'En cours',
    experience: Number(datos.experience) || 1,
    statut: 'en_attente', // Requiere validación y colocación de soporte
    dossier: false,
    note: 5.0,
    courses: 0,
    created_at: new Date().toISOString(),
  }

  if (isSupabaseConnected()) {
    try {
      const { data, error } = await supabase
        .from('chauffeurs')
        .insert([nuevoChauffeur])
        .select()
        .single()
      if (!error && data) return { success: true, chauffeur: data }
    } catch (err) {
      console.warn('Fallo guardando en Supabase, guardando local:', err)
    }
  }

  const actuales = getLocalChauffeurs()
  const actualizados = [nuevoChauffeur, ...actuales]
  saveLocalChauffeurs(actualizados)

  return { success: true, chauffeur: nuevoChauffeur }
}

/**
 * Eliminación de datos de usuario/conductor (Exigencia estricta de Google Play)
 */
export async function supprimerDonneesUtilisateur(telOuId) {
  if (isSupabaseConnected()) {
    try {
      const { data: lignes } = await supabase
        .from('chauffeurs')
        .select('numero_dossier, photos')
        .or(`id.eq.${telOuId},tel.ilike.%${telOuId}%`)
      const chemins = (lignes || []).flatMap((l) => Object.values(l.photos || {}))
      if (chemins.length) await supabase.storage.from(BUCKET_DOSSIERS).remove(chemins)
      await supabase
        .from('chauffeurs')
        .delete()
        .or(`id.eq.${telOuId},tel.ilike.%${telOuId}%`)
    } catch (err) {
      console.warn('Error en borrado Supabase:', err)
    }
  }

  const actuales = getLocalChauffeurs()
  const aSupprimer = actuales.filter(c => c.id === telOuId || c.tel.includes(telOuId))
  for (const c of aSupprimer) {
    if (c.numero_dossier) await effacerPhotos(`dossier:${c.numero_dossier}`)
  }
  const filtrados = actuales.filter(c => c.id !== telOuId && !c.tel.includes(telOuId))
  saveLocalChauffeurs(filtrados)

  return { success: true }
}

/* ============================================================
   Dossier d'inscription complet (formulaire par étapes)
   ============================================================ */



/** Génère un numéro de dossier lisible : BNK-251221-4821 */
export function nouveauNumeroDossier() {
  const d = new Date()
  const date = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const alea = Math.floor(1000 + Math.random() * 9000)
  return `BNK-${date}-${alea}`
}

/**
 * Dépose un dossier chauffeur : données + photos.
 * Avec Supabase : photos dans le bucket privé « dossiers-chauffeurs »,
 * ligne dans la table « chauffeurs ». Sans Supabase : tout reste sur le téléphone.
 */
export async function deposerDossier(dossier, photos) {
  const numero = nouveauNumeroDossier()
  const ligne = {
    id: 'ch_' + Date.now(),
    numero_dossier: numero,
    nom: `${dossier.prenoms.trim()} ${dossier.nom.trim()}`.trim(),
    prenoms: dossier.prenoms.trim(),
    nom_famille: dossier.nom.trim(),
    tel: dossier.tel.trim(),
    nina: dossier.nina.trim() || null,
    zone: dossier.zone,
    experience: Number(dossier.experience) || 0,
    moto: dossier.motoLibelle,
    moto_id: dossier.motoId,
    annee_moto: dossier.annee || null,
    immat: dossier.immat.trim() || 'En cours',
    dossier: dossier.dejaEquipe === 'oui',
    pose_zone: dossier.dejaEquipe === 'oui' ? null : dossier.poseZone,
    pose_creneau: dossier.dejaEquipe === 'oui' ? null : dossier.poseCreneau,
    statut: 'en_attente',
    note: 5.0,
    courses: 0,
    photos: {},
    created_at: new Date().toISOString(),
  }

  if (isSupabaseConnected()) {
    try {
      for (const [cle, dataUrl] of Object.entries(photos)) {
        if (!dataUrl) continue
        const chemin = `${numero}/${cle}.jpg`
        const { error } = await supabase.storage
          .from(BUCKET_DOSSIERS)
          .upload(chemin, dataUrlVersBlob(dataUrl), { contentType: 'image/jpeg', upsert: true })
        if (error) throw error
        ligne.photos[cle] = chemin
      }
      const { data, error } = await supabase.from('chauffeurs').insert([ligne]).select().single()
      if (error) throw error
      return { success: true, numero, chauffeur: data }
    } catch (err) {
      console.warn('Envoi Supabase impossible, dossier gardé sur le téléphone :', err)
    }
  }

  /* Mode local : photos dans IndexedDB, fiche dans localStorage */
  await sauverPhotos(`dossier:${numero}`, photos)
  ligne.photos = Object.fromEntries(Object.keys(photos).filter((k) => photos[k]).map((k) => [k, `local:${numero}/${k}`]))
  ligne.photoChauffeurLocale = photos.chauffeur || null
  saveLocalChauffeurs([ligne, ...getLocalChauffeurs()])
  return { success: true, numero, chauffeur: ligne }
}

/** Retrouve l'état d'un dossier par son numéro (et le téléphone pour plus de sécurité). */
export async function suivreDossier(numero, tel) {
  const num = (numero || '').trim().toUpperCase()
  const chiffres = (tel || '').replace(/\D/g, '')
  if (!num) return null

  if (isSupabaseConnected()) {
    try {
      const { data, error } = await supabase.rpc('suivre_dossier', { p_numero: num, p_tel: chiffres })
      if (!error && data && data.length) return data[0]
      if (!error) return null
    } catch (err) {
      console.warn('Suivi Supabase impossible :', err)
    }
  }

  const trouve = getLocalChauffeurs().find((c) => (c.numero_dossier || '').toUpperCase() === num)
  if (!trouve) return null
  if (chiffres && !trouve.tel.replace(/\D/g, '').endsWith(chiffres.slice(-8))) return null
  return trouve
}
