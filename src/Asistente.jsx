import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from './api.js'
import { useDatos, pesos, Encabezado } from './ui.jsx'
import { useChat, enviarPregunta, fijarBorrador, nuevaConversacion, cerrarAsistente, abrirAsistente } from './chat.js'

// Sugerencias segun la pantalla: el asistente siempre arranca con algo util de lo que el usuario esta viendo.
const SUGERENCIAS = {
  tablero: ['¿Qué es lo más urgente hoy y por qué?', '¿Qué estrellas están en riesgo de quedarse sin stock?'],
  forecast: ['¿Por qué el forecast de este producto sube o baja en los próximos meses?', '¿Qué productos tienen temporada más marcada?'],
  compras: ['¿Qué SKU están en quiebre o crítico y cuánto hay que comprar?', '¿Dónde tenemos sobreinventario y cuánto dinero está detenido?'],
  reportes: ['¿Qué tan preciso fue el forecast el último mes y en qué canal fallamos más?', '¿Qué joyas conviene cuidar?'],
  seguimiento: ['¿Qué clientes hicieron compras atípicas y con qué vendedor?', '¿Qué ventas atípicas faltan por revisar y cuáles no se avisaron?'],
  general: ['¿Qué SKU están en quiebre o crítico y cuánto hay que comprar?', '¿Qué clientes hicieron compras atípicas este trimestre?', '¿Qué pasa con la compra si la demanda de Mayoreo sube 20 %?'],
}
const NOMBRES = { tablero: 'Tablero', forecast: 'Forecast', compras: 'Compras', reportes: 'Reportes', seguimiento: 'Seguimiento', cargas: 'Cargas', admin: 'Administración', guia: 'Cómo funciona', asistente: 'Asistente' }

export function usePantalla() {
  const loc = useLocation()
  const clave = loc.pathname.split('/')[1] || 'tablero'
  const sp = new URLSearchParams(loc.search)
  return { clave, pantalla: NOMBRES[clave] || clave, pestana: sp.get('tab') || sp.get('vista') || '' }
}

// Markdown minimo: negritas y tablas
const negritas = (t) => t.split(/(\*\*[^*]+\*\*)/).map((p, j) => p.startsWith('**') && p.endsWith('**') ? <strong key={j}>{p.slice(2, -2)}</strong> : p)
function Texto({ t }) {
  const grupos = []
  for (const l of t.split('\n')) {
    const tabla = l.trim().startsWith('|')
    const ult = grupos[grupos.length - 1]
    if (ult && ult.tabla === tabla) ult.lineas.push(l); else grupos.push({ tabla, lineas: [l] })
  }
  return grupos.map((g, i) => {
    if (!g.tabla) return <span key={i}>{g.lineas.map((l, j) => <span key={j}>{negritas(l)}{j < g.lineas.length - 1 ? '\n' : ''}</span>)}{'\n'}</span>
    const filas = g.lineas.filter(l => !/^\|[\s:|-]+\|?$/.test(l.trim())).map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()))
    return <div key={i} className="vt-chat__tabla"><table><thead><tr>{filas[0].map((c, j) => <th key={j}>{negritas(c)}</th>)}</tr></thead><tbody>{filas.slice(1).map((f, k) => <tr key={k}>{f.map((c, j) => <td key={j}>{negritas(c)}</td>)}</tr>)}</tbody></table></div>
  })
}

// Conversacion (se usa en la pantalla completa y en el panel flotante).
export function Conversacion({ compacto = false, configurado = true }) {
  const c = useChat()
  const { clave, pantalla, pestana } = usePantalla()
  const fin = useRef(null)
  const area = useRef(null)
  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }) }, [c.mensajes.length, c.pensando])
  useEffect(() => { if (compacto) area.current?.focus() }, [compacto, c.abierto])
  const enviar = (t) => enviarPregunta(t ?? c.borrador, { pantalla, pestana })
  const sug = SUGERENCIAS[clave] || SUGERENCIAS.general
  return (
    <div className={'vt-conv' + (compacto ? ' vt-conv--compacta' : '')}>
      <div className="vt-chat" aria-live="polite">
        {c.mensajes.length === 0 && <div className="vt-sugerencias">
          <p className="cl-muted">Pregunta en lenguaje normal. Responde solo con los datos de esta plataforma.</p>
          {sug.map(s => <button key={s} type="button" className="cl-btn vt-sug" onClick={() => enviar(s)}>{s}</button>)}
        </div>}
        {c.mensajes.map((m, i) => (
          <div key={i} className={'vt-msg ' + (m.rol === 'usuario' ? 'vt-msg--yo' : 'vt-msg--ia')}>
            {m.rol === 'usuario' ? m.texto : <Texto t={m.texto} />}
            {m.acciones?.length > 0 && <div className="vt-acc">Consultó: {m.acciones.map(a => a.herramienta.replace(/_/g, ' ')).join(', ')}</div>}
          </div>
        ))}
        {c.pensando && <div className="vt-msg vt-msg--ia"><span className="cl-muted">Consultando los datos...</span></div>}
        <div ref={fin} />
      </div>
      {(c.contexto.sku || pantalla) && <p className="vt-contexto">Viendo: {pantalla}{pestana ? ` · ${pestana}` : ''}{c.contexto.sku ? ` · SKU ${c.contexto.sku}` : ''}{c.contexto.canal ? ` · ${c.contexto.canal}` : ''}</p>}
      <form className="vt-chat__form" onSubmit={ev => { ev.preventDefault(); enviar() }}>
        <label htmlFor={compacto ? 'pqf' : 'pq'} className="vt-sr">Tu pregunta o los acuerdos de la reunión</label>
        <textarea ref={area} id={compacto ? 'pqf' : 'pq'} className="cl-input" rows={compacto ? 2 : 3} value={c.borrador} placeholder="Tu pregunta o los acuerdos de la reunión"
          onChange={ev => fijarBorrador(ev.target.value)}
          onKeyDown={ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); enviar() } }} />
        <button className="cl-btn cl-btn--primary" disabled={c.pensando || !c.borrador.trim() || !configurado}>Enviar</button>
      </form>
    </div>
  )
}

// Panel flotante: disponible en todas las pantallas.
export function AsistenteFlotante() {
  const c = useChat()
  const { clave } = usePantalla()
  const est = useDatos(() => api.iaEstado(), [])
  useEffect(() => {
    if (!c.abierto) return
    const esc = (e) => { if (e.key === 'Escape') cerrarAsistente() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [c.abierto])
  if (clave === 'asistente') return null
  const conf = est.datos ? est.datos.configurado : true
  return (
    <>
      {!c.abierto && <button type="button" className="vt-fab no-print" onClick={() => abrirAsistente()} aria-label="Abrir el asistente del forecast">
        <span aria-hidden="true" className="vt-fab__icono">?</span><span className="d-none d-sm-inline">Asistente</span>
      </button>}
      {c.abierto && <aside className="vt-panel no-print" role="dialog" aria-modal="false" aria-label="Asistente del forecast">
        <header className="vt-panel__head">
          <div className="vt-grow"><strong>Asistente del forecast</strong>
            {est.datos && <span className="cl-help">{conf ? `${pesos(est.datos.gastado_mxn)} usados de ${pesos(est.datos.presupuesto_mxn)} este mes` : 'Aún no está configurado'}</span>}</div>
          {c.mensajes.length > 0 && <button type="button" className="cl-btn cl-btn--ghost" onClick={nuevaConversacion}>Nueva</button>}
          <Link to="/asistente" className="cl-btn cl-btn--ghost" onClick={cerrarAsistente}>Ampliar</Link>
          <button type="button" className="cl-btn cl-btn--ghost" onClick={cerrarAsistente} aria-label="Cerrar el asistente">Cerrar</button>
        </header>
        <Conversacion compacto configurado={conf} />
      </aside>}
    </>
  )

}

export default function Asistente() {
  const est = useDatos(() => api.iaEstado(), [])
  const c = useChat()
  const e = est.datos
  useEffect(() => { if (!c.pensando) est.reintentar() }, [c.pensando]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="vt-stack">
      <Encabezado titulo="Asistente del forecast" sub={`Responde solo sobre el forecast, el plan, el stock, las compras y los clientes y vendedores con compras atípicas, con los datos de esta plataforma. También está disponible en todas las pantallas con el botón "Asistente". Puede proponer ajustes, pero quedan pendientes hasta que Planeación o un director los aprueben.${e ? (e.configurado ? ` Presupuesto del mes: ${pesos(e.gastado_mxn)} usados de ${pesos(e.presupuesto_mxn)}.` : ' Aún no está configurado.') : ''}`}>
        {c.mensajes.length > 0 && <button className="cl-btn" onClick={nuevaConversacion}>Nueva conversación</button>}
      </Encabezado>
      <section className="cl-card"><Conversacion configurado={e ? e.configurado : true} /></section>
    </div>
  )
}
