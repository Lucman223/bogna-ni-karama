import { useEffect, useRef, useState } from 'react'
import { ZONES, STATUTS } from '../lib/data.js'
import { AUTRE_MOTO_ID, CREDITS_PHOTOS, chercherMotos, trouverMoto } from '../lib/motos.js'
import { compresserPhoto, tournerPhoto, sauverPhotos, lirePhotos, effacerPhotos } from '../lib/photos.js'
import { deposerDossier, suivreDossier } from '../lib/chauffeurService.js'
import MotoVisuel from './MotoVisuel.jsx'
import '../inscription.css'

/* ------------------------------------------------------------
   Inscription chauffeur en 5 étapes (inspiré du parcours Sigi Dolo)
   1 Identité · 2 Moto · 3 Photos · 4 Pose · 5 Vérifier
   ------------------------------------------------------------ */

const ETAPES = ['Identité', 'Moto', 'Photos', 'Pose', 'Vérifier']
const CLE_BROUILLON = 'bogna_inscription_brouillon_v1'
const CLE_PHOTOS = 'brouillon'

const VIDE = {
  etape: 0,
  nom: '',
  prenoms: '',
  tel: '',
  nina: '',
  zone: ZONES[0],
  experience: '',
  motoId: '',
  motoAutre: '',
  annee: '',
  immat: '',
  dejaEquipe: '',
  poseZone: ZONES[0],
  poseCreneau: '',
  consentement: false,
}

const PHOTOS = {
  chauffeur: {
    titre: 'Votre photo',
    aide: 'Visage de face, bien éclairé, sans lunettes de soleil. Elle sera montrée aux passagères.',
    capture: 'user',
  },
  piece: {
    titre: "Pièce d'identité",
    sousTitre: 'Carte NINA, fiche individuelle ou passeport',
    aide: "Cadrez la pièce entière. Sur un passeport, montrez la page d'identité. Elle n'est jamais affichée dans l'app.",
    capture: 'environment',
  },
  permis: {
    titre: 'Permis de conduire',
    aide: 'Cadrez le permis entier, sans reflet.',
    capture: 'environment',
    facultatif: true,
  },
  moto: {
    titre: 'Photo de la moto entière',
    aide: 'Prenez assez de recul pour que toute la moto soit visible, de côté.',
    capture: 'environment',
  },
  plaque: {
    titre: "Plaque d'immatriculation",
    aide: 'De près, sans reflet. Le numéro doit être lisible.',
    capture: 'environment',
  },
  dossierPose: {
    titre: 'Dossier de séparation installé',
    aide: 'Montrez le dossier fixé derrière le conducteur, de côté.',
    capture: 'environment',
  },
}

const ANNEES = (() => {
  const a = new Date().getFullYear()
  return Array.from({ length: 16 }, (_, i) => String(a - i))
})()

const CRENEAUX = ['Matin (8h – 12h)', 'Après-midi (12h – 17h)', 'Soir (17h – 20h)', 'Week-end']

function chiffres(t) {
  return (t || '').replace(/\D/g, '')
}

function lireBrouillon() {
  try {
    const raw = localStorage.getItem(CLE_BROUILLON)
    return raw ? { ...VIDE, ...JSON.parse(raw) } : null
  } catch {
    return null
  }
}

/* ============================================================ */

export default function InscriptionChauffeur() {
  const [ecran, setEcran] = useState('accueil') // accueil | form | succes | suivi
  const [f, setF] = useState(VIDE)
  const [photos, setPhotos] = useState({})
  const [brouillonExiste, setBrouillonExiste] = useState(() => lireBrouillon() !== null)
  const [erreurs, setErreurs] = useState({})
  const [envoi, setEnvoi] = useState(false)
  const [resultat, setResultat] = useState(null)
  const [confirmAbandon, setConfirmAbandon] = useState(false)
  const [rechercheMoto, setRechercheMoto] = useState('')
  const [editionPhoto, setEditionPhoto] = useState(null) // { cle, dataUrl }
  const haut = useRef(null)

  /* Sauvegarde automatique */
  useEffect(() => {
    if (ecran !== 'form') return
    try { localStorage.setItem(CLE_BROUILLON, JSON.stringify(f)) } catch { /* plein */ }
  }, [f, ecran])

  useEffect(() => {
    if (haut.current) haut.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [f.etape, ecran])

  function maj(champ, valeur) {
    setF((p) => ({ ...p, [champ]: valeur }))
    setErreurs((e) => ({ ...e, [champ]: undefined }))
  }

  async function majPhoto(cle, dataUrl) {
    const suivantes = { ...photos, [cle]: dataUrl }
    if (!dataUrl) delete suivantes[cle]
    setPhotos(suivantes)
    setErreurs((e) => ({ ...e, [cle]: undefined }))
    await sauverPhotos(CLE_PHOTOS, suivantes)
  }

  async function commencer(reprendre) {
    if (reprendre) {
      setF(lireBrouillon() || VIDE)
      setPhotos(await lirePhotos(CLE_PHOTOS))
    } else {
      setF(VIDE)
      setPhotos({})
      await effacerPhotos(CLE_PHOTOS)
    }
    setErreurs({})
    setEcran('form')
  }

  async function abandonner() {
    try { localStorage.removeItem(CLE_BROUILLON) } catch { /* rien */ }
    await effacerPhotos(CLE_PHOTOS)
    setF(VIDE)
    setPhotos({})
    setBrouillonExiste(false)
    setConfirmAbandon(false)
    setEcran('accueil')
  }

  const moto = f.motoId === AUTRE_MOTO_ID ? null : trouverMoto(f.motoId)
  const motoLibelle = f.motoId === AUTRE_MOTO_ID ? f.motoAutre.trim() : moto?.modele || ''

  /* Validation par étape */
  function valider(etape) {
    const e = {}
    if (etape === 0) {
      if (!f.nom.trim()) e.nom = 'Indiquez votre nom.'
      if (!f.prenoms.trim()) e.prenoms = 'Indiquez vos prénoms.'
      if (chiffres(f.tel).length < 8) e.tel = 'Numéro à 8 chiffres (Orange ou Moov).'
      if (!photos.chauffeur) e.chauffeur = 'Ajoutez votre photo.'
      if (!photos.piece) e.piece = "Ajoutez votre pièce d'identité."
    }
    if (etape === 1) {
      if (!f.motoId) e.motoId = 'Choisissez votre modèle.'
      if (f.motoId === AUTRE_MOTO_ID && !f.motoAutre.trim()) e.motoAutre = 'Écrivez la marque et le modèle.'
    }
    if (etape === 2) {
      if (!photos.moto) e.moto = 'Ajoutez la photo de la moto.'
      if (f.immat.trim() && !photos.plaque) e.plaque = 'Ajoutez la photo de la plaque.'
      if (!f.dejaEquipe) e.dejaEquipe = 'Répondez à la question.'
      if (f.dejaEquipe === 'oui' && !photos.dossierPose) e.dossierPose = 'Ajoutez la photo du dossier installé.'
    }
    if (etape === 3) {
      if (f.dejaEquipe !== 'oui' && !f.poseCreneau) e.poseCreneau = 'Choisissez un moment.'
      if (!f.consentement) e.consentement = 'Votre accord est nécessaire.'
    }
    setErreurs(e)
    return Object.keys(e).length === 0
  }

  function suivant() {
    if (!valider(f.etape)) return
    maj('etape', Math.min(f.etape + 1, ETAPES.length - 1))
  }

  function precedent() {
    if (f.etape === 0) { setEcran('accueil'); setBrouillonExiste(true); return }
    maj('etape', f.etape - 1)
  }

  async function envoyer() {
    for (let i = 0; i < 4; i++) {
      if (!valider(i)) { maj('etape', i); return }
    }
    setEnvoi(true)
    try {
      const res = await deposerDossier({ ...f, motoLibelle }, photos)
      try { localStorage.removeItem(CLE_BROUILLON) } catch { /* rien */ }
      await effacerPhotos(CLE_PHOTOS)
      setResultat({ numero: res.numero, tel: f.tel, nom: f.prenoms })
      setBrouillonExiste(false)
      setEcran('succes')
    } catch (err) {
      console.error(err)
      setErreurs({ envoi: "L'envoi n'a pas abouti. Vérifiez votre connexion et réessayez : votre brouillon est gardé." })
    } finally {
      setEnvoi(false)
    }
  }

  /* ------------------------------------------------------------ */

  if (ecran === 'accueil') {
    const b = brouillonExiste ? lireBrouillon() : null
    return (
      <div ref={haut}>
        <div className="ins-hero">
          <div className="ins-hero-texte">
            <h2>Devenir chauffeur Bogna Ni Karama</h2>
            <p>Équipez votre moto du dossier de séparation et recevez plus de courses respectueuses.</p>
          </div>
          <div className="ins-hero-icone" aria-hidden="true">🛵</div>
        </div>

        <div className="ins-card">
          <div className="ins-card-titre">Préparez avant de commencer</div>
          <ul className="ins-liste">
            <li><span>🪪</span> Votre carte NINA, fiche individuelle ou passeport</li>
            <li><span>🤳</span> Une photo de vous, de face</li>
            <li><span>🛵</span> Votre moto, pour la prendre en photo</li>
            <li><span>⏱️</span> Environ 5 minutes · votre brouillon est gardé</li>
          </ul>

          {b ? (
            <>
              <button type="button" className="ins-btn ins-btn-primaire" onClick={() => commencer(true)}>
                Reprendre mon inscription · étape {b.etape + 1}/5 →
              </button>
              <button type="button" className="ins-btn ins-btn-lien" onClick={() => commencer(false)}>
                Recommencer à zéro
              </button>
            </>
          ) : (
            <button type="button" className="ins-btn ins-btn-primaire" onClick={() => commencer(false)}>
              Commencer →
            </button>
          )}
        </div>

        <button type="button" className="ins-card ins-card-bouton" onClick={() => setEcran('suivi')}>
          <span className="ins-card-icone">🔎</span>
          <span>
            <strong>Suivre mon dossier</strong>
            <small>Avec votre numéro de dossier BNK-…</small>
          </span>
          <span className="ins-chevron">›</span>
        </button>
      </div>
    )
  }

  if (ecran === 'suivi') {
    return <SuiviDossier haut={haut} initial={resultat} onRetour={() => setEcran('accueil')} />
  }

  if (ecran === 'succes' && resultat) {
    return (
      <div ref={haut} className="ins-card ins-succes">
        <div className="ins-succes-check">✓</div>
        <h2>Dossier envoyé, {resultat.nom} !</h2>
        <p>Notre équipe va vérifier vos photos et vous appeler pour la suite.</p>
        <div className="ins-numero">
          <small>Votre numéro de dossier</small>
          <strong>{resultat.numero}</strong>
          <small>Notez-le ou faites une capture d'écran.</small>
        </div>
        <div className="ins-statut-ligne">
          <span className="ins-pastille" style={{ background: STATUTS.en_attente.couleur }} />
          Statut : <strong>{STATUTS.en_attente.libelle}</strong>
        </div>
        <button type="button" className="ins-btn ins-btn-primaire" onClick={() => setEcran('suivi')}>
          Suivre mon dossier
        </button>
        <button type="button" className="ins-btn ins-btn-lien" onClick={() => { setResultat(null); setEcran('accueil') }}>
          Retour
        </button>
      </div>
    )
  }

  /* ---------------- Formulaire ---------------- */

  const motosFiltrees = chercherMotos(rechercheMoto)

  return (
    <div ref={haut} className="ins-form">
      <div className="ins-entete">
        <div className="ins-entete-ligne">
          <span className="ins-etape-nom">{ETAPES[f.etape]}</span>
          <span className="ins-etape-num">{f.etape + 1} / {ETAPES.length}</span>
        </div>
        <div className="ins-progression">
          {ETAPES.map((e, i) => (
            <span key={e} className={i <= f.etape ? 'fait' : ''} />
          ))}
        </div>
        <div className="ins-brouillon-note">💾 Brouillon enregistré automatiquement</div>
      </div>

      {/* ÉTAPE 1 · IDENTITÉ */}
      {f.etape === 0 && (
        <div>
          <h3 className="ins-titre">Qui êtes-vous ?</h3>
          <p className="ins-sous">Ces informations servent à vérifier votre identité.</p>

          <ChampPhoto cle="chauffeur" def={PHOTOS.chauffeur} valeur={photos.chauffeur} erreur={erreurs.chauffeur} onEditer={setEditionPhoto} onSupprimer={() => majPhoto('chauffeur', null)} portrait />

          <Champ label="Nom *" erreur={erreurs.nom}>
            <input className="input-custom" value={f.nom} onChange={(e) => maj('nom', e.target.value)} placeholder="Ex : Traoré" autoComplete="family-name" />
          </Champ>
          <Champ label="Prénoms *" erreur={erreurs.prenoms}>
            <input className="input-custom" value={f.prenoms} onChange={(e) => maj('prenoms', e.target.value)} placeholder="Ex : Moussa" autoComplete="given-name" />
          </Champ>
          <Champ label="Téléphone (Orange ou Moov) *" erreur={erreurs.tel}>
            <input className="input-custom" type="tel" inputMode="tel" value={f.tel} onChange={(e) => maj('tel', e.target.value)} placeholder="Ex : 76 12 34 56" autoComplete="tel" />
          </Champ>
          <Champ label="Quartier principal *">
            <select className="select-custom" value={f.zone} onChange={(e) => maj('zone', e.target.value)}>
              {ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
          </Champ>
          <Champ label="Années d'expérience en moto-taxi">
            <select className="select-custom" value={f.experience} onChange={(e) => maj('experience', e.target.value)}>
              <option value="">Choisir</option>
              <option value="0">Moins d'un an</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>{n} an{n > 1 ? 's' : ''}</option>)}
              <option value="10">10 ans ou plus</option>
            </select>
          </Champ>
          <Champ label="Numéro NINA, si disponible">
            <input className="input-custom" value={f.nina} onChange={(e) => maj('nina', e.target.value)} placeholder="Ex : 1 23 45 67 890 123 A" />
          </Champ>

          <ChampPhoto cle="piece" def={PHOTOS.piece} valeur={photos.piece} erreur={erreurs.piece} onEditer={setEditionPhoto} onSupprimer={() => majPhoto('piece', null)} prive />
          <ChampPhoto cle="permis" def={PHOTOS.permis} valeur={photos.permis} onEditer={setEditionPhoto} onSupprimer={() => majPhoto('permis', null)} prive />
        </div>
      )}

      {/* ÉTAPE 2 · MOTO */}
      {f.etape === 1 && (
        <div>
          <h3 className="ins-titre">Choisissez votre modèle</h3>
          <input className="input-custom ins-recherche" value={rechercheMoto} onChange={(e) => setRechercheMoto(e.target.value)} placeholder="🔍 Marque, modèle…" />
          {erreurs.motoId && <div className="ins-erreur">{erreurs.motoId}</div>}

          <div className="ins-grille-motos">
            {motosFiltrees.map((m) => (
              <button type="button" key={m.id} className={`ins-moto ${f.motoId === m.id ? 'choisie' : ''}`} onClick={() => maj('motoId', m.id)}>
                <MotoVisuel moto={m} hauteur={86} />
                <small>{m.marque.toUpperCase()}</small>
                <strong>{m.modele}</strong>
                <em>{m.cc} cm³</em>
                {f.motoId === m.id && <span className="ins-moto-check">✓</span>}
              </button>
            ))}
            <button type="button" className={`ins-moto ins-moto-autre ${f.motoId === AUTRE_MOTO_ID ? 'choisie' : ''}`} onClick={() => maj('motoId', AUTRE_MOTO_ID)}>
              <div className="ins-moto-plus">＋</div>
              <strong>Autre modèle</strong>
              <em>Pas dans la liste</em>
              {f.motoId === AUTRE_MOTO_ID && <span className="ins-moto-check">✓</span>}
            </button>
          </div>
          {motosFiltrees.length === 0 && <p className="ins-sous">Aucun modèle trouvé. Choisissez « Autre modèle ».</p>}

          <details className="ins-credits">
            <summary>Crédits photos</summary>
            <ul>
              {CREDITS_PHOTOS.map((c) => (
                <li key={c.modele}>
                  {c.modele} : {c.auteur}, <a href={c.url} target="_blank" rel="noreferrer">Wikimedia Commons</a>, {c.licence}
                </li>
              ))}
            </ul>
          </details>

          {f.motoId === AUTRE_MOTO_ID && (
            <Champ label="Marque et modèle *" erreur={erreurs.motoAutre}>
              <input className="input-custom" value={f.motoAutre} onChange={(e) => maj('motoAutre', e.target.value)} placeholder="Ex : Yamaha Crypton 110" />
            </Champ>
          )}

          {f.motoId && (
            <div className="ins-card ins-choix-resume">
              {moto && <MotoVisuel moto={moto} hauteur={56} />}
              <div>
                <strong>{motoLibelle || 'Autre modèle'}</strong>
                {moto && <small>{moto.marque} · {moto.cc} cm³</small>}
              </div>
            </div>
          )}

          <Champ label="Immatriculation, si disponible">
            <input className="input-custom" value={f.immat} onChange={(e) => maj('immat', e.target.value.toUpperCase())} placeholder="Ex : BKO 1234 MC" />
          </Champ>
          <Champ label="Année de première circulation">
            <select className="select-custom" value={f.annee} onChange={(e) => maj('annee', e.target.value)}>
              <option value="">Choisir</option>
              <option value="inconnue">Je ne sais pas</option>
              {ANNEES.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </Champ>
        </div>
      )}

      {/* ÉTAPE 3 · PHOTOS DE LA MOTO */}
      {f.etape === 2 && (
        <div>
          <h3 className="ins-titre">Photos de la moto</h3>
          <p className="ins-sous">L'équipe vérifiera les photos avant de valider votre profil.</p>

          <ChampPhoto cle="moto" def={PHOTOS.moto} valeur={photos.moto} erreur={erreurs.moto} onEditer={setEditionPhoto} onSupprimer={() => majPhoto('moto', null)} />
          <ChampPhoto
            cle="plaque"
            def={{ ...PHOTOS.plaque, facultatif: !f.immat.trim() }}
            valeur={photos.plaque}
            erreur={erreurs.plaque}
            onEditer={setEditionPhoto}
            onSupprimer={() => majPhoto('plaque', null)}
          />

          <div className="ins-question">
            <div className="ins-label">Votre moto a-t-elle déjà le dossier de séparation ? *</div>
            <div className="ins-oui-non">
              {[['oui', 'Oui, déjà installé'], ['non', 'Non, à installer']].map(([v, t]) => (
                <button type="button" key={v} className={f.dejaEquipe === v ? 'actif' : ''} onClick={() => maj('dejaEquipe', v)}>{t}</button>
              ))}
            </div>
            {erreurs.dejaEquipe && <div className="ins-erreur">{erreurs.dejaEquipe}</div>}
          </div>

          {f.dejaEquipe === 'oui' && (
            <ChampPhoto cle="dossierPose" def={PHOTOS.dossierPose} valeur={photos.dossierPose} erreur={erreurs.dossierPose} onEditer={setEditionPhoto} onSupprimer={() => majPhoto('dossierPose', null)} />
          )}
        </div>
      )}

      {/* ÉTAPE 4 · POSE & ACCORD */}
      {f.etape === 3 && (
        <div>
          {f.dejaEquipe === 'oui' ? (
            <>
              <h3 className="ins-titre">Contrôle du dossier</h3>
              <p className="ins-sous">Votre moto est déjà équipée : un agent vérifiera la fixation lors d'un rendez-vous rapide.</p>
            </>
          ) : (
            <>
              <h3 className="ins-titre">Pose du dossier</h3>
              <p className="ins-sous">Nous vous appellerons pour confirmer le lieu exact et l'heure.</p>
              <Champ label="Quartier pour la pose *">
                <select className="select-custom" value={f.poseZone} onChange={(e) => maj('poseZone', e.target.value)}>
                  {ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
                </select>
              </Champ>
              <div className="ins-question">
                <div className="ins-label">Quand êtes-vous disponible ? *</div>
                <div className="ins-creneaux">
                  {CRENEAUX.map((c) => (
                    <button type="button" key={c} className={f.poseCreneau === c ? 'actif' : ''} onClick={() => maj('poseCreneau', c)}>{c}</button>
                  ))}
                </div>
                {erreurs.poseCreneau && <div className="ins-erreur">{erreurs.poseCreneau}</div>}
              </div>
            </>
          )}

          <label className={`ins-accord ${erreurs.consentement ? 'en-erreur' : ''}`}>
            <input type="checkbox" checked={f.consentement} onChange={(e) => maj('consentement', e.target.checked)} />
            <span>
              J'accepte que Bogna Ni Karama vérifie mes documents. Ma photo, mon prénom, mon quartier et ma moto seront visibles par les passagères une fois mon profil validé. Ma pièce d'identité et mon permis restent privés.{' '}
              <a href={`${import.meta.env.BASE_URL}privacy.html`} target="_blank" rel="noreferrer">Politique de confidentialité</a>
            </span>
          </label>
          {erreurs.consentement && <div className="ins-erreur">{erreurs.consentement}</div>}
        </div>
      )}

      {/* ÉTAPE 5 · VÉRIFIER */}
      {f.etape === 4 && (
        <div>
          <h3 className="ins-titre">Vérifiez votre dossier</h3>

          <BlocResume titre="Identité" onModifier={() => maj('etape', 0)}>
            <div className="ins-resume-identite">
              {photos.chauffeur && <img src={photos.chauffeur} alt="" className="ins-resume-portrait" />}
              <div>
                <Ligne l="Nom et prénoms" v={`${f.prenoms} ${f.nom}`} />
                <Ligne l="Téléphone" v={f.tel} />
                <Ligne l="Quartier" v={f.zone} />
                {f.experience !== '' && <Ligne l="Expérience" v={f.experience === '0' ? "Moins d'un an" : `${f.experience} an(s)`} />}
                {f.nina && <Ligne l="NINA" v={f.nina} />}
              </div>
            </div>
          </BlocResume>

          <BlocResume titre="Moto" onModifier={() => maj('etape', 1)}>
            <div className="ins-resume-identite">
              {moto && <MotoVisuel moto={moto} hauteur={56} />}
              <div>
                <Ligne l="Modèle" v={motoLibelle} />
                <Ligne l="Immatriculation" v={f.immat || 'Pas encore'} />
                <Ligne l="Année" v={f.annee === 'inconnue' ? 'Inconnue' : f.annee || '—'} />
                <Ligne l="Dossier installé" v={f.dejaEquipe === 'oui' ? 'Oui' : 'Non, à poser'} />
              </div>
            </div>
          </BlocResume>

          <BlocResume titre="Photos" onModifier={() => maj('etape', 2)}>
            <div className="ins-vignettes">
              {Object.keys(PHOTOS).filter((k) => photos[k]).map((k) => (
                <figure key={k}>
                  <img src={photos[k]} alt="" />
                  <figcaption>{PHOTOS[k].titre}</figcaption>
                </figure>
              ))}
            </div>
          </BlocResume>

          {f.dejaEquipe !== 'oui' && (
            <BlocResume titre="Pose du dossier" onModifier={() => maj('etape', 3)}>
              <Ligne l="Quartier" v={f.poseZone} />
              <Ligne l="Disponibilité" v={f.poseCreneau} />
            </BlocResume>
          )}

          <p className="ins-sous">Après l'envoi, vous recevrez un numéro de dossier pour suivre la validation.</p>
          {erreurs.envoi && <div className="ins-erreur">{erreurs.envoi}</div>}
        </div>
      )}

      {/* Abandon */}
      {confirmAbandon ? (
        <div className="ins-confirmer">
          <p>Effacer ce brouillon et toutes ses photos ?</p>
          <div>
            <button type="button" className="ins-btn ins-btn-danger" onClick={abandonner}>Oui, effacer</button>
            <button type="button" className="ins-btn ins-btn-secondaire" onClick={() => setConfirmAbandon(false)}>Non</button>
          </div>
        </div>
      ) : (
        <button type="button" className="ins-abandon" onClick={() => setConfirmAbandon(true)}>🗑 Abandonner le brouillon</button>
      )}

      {/* Navigation */}
      <div className="ins-nav">
        <button type="button" className="ins-btn ins-btn-retour" onClick={precedent}>← Précédent</button>
        {f.etape < ETAPES.length - 1 ? (
          <button type="button" className="ins-btn ins-btn-primaire" onClick={suivant}>Suivant →</button>
        ) : (
          <button type="button" className="ins-btn ins-btn-primaire" onClick={envoyer} disabled={envoi}>
            {envoi ? 'Envoi…' : '➤ Envoyer mon dossier'}
          </button>
        )}
      </div>

      {editionPhoto && (
        <EcranPhoto
          edition={editionPhoto}
          def={PHOTOS[editionPhoto.cle]}
          onGarder={async (dataUrl) => { await majPhoto(editionPhoto.cle, dataUrl); setEditionPhoto(null) }}
          onFermer={() => setEditionPhoto(null)}
        />
      )}
    </div>
  )
}

/* ============================================================
   Sous-composants
   ============================================================ */

function Champ({ label, erreur, children }) {
  return (
    <div className="form-group">
      <label className="ins-label">{label}</label>
      {children}
      {erreur && <div className="ins-erreur">{erreur}</div>}
    </div>
  )
}

function Ligne({ l, v }) {
  return (
    <div className="ins-ligne">
      <span>{l}</span>
      <strong>{v}</strong>
    </div>
  )
}

function BlocResume({ titre, onModifier, children }) {
  return (
    <div className="ins-card ins-bloc">
      <div className="ins-bloc-titre">
        <span>{titre}</span>
        <button type="button" onClick={onModifier} aria-label={`Modifier ${titre}`}>✏️ Modifier</button>
      </div>
      {children}
    </div>
  )
}

/** Champ photo : boutons Photo / Importer, ou vignette avec Voir / Changer. */
function ChampPhoto({ cle, def, valeur, erreur, onEditer, onSupprimer, prive, portrait }) {
  const camera = useRef(null)
  const galerie = useRef(null)
  const [chargement, setChargement] = useState(false)
  const [illisible, setIllisible] = useState(false)

  async function choisir(e) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    setChargement(true)
    setIllisible(false)
    try {
      const dataUrl = await compresserPhoto(fichier)
      onEditer({ cle, dataUrl })
    } catch {
      setIllisible(true)
    } finally {
      setChargement(false)
    }
  }

  return (
    <div className={`ins-photo ${erreur ? 'en-erreur' : ''}`}>
      <div className="ins-label">
        {def.titre} {def.facultatif ? <em>· facultatif</em> : '*'}
      </div>
      {def.sousTitre && <div className="ins-photo-sous">{def.sousTitre}</div>}
      {prive && <div className="ins-photo-prive">🔒 Privé : vu uniquement par l'équipe de vérification</div>}

      {valeur ? (
        <div className="ins-photo-ajoutee">
          <img src={valeur} alt="" className={portrait ? 'rond' : ''} />
          <span>✓ Photo ajoutée</span>
          <button type="button" onClick={() => onEditer({ cle, dataUrl: valeur, existante: true })}>👁 Voir</button>
          <button type="button" onClick={onSupprimer} aria-label="Supprimer la photo">✕</button>
        </div>
      ) : (
        <div className="ins-photo-boutons">
          <button type="button" className="ins-btn-photo plein" onClick={() => camera.current?.click()} disabled={chargement}>
            📷 {chargement ? 'Chargement…' : 'Photo'}
          </button>
          <button type="button" className="ins-btn-photo" onClick={() => galerie.current?.click()} disabled={chargement}>
            🖼 Importer
          </button>
        </div>
      )}
      <input ref={camera} type="file" accept="image/*" capture={def.capture} hidden onChange={choisir} />
      <input ref={galerie} type="file" accept="image/*" hidden onChange={choisir} />
      {illisible && <div className="ins-erreur">Cette image ne peut pas être lue. Essayez une autre photo.</div>}
      {erreur && <div className="ins-erreur">{erreur}</div>}
    </div>
  )
}

/** Écran plein : aperçu + conseils de cadrage + Garder / Reprendre / Tourner / Importer. */
function EcranPhoto({ edition, def, onGarder, onFermer }) {
  const [image, setImage] = useState(edition.dataUrl)
  const [occupe, setOccupe] = useState(false)
  const camera = useRef(null)
  const galerie = useRef(null)

  async function remplacer(e) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    setOccupe(true)
    try { setImage(await compresserPhoto(fichier)) } finally { setOccupe(false) }
  }

  async function tourner() {
    setOccupe(true)
    try { setImage(await tournerPhoto(image)) } finally { setOccupe(false) }
  }

  return (
    <div className="ins-ecran-photo" role="dialog" aria-modal="true">
      <div className="ins-ecran-entete">
        <button type="button" onClick={onFermer} aria-label="Fermer">←</button>
        <span>{def.titre}</span>
      </div>
      <p className="ins-ecran-aide">{def.aide}</p>
      <div className="ins-ecran-outils">
        <button type="button" onClick={tourner} disabled={occupe}>⟳ Tourner</button>
      </div>
      <div className="ins-ecran-image">
        <img src={image} alt="Aperçu" />
      </div>
      <div className="ins-ecran-actions">
        <button type="button" className="ins-btn ins-btn-primaire" disabled={occupe} onClick={() => onGarder(image)}>✓ Garder cette photo</button>
        <button type="button" className="ins-btn ins-btn-secondaire" disabled={occupe} onClick={() => camera.current?.click()}>📷 Reprendre</button>
        <button type="button" className="ins-btn ins-btn-doux" disabled={occupe} onClick={() => galerie.current?.click()}>🖼 Importer une image</button>
      </div>
      <input ref={camera} type="file" accept="image/*" capture={def.capture} hidden onChange={remplacer} />
      <input ref={galerie} type="file" accept="image/*" hidden onChange={remplacer} />
    </div>
  )
}

/** Suivi d'un dossier par numéro + téléphone. */
function SuiviDossier({ haut, initial, onRetour }) {
  const [numero, setNumero] = useState(initial?.numero || '')
  const [tel, setTel] = useState(initial?.tel || '')
  const [res, setRes] = useState(undefined)
  const [charge, setCharge] = useState(false)

  async function chercher(e) {
    e.preventDefault()
    setCharge(true)
    try { setRes(await suivreDossier(numero, tel)) } finally { setCharge(false) }
  }

  const ordre = ['en_attente', 'equipement', 'valide']
  const libelles = ['Dossier reçu', 'Pose du dossier', 'Profil validé']
  const idx = res ? ordre.indexOf(res.statut) : -1

  return (
    <div ref={haut}>
      <button type="button" className="ins-btn ins-btn-retour" onClick={onRetour}>← Retour</button>
      <div className="ins-card">
        <h3 className="ins-titre">Suivre mon dossier</h3>
        <form onSubmit={chercher}>
          <Champ label="Numéro de dossier">
            <input className="input-custom" value={numero} onChange={(e) => setNumero(e.target.value.toUpperCase())} placeholder="BNK-251221-1234" required />
          </Champ>
          <Champ label="Téléphone utilisé à l'inscription">
            <input className="input-custom" type="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="76 12 34 56" required />
          </Champ>
          <button type="submit" className="ins-btn ins-btn-primaire" disabled={charge}>{charge ? 'Recherche…' : 'Voir le statut'}</button>
        </form>

        {res === null && <div className="ins-erreur" style={{ marginTop: 12 }}>Aucun dossier ne correspond à ce numéro et ce téléphone.</div>}

        {res && (
          <div className="ins-suivi">
            <div className="ins-statut-ligne">
              <span className="ins-pastille" style={{ background: STATUTS[res.statut]?.couleur || '#64748b' }} />
              <strong>{STATUTS[res.statut]?.libelle || res.statut}</strong>
            </div>
            <div className="ins-suivi-sous">{res.nom} · {res.moto}</div>
            {res.statut === 'refuse' || res.statut === 'suspendu' ? (
              <p className="ins-sous">Contactez la centrale pour en savoir plus.</p>
            ) : (
              <ol className="ins-chrono">
                {libelles.map((l, i) => (
                  <li key={l} className={i <= idx ? 'fait' : ''}>{l}</li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

