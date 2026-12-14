// "CLERbot comenta:" dentro de la pantalla. Se pide solo al abrir (el servidor lo guarda en caché) y se puede refrescar.
import { useState, useEffect, useCallback } from 'react'
import { api } from './api.js'

export default function ClerbotComenta({ pantalla, factor = 1, canal = '' }) {
  const [r, setR] = useState(null), [cargando, setCargando] = useState(true), [error, setError] = useState('')
  const pedir = useCallback(async () => {
    setCargando(true); setError('')
    try { setR(await api.clerbotComenta({ pantalla, factor: factor === 1 ? '' : factor, canal_factor: factor === 1 ? '' : canal })) }
    catch (e) { setError(e.message || 'CLERbot no pudo comentar ahora') } finally { setCargando(false) }
  }, [pantalla, factor, canal])
  useEffect(() => { const t = setTimeout(pedir, 500); return () => clearTimeout(t) }, [pedir])
  const lineas = (r?.texto || '').split('\n').map(l => l.trim()).filter(Boolean)
  return (
    <div className="cl-card" aria-live="polite" style={{ margin: '12px 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <strong>CLERbot comenta:</strong>
        <button className="cl-btn cl-btn--ghost" onClick={pedir} disabled={cargando}>{cargando ? 'Pensando…' : 'Actualizar'}</button>
      </div>
      {error && <p className="vt-nota" role="alert">{error}</p>}
      {r?.inactivo && <p className="vt-nota" role="status">CLERbot no está activo en el servidor (falta la variable ANTHROPIC_API_KEY en Railway, en el servicio del backend de forecast).</p>}
      {cargando && !r && <p className="vt-nota">Leyendo lo que ves en pantalla…</p>}
      {lineas.length > 0 && <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>{lineas.map((l, i) => <li key={i}>{l.replace(/^[-•*]\s*/, '')}</li>)}</ul>}
      {lineas.length > 0 && <p className="vt-nota">Comentario de IA a partir de las cifras de esta pantalla; revísalo antes de actuar.</p>}
    </div>
  )
}
