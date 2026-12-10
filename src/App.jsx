import { useState, useEffect, useRef } from 'react'
import {
  ENTREPRISE,
  ZONES,
  REPERES,
  TARIFS,
  lienAppel,
  lienWhatsApp,
  lienWhatsAppDirect,
  initiales,
} from './lib/data.js'
import {
  listerChauffeurs,
  inscrireChauffeur,
  supprimerDonneesUtilisateur,
} from './lib/chauffeurService.js'

export default function App() {
  const [onglet, setOnglet] = useState('commander') // commander | chauffeurs | rejoindre | securite
  const [modalAppel, setModalAppel] = useState(false)

  /* Estado del pedido (Commander) */
  const [quartier, setQuartier] = useState(ZONES[0])
  const [repere, setRepere] = useState(REPERES[0])
  const [precision, setPrecision] = useState('')
  const [gpsCoords, setGpsCoords] = useState(null)
  const [gpsLoading, setGpsLoading] = useState(false)
  const [gpsError, setGpsError] = useState('')

  /* Grabador de voz local */
  const [recording, setRecording] = useState(false)
  const [audioUrl, setAudioUrl] = useState(null)
  const [audioBlob, setAudioBlob] = useState(null)
  const [audioError, setAudioError] = useState('')
  const [recordSeconds, setRecordSeconds] = useState(0)
  const mediaRecorderRef = useRef(null)
  const audioChunksRef = useRef([])
  const timerRef = useRef(null)

  /* Estado del directorio de conductores */
  const [chauffeurs, setChauffeurs] = useState([])
  const [filtreZone, setFiltreZone] = useState('Tous')
  const [recherche, setRecherche] = useState('')
  const [loadingChauffeurs, setLoadingChauffeurs] = useState(false)

  /* Estado del formulario de inscripción */
  const [formNom, setFormNom] = useState('')
  const [formTel, setFormTel] = useState('')
  const [formZone, setFormZone] = useState(ZONES[0])
  const [formMoto, setFormMoto] = useState('Djakarta 125')
  const [formImmat, setFormImmat] = useState('')
  const [formInscritMsg, setFormInscritMsg] = useState('')
  const [formErrorMsg, setFormErrorMsg] = useState('')

  /* Estado de eliminación de cuenta (Google Play) */
  const [deleteTel, setDeleteTel] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteMsg, setDeleteMsg] = useState('')

  /* Cargar conductores al cambiar a la pestaña */
  useEffect(() => {
    if (onglet !== 'chauffeurs') return
    let cancelled = false
    async function charger() {
      setLoadingChauffeurs(true)
      try {
        const data = await listerChauffeurs({
          zone: filtreZone === 'Tous' ? '' : filtreZone,
          recherche,
        })
        if (!cancelled) setChauffeurs(data)
      } catch (err) {
        console.error(err)
      } finally {
        if (!cancelled) setLoadingChauffeurs(false)
      }
    }
    charger()
    return () => { cancelled = true }
  }, [onglet, filtreZone, recherche])

  /* Limpiar temporizador de audio al desmontar */
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (audioUrl) URL.revokeObjectURL(audioUrl)
    }
  }, [audioUrl])

  /* Obtener geolocalización GPS */
  function capturerGps() {
    if (!navigator.geolocation) {
      setGpsError('La géolocalisation n\'est pas supportée sur cet appareil.')
      return
    }
    setGpsLoading(true)
    setGpsError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({
          latitude: pos.coords.latitude.toFixed(5),
          longitude: pos.coords.longitude.toFixed(5),
        })
        setGpsLoading(false)
      },
      (err) => {
        console.warn(err)
        setGpsError('Impossible de récupérer la position GPS. Vous pouvez préciser votre repère.')
        setGpsLoading(false)
      },
      { timeout: 10000, enableHighAccuracy: true }
    )
  }

  /* Grabación de Audio / Nota de voz compatible Android WebView */
  async function toggleRecordAudio() {
    setAudioError('')
    if (recording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop()
      }
      clearInterval(timerRef.current)
      setRecording(false)
    } else {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setAudioError('L\'enregistrement vocal nécessite l\'app Android installée ou une connexion sécurisée (HTTPS).')
        return
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        const supportedTypes = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg']
        const mimeType = typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported
          ? supportedTypes.find((t) => MediaRecorder.isTypeSupported(t)) || ''
          : ''

        const mediaRecorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream)

        mediaRecorderRef.current = mediaRecorder
        audioChunksRef.current = []

        mediaRecorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data)
          }
        }

        mediaRecorder.onstop = () => {
          const finalType = mediaRecorder.mimeType || mimeType || 'audio/webm'
          const blob = new Blob(audioChunksRef.current, { type: finalType })
          if (audioUrl) URL.revokeObjectURL(audioUrl)
          const url = URL.createObjectURL(blob)
          setAudioBlob(blob)
          setAudioUrl(url)
          stream.getTracks().forEach((track) => track.stop())
        }

        mediaRecorder.start()
        setRecording(true)
        setRecordSeconds(0)
        timerRef.current = setInterval(() => {
          setRecordSeconds((s) => s + 1)
        }, 1000)
      } catch (err) {
        setAudioError('Veuillez autoriser l\'accès au micro pour enregistrer votre note vocale.')
        console.error(err)
      }
    }
  }

  /* Compartir nota de voz si el móvil lo soporta */
  async function partagerNoteVocale() {
    if (!audioBlob || !navigator.share) return
    const ext = audioBlob.type.includes('mp4') ? 'm4a' : 'webm'
    const file = new File([audioBlob], `position-bogna.${ext}`, { type: audioBlob.type || 'audio/webm' })
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          title: 'Ma position vocale — Bogna Ni Karama',
          text: `Quartier : ${quartier} (${repere})`,
          files: [file],
        })
      } catch (err) {
        if (err.name !== 'AbortError') {
          setAudioError('Partage direct indisponible sur cet appareil. Utilisez le bouton WhatsApp ci-dessous.')
        }
      }
    } else {
      setAudioError('Partage direct indisponible. Ouvrez WhatsApp ci-dessous et maintenez le bouton micro 🎙️.')
    }
  }

  /* Manejo de inscripción de conductor */
  async function handleInscription(e) {
    e.preventDefault()
    setFormErrorMsg('')
    setFormInscritMsg('')
    if (!formNom.trim() || !formTel.trim()) {
      setFormErrorMsg('Veuillez remplir votre nom et votre numéro de téléphone.')
      return
    }
    await inscrireChauffeur({
      nom: formNom,
      tel: formTel,
      zone: formZone,
      moto: formMoto,
      immat: formImmat,
    })
    setFormInscritMsg('✅ Votre demande a été enregistrée ! Notre équipe vous contactera pour la pose du dossier de séparation.')
    setFormNom('')
    setFormTel('')
    setFormImmat('')
  }

  /* Manejo de eliminación de datos (Google Play Compliance) */
  function handleDeleteRequest(e) {
    e.preventDefault()
    if (!deleteTel.trim()) return
    setDeleteMsg('')
    setConfirmDelete(true)
  }

  async function confirmerSuppression() {
    await supprimerDonneesUtilisateur(deleteTel)
    setDeleteMsg('Vos données associées à ce numéro ont été supprimées avec succès.')
    setDeleteTel('')
    setConfirmDelete(false)
  }

  const whatsappUrl = lienWhatsApp({
    quartier,
    repere,
    precision,
    coords: gpsCoords,
    vocalPrompt: true,
  })

  return (
    <>
      {/* Encabezado Principal */}
      <header className="app-header">
        <div className="header-top">
          <div className="brand-badge">
            <div className="brand-icon-logo">
              <img src="./app-icon.svg" alt="Bogna Ni Karama Logo" />
            </div>
            <div>
              <div className="brand-title">{ENTREPRISE.nom}</div>
              <div className="brand-subtitle">{ENTREPRISE.partenaire} · {ENTREPRISE.ville}</div>
            </div>
          </div>
          <button
            className="header-call-btn"
            onClick={() => setModalAppel(true)}
            aria-label="Appeler la centrale"
          >
            <span>📞</span> Appeler
          </button>
        </div>
      </header>

      {/* Contenido Principal según Pestaña */}
      <main className="app-content">

        {/* PESTAÑA 1: COMMANDER */}
        {onglet === 'commander' && (
          <div>
            {/* Banner Oficial con Respaldo de Separación */}
            <div className="hero-card">
              <div className="hero-img-container">
                <img
                  src="./flyer-officiel.jpg"
                  alt="Moto taxi avec dossier de séparation"
                  className="hero-img"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                />
                <span className="hero-tag">Dossier de Séparation Homologué</span>
              </div>
              <div className="hero-body">
                <div className="hero-title">Voyagez à distance respectueuse</div>
                <div className="hero-text">
                  Nos motos disposent d'un <strong>dossier de séparation</strong> entre le conducteur et le passager.
                  Zéro contact physique, confort et tranquillité garantis pour les femmes et familles à Bamako.
                </div>
              </div>
            </div>

            {/* Módulo de Selección de Ubicación */}
            <div className="order-section">
              <div className="section-label">
                <span>📍</span> 1. Où vous trouvez-vous ?
              </div>

              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  Votre quartier à Bamako :
                </label>
                <select
                  className="select-custom"
                  value={quartier}
                  onChange={(e) => setQuartier(e.target.value)}
                >
                  {ZONES.map((z) => (
                    <option key={z} value={z}>{z}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  Point de repère le plus proche :
                </label>
                <select
                  className="select-custom"
                  value={repere}
                  onChange={(e) => setRepere(e.target.value)}
                >
                  {REPERES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <input
                  type="text"
                  className="input-custom"
                  placeholder="Ex : Pharmacie du Pont, boutique Orange..."
                  value={precision}
                  onChange={(e) => setPrecision(e.target.value)}
                />
              </div>

              {/* Botón GPS */}
              <button
                type="button"
                className={`gps-btn ${gpsCoords ? 'active' : ''}`}
                onClick={capturerGps}
                disabled={gpsLoading}
              >
                <span>{gpsCoords ? '✅' : '🧭'}</span>
                {gpsLoading
                  ? 'Recherche satellite...'
                  : gpsCoords
                  ? `Position fixée (${gpsCoords.latitude}, ${gpsCoords.longitude})`
                  : 'Ajouter ma position GPS exacte'}
              </button>
              {gpsError && (
                <div style={{ color: '#ef4444', fontSize: '11px', marginTop: '4px' }}>
                  {gpsError}
                </div>
              )}
            </div>

            {/* Módulo de Audio / Nota de voz */}
            <div className="order-section">
              <div className="section-label">
                <span>🎙️</span> 2. Note vocale pour vous guider
              </div>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '10px' }}>
                Précisez votre emplacement par la voix en <strong>Bambara</strong> ou en <strong>Français</strong> :
              </p>

              <div className="voice-recorder-box">
                <div className="voice-recorder-header">
                  <span>Enregistrer une note vocale</span>
                  {recording && (
                    <span style={{ color: '#dc2626' }}>● Enregistrement : {recordSeconds}s</span>
                  )}
                </div>

                <button
                  type="button"
                  className={`voice-btn ${recording ? 'recording' : ''}`}
                  onClick={toggleRecordAudio}
                >
                  <span>{recording ? '⏹️ Arrêter' : '🎙️ Appuyer pour parler'}</span>
                </button>

                {audioError && (
                  <div style={{ color: '#b91c1c', background: '#fee2e2', padding: '8px 10px', borderRadius: '8px', fontSize: '12px', fontWeight: 600 }}>
                    {audioError}
                  </div>
                )}

                {audioUrl && !recording && (
                  <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <audio src={audioUrl} controls style={{ width: '100%', height: '38px' }} />
                    {typeof navigator !== 'undefined' && navigator.share && (
                      <button
                        type="button"
                        onClick={partagerNoteVocale}
                        style={{
                          background: '#0F766E',
                          color: 'white',
                          border: 'none',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        📤 Envoyer cet audio vers WhatsApp
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Botones de Acción de Pedido */}
            <div style={{ marginBottom: '20px' }}>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="cta-whatsapp-btn"
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '24px' }}>💬</span>
                  <span>COMMANDER SUR WHATSAPP</span>
                </div>
                <div className="cta-whatsapp-sub">
                  Envoi du quartier, GPS et note vocale directe
                </div>
              </a>

              <button
                type="button"
                className="cta-call-btn"
                onClick={() => setModalAppel(true)}
              >
                <span>📞</span> Ou appeler directement ({ENTREPRISE.telephones[0].numero})
              </button>
            </div>

            {/* Tarifas y Métodos de Pago */}
            <div className="tarifs-card">
              <div className="section-label" style={{ marginBottom: '6px' }}>
                <span>💰</span> Tarifs indicatifs & Paiement
              </div>
              {TARIFS.map((t, idx) => (
                <div key={idx} className="tarif-row">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-main)' }}>{t.trajet}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{t.detail}</div>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '14px', color: 'var(--primary)' }}>
                    {t.prix}
                  </div>
                </div>
              ))}

              <div className="payment-badges">
                <span className="pay-badge">💵 Espèces</span>
                <span className="pay-badge">🟠 Orange Money</span>
                <span className="pay-badge">🟣 Moov Money</span>
                <span className="pay-badge">🌊 Wave</span>
              </div>
            </div>
          </div>
        )}

        {/* PESTAÑA: CHAUFFEURS */}
        {onglet === 'chauffeurs' && (
          <div>
            <div style={{ marginBottom: '12px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-main)' }}>
                Nos Chauffeurs Équipés
              </h2>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                Chauffeurs identifiés avec dossier de séparation à Bamako.
              </p>
              <div style={{ marginTop: '8px', background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: '11px', fontWeight: 600, padding: '8px 10px', borderRadius: '10px' }}>
                ℹ️ Profils de démonstration : les appels et messages passent par la centrale officielle ({ENTREPRISE.telephones[0].numero}) afin de ne contacter aucun numéro tiers.
              </div>
            </div>

            {/* Filtros */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
              <select
                className="select-custom"
                style={{ flex: 1, padding: '10px' }}
                value={filtreZone}
                onChange={(e) => setFiltreZone(e.target.value)}
              >
                <option value="Tous">Tous les quartiers</option>
                {ZONES.map((z) => (
                  <option key={z} value={z}>{z}</option>
                ))}
              </select>

              <input
                type="text"
                className="input-custom"
                style={{ flex: 1, padding: '10px' }}
                placeholder="Rechercher nom, moto..."
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
              />
            </div>

            {loadingChauffeurs ? (
              <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                Chargement des chauffeurs...
              </div>
            ) : chauffeurs.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                Aucun chauffeur trouvé dans cette zone.
              </div>
            ) : (
              chauffeurs.map((ch) => (
                <div key={ch.id} className="driver-card">
                  <div className="driver-info">
                    <div className="driver-avatar">{initiales(ch.nom)}</div>
                    <div>
                      <div className="driver-name">{ch.nom}</div>
                      <div className="driver-meta">
                        📍 {ch.zone} · 🛵 {ch.moto} ({ch.immat})
                      </div>
                      <div className="driver-badge">
                        <span>🛡️</span> Dossier vérifié · ⭐ {ch.note || 4.8}
                      </div>
                    </div>
                  </div>

                  <div className="driver-actions">
                    <a
                      href={lienWhatsAppDirect(
                        ch.isDemo ? ENTREPRISE.telephones[0].numero : ch.tel,
                        ch.isDemo
                          ? `Bonjour Bogna Ni Karama, je souhaite réserver avec le profil de démonstration ${ch.nom} (${ch.zone}).`
                          : `Bonjour ${ch.nom}, je vous contacte via Bogna Ni Karama pour une course.`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="action-icon-btn btn-wa-round"
                      title="WhatsApp"
                    >
                      💬
                    </a>
                    <a
                      href={lienAppel(ch.isDemo ? ENTREPRISE.telephones[0].numero : ch.tel)}
                      className="action-icon-btn btn-call-round"
                      title="Appeler"
                    >
                      📞
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* PESTAÑA: REJOINDRE */}
        {onglet === 'rejoindre' && (
          <div className="order-section">
            <h2 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-main)', marginBottom: '4px' }}>
              Devenir Chauffeur Bogna Ni Karama
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '16px' }}>
              Équipez votre moto du dossier de séparation officiel et recevez plus de courses respectueuses.
            </p>

            {formInscritMsg && (
              <div style={{ background: '#dcfce7', color: '#166534', padding: '12px', borderRadius: '8px', marginBottom: '14px', fontSize: '13px', fontWeight: 600 }}>
                {formInscritMsg}
              </div>
            )}

            {formErrorMsg && (
              <div style={{ background: '#fee2e2', color: '#b91c1c', padding: '12px', borderRadius: '8px', marginBottom: '14px', fontSize: '13px', fontWeight: 600 }}>
                {formErrorMsg}
              </div>
            )}

            <form onSubmit={handleInscription}>
              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>Nom et Prénom :</label>
                <input
                  type="text"
                  required
                  className="input-custom"
                  placeholder="Ex : Moussa Traoré"
                  value={formNom}
                  onChange={(e) => setFormNom(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>Numéro de Téléphone (Orange ou Moov) :</label>
                <input
                  type="tel"
                  required
                  className="input-custom"
                  placeholder="Ex : 76 12 34 56"
                  value={formTel}
                  onChange={(e) => setFormTel(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>Votre quartier principal :</label>
                <select
                  className="select-custom"
                  value={formZone}
                  onChange={(e) => setFormZone(e.target.value)}
                >
                  {ZONES.map((z) => (
                    <option key={z} value={z}>{z}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>Modèle de la Moto :</label>
                <input
                  type="text"
                  className="input-custom"
                  placeholder="Ex : Djakarta 125, Sanili, Apsonic..."
                  value={formMoto}
                  onChange={(e) => setFormMoto(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>Immatriculation (si disponible) :</label>
                <input
                  type="text"
                  className="input-custom"
                  placeholder="Ex : BKO 1234 MC"
                  value={formImmat}
                  onChange={(e) => setFormImmat(e.target.value)}
                />
              </div>

              <button
                type="submit"
                style={{
                  width: '100%',
                  padding: '14px',
                  background: 'var(--primary)',
                  color: 'white',
                  border: 'none',
                  borderRadius: 'var(--radius-md)',
                  fontWeight: 800,
                  fontSize: '15px',
                  cursor: 'pointer',
                  marginTop: '10px',
                }}
              >
                Valider mon inscription
              </button>
            </form>
          </div>
        )}

        {/* PESTAÑA: SÉCURITÉ & GOOGLE PLAY COMPLIANCE */}
        {onglet === 'securite' && (
          <div>
            {/* Sceau Royal Officiel */}
            <div className="order-section" style={{ textAlign: 'center' }}>
              <div style={{ maxWidth: '160px', margin: '0 auto 10px', borderRadius: '24px', overflow: 'hidden', boxShadow: '0 8px 24px rgba(6, 78, 59, 0.25)' }}>
                <img src="./app-icon.svg" alt="Sceau Royal & Confiance" style={{ width: '100%', height: 'auto', display: 'block' }} />
              </div>
              <h3 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--text-main)', marginBottom: '4px' }}>
                Sceau Royal & Confiance
              </h3>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Logo officiel et emblème d'honneur de Bogna Ni Karama · Sunna TV Savana
              </p>
            </div>

            <div className="order-section">
              <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-main)', marginBottom: '8px' }}>
                Sécurité & Charte de Respect
              </h2>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: '12px' }}>
                <strong>Bogna Ni Karama</strong> a été conçu en partenariat avec <strong>Sunna TV Savana</strong> pour répondre aux exigences de dignité et de confort des femmes et familles à Bamako :
              </p>
              <ul style={{ paddingLeft: '18px', fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                <li>Séparation matérielle permanente entre conducteur et cliente.</li>
                <li>Conducteurs vérifiés, identifiés par nom et numéro de plaque.</li>
                <li>Prix équitables et transparents sans surcoût arbitraire.</li>
                <li>Assistance joignable 7j/7 aux numéros officiels.</li>
              </ul>
            </div>

            {/* Politique de Confidentialité (Obligation Google Play) */}
            <div className="order-section">
              <h3 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text-main)', marginBottom: '8px' }}>
                🔒 Politique de Confidentialité (Google Play)
              </h3>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: '8px' }}>
                L'application respecte les normes de sécurité des données de Google Play :
              </p>
              <ul style={{ paddingLeft: '18px', fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: '10px' }}>
                <li><strong>Localisation :</strong> Utilisée uniquement avec votre consentement explicite pour aider le chauffeur à vous localiser. Aucune géolocalisation en arrière-plan.</li>
                <li><strong>Microphone :</strong> Utilisé uniquement pour l'enregistrement de vos notes vocales d'indication.</li>
                <li><strong>Téléphone :</strong> Les appels passent par l'application native de votre téléphone sans collecte de vos contacts.</li>
              </ul>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '12px' }}>
                <a href="./privacy.html" target="_blank" rel="noreferrer" style={{ color: 'var(--primary)', fontWeight: 700 }}>
                  📄 Lire la politique complète
                </a>
                <a href="./delete-account.html" target="_blank" rel="noreferrer" style={{ color: '#dc2626', fontWeight: 700 }}>
                  🗑️ Page de suppression web
                </a>
              </div>
            </div>

            {/* Suppression du compte et des données (Obligation Google Play) */}
            <div className="order-section" style={{ border: '1px solid #fecaca', background: 'rgba(239, 68, 68, 0.08)' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#dc2626', marginBottom: '6px' }}>
                ⚠️ Suppression de compte et des données
              </h3>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '10px' }}>
                Conformément aux règles de Google Play, vous pouvez à tout moment demander la suppression intégrale de vos données personnelles et de votre compte chauffeur :
              </p>

              {deleteMsg && (
                <div style={{ background: '#dcfce7', color: '#166534', padding: '10px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, marginBottom: '8px' }}>
                  {deleteMsg}
                </div>
              )}

              {!confirmDelete ? (
                <form onSubmit={handleDeleteRequest} style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="tel"
                    placeholder="Votre numéro de téléphone"
                    className="input-custom"
                    style={{ flex: 1, padding: '10px', fontSize: '13px' }}
                    value={deleteTel}
                    onChange={(e) => setDeleteTel(e.target.value)}
                    required
                  />
                  <button
                    type="submit"
                    style={{
                      background: '#dc2626',
                      color: 'white',
                      border: 'none',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Supprimer
                  </button>
                </form>
              ) : (
                <div style={{ background: 'white', border: '1px solid #fca5a5', borderRadius: '10px', padding: '12px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#991b1b', marginBottom: '8px' }}>
                    Confirmer la suppression définitive pour le numéro {deleteTel} ?
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={confirmerSuppression}
                      style={{ flex: 1, background: '#dc2626', color: 'white', border: 'none', padding: '9px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Oui, supprimer définitivement
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      style={{ background: '#e2e8f0', color: '#334155', border: 'none', padding: '9px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Modal de Llamada Rápida a la Central */}
      {modalAppel && (
        <div className="modal-overlay" onClick={() => setModalAppel(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Appeler la Centrale</div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  Bogna Ni Karama · Sunna TV Savana
                </div>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setModalAppel(false)}
              >
                ✕
              </button>
            </div>

            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '14px' }}>
              Ligne officielle disponible :
            </p>

            {ENTREPRISE.telephones.map((telObj, idx) => (
              <a
                key={idx}
                href={lienAppel(telObj.numero)}
                className="phone-item"
              >
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{telObj.label}</div>
                  <div className="phone-item-num">{telObj.numero}</div>
                </div>
                <div style={{ background: 'var(--primary)', color: 'white', padding: '8px 14px', borderRadius: '16px', fontSize: '13px', fontWeight: 700 }}>
                  Appeler 📞
                </div>
              </a>
            ))}

            <div style={{ textAlign: 'center', marginTop: '14px' }}>
              <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                Contact officiel Bogna Ni Karama · Sunna TV Savana
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Barra de Navegación Inferior (5 Pestañas) */}
      <nav className="bottom-nav">
        <button
          className={`nav-item ${onglet === 'commander' ? 'active' : ''}`}
          onClick={() => setOnglet('commander')}
        >
          <span className="nav-icon">🛵</span>
          <span>Commander</span>
        </button>

        <button
          className={`nav-item ${onglet === 'chauffeurs' ? 'active' : ''}`}
          onClick={() => setOnglet('chauffeurs')}
        >
          <span className="nav-icon">👥</span>
          <span>Chauffeurs</span>
        </button>

        <button
          className={`nav-item ${onglet === 'rejoindre' ? 'active' : ''}`}
          onClick={() => setOnglet('rejoindre')}
        >
          <span className="nav-icon">✍️</span>
          <span>Rejoindre</span>
        </button>

        <button
          className={`nav-item ${onglet === 'securite' ? 'active' : ''}`}
          onClick={() => setOnglet('securite')}
        >
          <span className="nav-icon">🛡️</span>
          <span>Sécurité</span>
        </button>
      </nav>
    </>
  )
}
