/* ============================================================
   BOGNA NI KARAMA · Servicio de datos y conductores
   ------------------------------------------------------------
   Abstrae el acceso: usa Supabase si está conectado,
   o almacenamiento local seguro de demostración.
   ============================================================ */

import { supabase, isSupabaseConnected } from './supabase.js'
import { DEMO_CHAUFFEURS } from './data.js'

const LOCAL_STORAGE_KEY = 'bogna_chauffeurs_v2'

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
      await supabase
        .from('chauffeurs')
        .delete()
        .or(`id.eq.${telOuId},tel.ilike.%${telOuId}%`)
    } catch (err) {
      console.warn('Error en borrado Supabase:', err)
    }
  }

  const actuales = getLocalChauffeurs()
  const filtrados = actuales.filter(c => c.id !== telOuId && !c.tel.includes(telOuId))
  saveLocalChauffeurs(filtrados)

  return { success: true }
}
