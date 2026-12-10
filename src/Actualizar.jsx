// Actualizacion de datos: estado compartido (una sola consulta para todas las pantallas) y boton para solicitarla.
import { useEffect, useSyncExternalStore } from 'react'
import { api, puede, vaciarCache } from './api.js'
import { useToast } from './ui.jsx'

let estado = { datos: null, solicitando: false }
const subs = new Set()
let reloj = null
const poner = (c) => { estado = { ...estado, ...c }; subs.forEach(f => f()) }

async function leer() {
  try {
    const previo = estado.datos?.en_curso
    const d = await api.actualizacion()
    poner({ datos: d })
    if (previo && !d.en_curso) {
      vaciarCache()
      window.dispatchEvent(new Event('fc:datos-actualizados'))
      window.dispatchEvent(new CustomEvent('fc:actualizacion-terminada', { detail: d.ultima }))
    }
    programar(d.en_curso ? 4000 : 300000)
  } catch { programar(60000) }
}
function programar(ms) { clearTimeout(reloj); reloj = setTimeout(leer, ms) }

function useActualizacion() {
  const s = useSyncExternalStore(f => { subs.add(f); if (subs.size === 1 && !estado.datos) leer(); return () => subs.delete(f) }, () => estado)
  return s
}

export const fechaHora = (iso) => iso ? new Date(iso).toLocaleString('es-MX', { timeZone: 'America/Mexico_City', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : '-'
const cuando = (iso) => {
  const [f, h] = fechaHora(iso).split(',').map(x => x.trim())
  const hoy = fechaHora(new Date().toISOString()).split(',')[0]
  return f === hoy ? `de hoy ${h}` : `del ${f.slice(0, 5)}`
}
const ORIGEN = { automatica: 'automática', manual: 'solicitada', cron: 'programada' }

export function ActualizarDatos({ compacto = false, plano = false }) {
  const s = useActualizacion()
  const avisar = useToast()
  const d = s.datos
  const curso = d?.en_curso
  const ult = d?.ultima_ok
  const fallo = d?.ultima && d.ultima.estado === 'error' ? d.ultima : null
  useEffect(() => {
    if (compacto) return
    const f = (e) => {
      const t = e.detail
      if (t?.estado === 'ok') avisar('Datos actualizados. Las pantallas ya muestran la información nueva.')
      else if (t) avisar('La actualización se detuvo: ' + (t.error || 'error'), 'error')
    }
    window.addEventListener('fc:actualizacion-terminada', f)
    return () => window.removeEventListener('fc:actualizacion-terminada', f)
  }, [compacto, avisar])
  async function solicitar(forecast = false) {
    poner({ solicitando: true })
    try {
      const r = await api.actualizar(forecast)
      if (r.ya_en_curso) avisar('Ya hay una actualización en curso; te aviso cuando termine.')
      else avisar('Actualización solicitada. Puedes seguir trabajando.')
      await leer()
    } catch (e) { avisar(e.message, 'error') } finally { poner({ solicitando: false }) }
  }
  const permite = puede('planeacion', 'compras', 'director', 'gerente')
  if (compacto) {
    if (!d) return null
    return (
      <button type="button" className={'vt-act' + (curso ? ' is-curso' : '')} disabled={!permite || !!curso || s.solicitando} onClick={() => solicitar()}
        title={curso ? curso.paso || 'Actualizando' : ult ? `Última actualización: ${fechaHora(ult.fin)} (${ORIGEN[ult.origen] || ult.origen})` : 'Sin actualizaciones todavía'}>
        <span className="vt-act__punto" aria-hidden="true" />
        {curso ? 'Actualizando...' : ult ? `Datos ${cuando(ult.fin)}` : 'Actualizar datos'}
      </button>
    )
  }
  return (
    <section className={(plano ? "vt-plano " : "cl-card ") + "vt-actualizar"}>
      <div className="vt-grow">
        <h3 style={{ margin: 0 }}>Actualización de datos</h3>
        {!d ? <p className="cl-muted">Consultando...</p> : <>
          {curso ? <p role="status"><strong>{curso.paso || 'En cola'}</strong> · solicitada {curso.usuario ? `por ${curso.usuario}` : 'automáticamente'} a las {fechaHora(curso.inicio).split(',')[1]}. Puedes seguir trabajando; las pantallas se refrescan solas al terminar.</p>
            : <p>{ult ? <>Última actualización: <strong>{fechaHora(ult.fin)}</strong> ({ORIGEN[ult.origen] || ult.origen}{ult.usuario ? ` por ${ult.usuario}` : ''}, {ult.duracion_seg != null ? `${Math.max(1, Math.round(ult.duracion_seg / 60))} min` : ''}).</> : 'Todavía no hay actualizaciones registradas.'}</p>}
          {fallo && !curso && <p className="vt-nota">La última solicitud ({fechaHora(fallo.inicio)}) se detuvo: {fallo.error}</p>}
          <p className="cl-help">{d.automatica ? `Se actualiza sola todos los días a las ${d.hora} (hora del centro). Próxima: ${fechaHora(d.proxima)}.` : 'La actualización automática está apagada (ACTUALIZACION_AUTOMATICA=0).'} Trae ventas de los últimos 3 meses, stock, OC y stock de seguridad de Odoo, y revisa ventas atípicas. Del 1 al 3 de cada mes también calcula el forecast oficial.</p>
        </>}
      </div>
      {permite && <div className="vt-row">
        <button className="cl-btn cl-btn--primary" disabled={!d || !!curso || s.solicitando} onClick={() => solicitar(false)}>{curso ? 'Actualizando...' : 'Solicitar actualización'}</button>
        {puede('planeacion') && <button className="cl-btn" disabled={!d || !!curso || s.solicitando} onClick={() => solicitar(true)} title="Además recalcula el forecast como versión de trabajo (no cambia el oficial)">Actualizar y recalcular forecast</button>}
      </div>}
    </section>
  )
}
