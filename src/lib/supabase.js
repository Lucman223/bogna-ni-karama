/* ============================================================
   BOGNA NI KARAMA · Conexión a Supabase
   ------------------------------------------------------------
   Cuando tengas tu proyecto en supabase.com, crea un archivo
   .env en la raíz del proyecto con:
   
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-clave-publica
   
   Mientras tanto, la app usa datos locales de prueba.
   ============================================================ */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || ''
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

export const supabase = (supabaseUrl && supabaseKey)
  ? createClient(supabaseUrl, supabaseKey)
  : null

export const isSupabaseConnected = () => supabase !== null
