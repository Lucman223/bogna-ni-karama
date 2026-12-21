import { useState } from 'react'
import { imageMoto, couleurMarque } from '../lib/motos.js'

/** Photo du modèle (public/motos/<id>.jpg) ou illustration de repli. */
export default function MotoVisuel({ moto, hauteur = 96 }) {
  const [erreur, setErreur] = useState(false)
  if (!moto) return null

  if (!erreur) {
    return (
      <div className="moto-visuel" style={{ height: hauteur }}>
        <img src={imageMoto(moto.id)} alt={moto.modele} loading="lazy" onError={() => setErreur(true)} />
      </div>
    )
  }

  const c = couleurMarque(moto.marque)
  return (
    <div className="moto-visuel moto-visuel-repli" style={{ height: hauteur }}>
      <svg viewBox="0 0 200 110" role="img" aria-label={moto.modele}>
        <circle cx="45" cy="80" r="22" fill="none" stroke="#1e293b" strokeWidth="7" />
        <circle cx="155" cy="80" r="22" fill="none" stroke="#1e293b" strokeWidth="7" />
        <circle cx="45" cy="80" r="5" fill="#1e293b" />
        <circle cx="155" cy="80" r="5" fill="#1e293b" />
        <path d="M45 80 L78 52 L120 52 L140 80 Z" fill={c} opacity="0.9" />
        <path d="M70 50 Q95 34 128 44 L122 54 L78 54 Z" fill={c} />
        <rect x="74" y="40" width="40" height="8" rx="4" fill="#1e293b" />
        <path d="M128 44 L150 30 L158 34" fill="none" stroke="#1e293b" strokeWidth="5" strokeLinecap="round" />
        <path d="M140 52 L155 80" stroke="#1e293b" strokeWidth="6" strokeLinecap="round" />
        <rect x="88" y="60" width="26" height="14" rx="3" fill="#475569" />
      </svg>
      <span style={{ color: c }}>{moto.marque}</span>
    </div>
  )
}
