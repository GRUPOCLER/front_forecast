import { useEffect, useRef, useState } from 'react'
import { api } from './api.js'
import { useDatos, pesos } from './ui.jsx'

const SUGERENCIAS = ['¿Qué SKU están en stock de seguridad y cuánto hay que pedir urgente?', '¿Qué ventas atípicas faltan por revisar y cuáles no se avisaron?', '¿Qué pasa con la compra si la demanda de Mayoreo sube 20 %?']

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
    return <table key={i}><thead><tr>{filas[0].map((c, j) => <th key={j}>{negritas(c)}</th>)}</tr></thead><tbody>{filas.slice(1).map((f, k) => <tr key={k}>{f.map((c, j) => <td key={j}>{negritas(c)}</td>)}</tr>)}</tbody></table>
  })
}

export default function Asistente() {
  const est = useDatos(() => api.iaEstado(), [])
  const [mensajes, setMensajes] = useState(() => { try { return JSON.parse(sessionStorage.getItem('fc.chat')) || [] } catch { return [] } })
  const [texto, setTexto] = useState('')
  const [pensando, setPensando] = useState(false)
  const fin = useRef(null)
  useEffect(() => { try { sessionStorage.setItem('fc.chat', JSON.stringify(mensajes.slice(-30))) } catch { /* modo privado */ } fin.current?.scrollIntoView({ block: 'end' }) }, [mensajes])
  async function enviar(t) {
    const pregunta = (t ?? texto).trim()
    if (!pregunta || pensando) return
    const nueva = [...mensajes, { rol: 'usuario', texto: pregunta }]
    setMensajes(nueva); setTexto(''); setPensando(true)
    try {
      const r = await api.iaChat(nueva)
      setMensajes([...nueva, { rol: 'asistente', texto: r.texto, acciones: r.acciones }])
      est.reintentar()
    } catch (e) {
      setMensajes([...nueva, { rol: 'asistente', texto: 'No se pudo responder: ' + e.message, error: true }])
    } finally { setPensando(false) }
  }
  const e = est.datos
  return (
    <div className="vt-stack">
      <div className="cl-pagehead"><h1>Asistente del forecast</h1>
        {e && <span className="cl-muted">{e.configurado ? `Presupuesto del mes: ${pesos(e.gastado_mxn)} usados de ${pesos(e.presupuesto_mxn)}` : 'No configurado'}</span>}
        {mensajes.length > 0 && <button className="cl-btn" onClick={() => setMensajes([])}>Nueva conversación</button>}
      </div>
      <p className="vt-nota">Solo responde sobre el forecast, el plan, el stock y las compras, con los datos de esta plataforma. Puede proponer ajustes, pero quedan pendientes hasta que Planeación o un director los aprueben.</p>
      <section className="cl-card">
        <div className="vt-chat" aria-live="polite">
          {mensajes.length === 0 && <div className="vt-row">{SUGERENCIAS.map(s => <button key={s} className="cl-btn" onClick={() => enviar(s)}>{s}</button>)}</div>}
          {mensajes.map((m, i) => (
            <div key={i} className={'vt-msg ' + (m.rol === 'usuario' ? 'vt-msg--yo' : 'vt-msg--ia')}>
              {m.rol === 'usuario' ? m.texto : <Texto t={m.texto} />}
              {m.acciones?.length > 0 && <div className="vt-acc">Consultó: {m.acciones.map(a => a.herramienta.replace(/_/g, ' ')).join(', ')}</div>}
            </div>
          ))}
          {pensando && <div className="vt-msg vt-msg--ia"><span className="cl-muted">Consultando los datos...</span></div>}
          <div ref={fin} />
        </div>
        <form className="vt-row" style={{ marginTop: 12 }} onSubmit={ev => { ev.preventDefault(); enviar() }}>
          <div className="cl-field vt-grow"><label htmlFor="pq">Tu pregunta o los acuerdos de la reunión</label>
            <textarea id="pq" className="cl-input" rows={3} value={texto} onChange={ev => setTexto(ev.target.value)}
              onKeyDown={ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); enviar() } }} /></div>
          <button className="cl-btn cl-btn--primary" disabled={pensando || !texto.trim() || (e && !e.configurado)}>Enviar</button>
        </form>
      </section>
    </div>
  )
}
