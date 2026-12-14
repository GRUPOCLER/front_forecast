// Stock proyectado: existencia + OC en camino - ventas pronosticadas, con tres escenarios y fecha para reabastecer.
import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from './api.js'
import { Lineas, BarrasH, Grafica, TablaSimple } from './charts.jsx'
import ClerbotComenta from './ClerbotComenta.jsx'
import { useDatos, useRetardo, Cargando, Fallo, Tabla, SelCanal, Segmentos, Encabezado, num, fechaMx, mesCorto } from './ui.jsx'

const ESTADOS = {
  agota: ['cl-badge--error', 'Se agota'], ordenar_ya: ['cl-badge--error', 'Ordenar ya'],
  ordenar_pronto: ['cl-badge--pendiente', 'Ordenar pronto'], ok: ['cl-badge--completado', 'Sin riesgo en el horizonte'],
}
function Estado({ v }) { const [c, t] = ESTADOS[v] || ESTADOS.ok; return <span className={'cl-badge ' + c}>{t}</span> }
const F = (iso) => iso ? fechaMx(iso) : '—'

function Hito({ etiqueta, iso, nota, malo }) {
  return <div className="cl-kpi"><div className="cl-kpi__label">{etiqueta}</div>
    <div className="cl-kpi__value" style={malo && iso ? { color: 'var(--danger, #b3261e)' } : undefined}>{F(iso)}</div>{nota && <div className="cl-kpi__note">{nota}</div>}</div>
}

function Sugerencia({ sku, factor, canal, meses }) {
  const [r, setR] = useState(null), [cargando, setCargando] = useState(false), [error, setError] = useState('')
  useEffect(() => { setR(null); setError('') }, [sku, factor, canal, meses])
  const pedir = async () => {
    setCargando(true); setError('')
    try { setR(await api.sugerirProyeccion({ sku, factor, canal_factor: factor === 1 ? '' : canal, meses })) }
    catch (e) { setError(e.message || 'No se pudo consultar a CLERbot') } finally { setCargando(false) }
  }
  const lineas = (r?.texto || '').split('\n').map(l => l.trim()).filter(Boolean)
  return (
    <div className="cl-card" aria-live="polite">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <strong>CLERbot sugiere:</strong>
        <button className="cl-btn" onClick={pedir} disabled={cargando}>{cargando ? 'Pensando…' : r ? 'Volver a consultar' : 'Pedir sugerencia'}</button>
      </div>
      {!r && !error && !cargando && <p className="vt-nota">CLERbot interpreta esta proyección (no recalcula nada) y sugiere qué hacer y para cuándo.</p>}
      {error && <p role="alert" style={{ color: 'var(--danger, #b3261e)' }}>{error}</p>}
      {r && <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>{lineas.map((l, i) => <li key={i}>{l.replace(/^[-•*]\s*/, '')}</li>)}</ul>}
      {r && <p className="vt-nota">Sugerencia generada por IA a partir de estas cifras; revísala antes de actuar.</p>}
    </div>
  )
}

function Detalle({ sku, factor, canal, meses }) {
  const d = useDatos(() => api.proyeccion({ sku, factor: factor === 1 ? '' : factor, canal_factor: factor === 1 ? '' : canal, meses }), [sku, factor, canal, meses])
  if (d.cargando) return <Cargando />
  if (d.error) return <Fallo error={d.error} onReintentar={d.recargar} />
  const x = d.datos
  if (!x || x.sin_datos) return <p className="cl-card">Este SKU no tiene existencia ni pronóstico para proyectar.</p>
  if (x.sin_pronostico) return <p className="cl-card">Este SKU no tiene pronóstico vigente; sin demanda no se puede proyectar el stock.</p>
  const E = x.escenarios, h = E.esperado.hitos, ha = E.alto.hitos
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="cl-kpis">
        <Hito etiqueta="Hoy hay" iso={null} nota={`${num(x.stock_hoy, 0)} pzas · en camino ${num(x.en_camino, 0)}${x.en_camino_cotizado ? ` (${num(x.en_camino_cotizado, 0)} en cotización)` : ''}`} />
        <Hito etiqueta={`Llega a stock de seguridad (${num(x.stock_seguridad, 0)})`} iso={h.seguridad} nota={`Escenario alto: ${F(ha.seguridad)}`} malo />
        <Hito etiqueta="Se queda en cero" iso={h.cero} nota={`Escenario alto: ${F(ha.cero)}`} malo />
        <Hito etiqueta={h.ordenar_ya ? 'Ordenar: YA' : 'Ordenar a más tardar'} iso={h.ordenar} nota={h.llegada_orden ? `Si ordenas ese día llega ~${F(h.llegada_orden)} (entrega ${num(x.lead_time_meses, 1)} meses)` : 'Sin necesidad de ordenar en el horizonte'} malo={h.ordenar_ya} />
      </div>
      {(x.factor !== 1) && <p className="cl-card" role="status"><strong>Simulación:</strong> demanda al {Math.round(x.factor * 100)} %{x.canal_factor ? ` solo en ${x.canal_factor}` : ' en todos los canales'}. No se guarda nada.</p>}
      <Sugerencia sku={sku} factor={factor} canal={canal} meses={meses} />
      <Grafica titulo="Stock proyectado" subtitulo="Existencia de hoy + OC en camino − ventas pronosticadas. Bajo = demanda p10, alto = demanda p90."
        tabla={<TablaSimple columnas={[{ k: 'periodo', t: 'Mes', f: r => mesCorto(r.periodo) }, { k: 'demanda', t: 'Demanda', num: true }, { k: 'llegada', t: 'Llega OC', num: true }, { k: 'stock', t: 'Stock final', num: true }, { k: 'faltante', t: 'Faltante', num: true }]} filas={E.esperado.serie} />}>
        <Lineas periodos={x.periodos} referencia={x.stock_seguridad || null}
          series={[{ nombre: 'Esperado', valores: E.esperado.serie.map(s => s.stock) },
            { nombre: 'Demanda alta', valores: E.alto.serie.map(s => s.stock), color: 'var(--serie-3)' },
            { nombre: 'Demanda baja', valores: E.bajo.serie.map(s => s.stock), color: 'var(--serie-2)' }]} />
      </Grafica>
      {!!x.canales.length && <Grafica titulo="Quién consume el stock" subtitulo="Demanda de los próximos meses por canal (área). Elige un canal arriba para simular un escenario en esa área.">
        <BarrasH filas={x.canales.slice(0, 10).map(c => ({ nombre: c.canal, valor: c.demanda_12m, detalle: `${Math.round(c.porcentaje * 100)} %` }))} />
      </Grafica>}
      {E.esperado.faltante_total > 0 && <p className="cl-card" role="alert">Sin nuevas órdenes, la venta que no podrías atender en el horizonte (escenario esperado) es de {num(E.esperado.faltante_total, 0)} piezas.</p>}
    </div>
  )
}

export default function Proyeccion() {
  const [sp, setSp] = useSearchParams()
  const [texto, setTexto] = useState('')
  const [estado, setEstado] = useState('')
  const [factor, setFactor] = useState('100')
  const [canal, setCanal] = useState('')
  const [meses, setMeses] = useState(12)
  const t = useRetardo(texto), fd = useRetardo(factor)
  const f = Math.max(0, Number(fd) || 0) / 100
  const sku = sp.get('sku') || ''
  const elegir = (s) => { const n = new URLSearchParams(sp); s ? n.set('sku', s) : n.delete('sku'); setSp(n, { replace: true }) }
  const d = useDatos(() => api.proyeccionResumen({ texto: t, estado, factor: f === 1 ? '' : f, canal_factor: f === 1 ? '' : canal }), [t, estado, f, canal])
  const r = d.datos, c = r?.conteo || {}
  const col = [
    { k: 'estado', t: 'Situación', v: x => ESTADOS[x.estado][1], f: x => <Estado v={x.estado} /> },
    { k: 'sku', t: 'SKU' }, { k: 'descripcion', t: 'Descripción' },
    { k: 'stock_hoy', t: 'Hoy', num: true, f: x => num(x.stock_hoy, 0) },
    { k: 'en_camino', t: 'En camino', num: true, f: x => num(x.en_camino, 0) + (x.en_camino_cotizado ? ' *' : '') },
    { k: 'demanda_mensual', t: 'Venta/mes', num: true, f: x => num(x.demanda_mensual, 0) },
    { k: 'seg', t: 'Toca seguridad', v: x => x.esperado.seguridad || '', f: x => F(x.esperado.seguridad) },
    { k: 'ord', t: 'Ordenar a más tardar', v: x => x.esperado.ordenar || '', f: x => <strong>{x.esperado.ordenar_ya ? 'YA' : F(x.esperado.ordenar)}</strong> },
    { k: 'ordA', t: 'Si la demanda sube', v: x => x.alto.ordenar || '', f: x => x.alto.ordenar_ya ? 'YA' : F(x.alto.ordenar) },
    { k: 'ordB', t: 'Si baja', v: x => x.bajo.ordenar || '', f: x => F(x.bajo.ordenar) },
  ]
  return (
    <div>
      <Encabezado titulo="Stock proyectado" sub="Cómo queda tu stock si se vende lo pronosticado, y cuándo conviene reabastecer. Solo lectura: no se escribe nada en Odoo." />
      <div className="cl-filters">
        <div className="cl-field"><label htmlFor="pt">SKU</label><input id="pt" className="cl-input" value={texto} onChange={e => setTexto(e.target.value)} placeholder="Parte del SKU" /></div>
        <div className="cl-field"><label>Situación</label>
          <Segmentos etiqueta="Situación" valor={estado} onChange={setEstado} opciones={[['', 'Todos'], ['agota', 'Se agota'], ['ordenar_ya', 'Ordenar ya'], ['ordenar_pronto', 'Ordenar pronto'], ['ok', 'Sin riesgo']]} /></div>
        <SelCanal id="pc" etiqueta="Área (canal) a simular" valor={canal} onChange={setCanal} />
        <div className="cl-field"><label htmlFor="pf">Demanda de esa área (%)</label><input id="pf" type="number" min="0" max="500" step="5" className="cl-input" value={factor} onChange={e => setFactor(e.target.value)} /></div>
        <div className="cl-field"><label htmlFor="pm">Horizonte</label><select id="pm" className="cl-input" value={meses} onChange={e => setMeses(Number(e.target.value))}>{[6, 12, 18, 24].map(m => <option key={m} value={m}>{m} meses</option>)}</select></div>
      </div>
      {f !== 1 && <p className="cl-card" role="status"><strong>Escenario:</strong> demanda al {Math.round(f * 100)} %{canal ? ` solo en ${canal}` : ' en todos los canales'}. Las fechas de la tabla y del detalle ya lo consideran.</p>}
      <ClerbotComenta pantalla="proyeccion" factor={f} canal={canal} />
      {d.cargando && <Cargando />}
      {d.error && <Fallo error={d.error} onReintentar={d.recargar} />}
      {r && <>
        <div className="cl-kpis">
          <div className="cl-kpi"><div className="cl-kpi__label">Se agotan</div><div className="cl-kpi__value">{num(c.agota || 0, 0)}</div><div className="cl-kpi__note">Llegan a cero en el horizonte</div></div>
          <div className="cl-kpi"><div className="cl-kpi__label">Ordenar ya</div><div className="cl-kpi__value">{num(c.ordenar_ya || 0, 0)}</div><div className="cl-kpi__note">Ya pasaron su fecha de reorden</div></div>
          <div className="cl-kpi"><div className="cl-kpi__label">Ordenar pronto</div><div className="cl-kpi__value">{num(c.ordenar_pronto || 0, 0)}</div><div className="cl-kpi__note">Tocan ordenar dentro del horizonte</div></div>
          <div className="cl-kpi"><div className="cl-kpi__label">Sin riesgo</div><div className="cl-kpi__value">{num(c.ok || 0, 0)}</div></div>
        </div>
        <Tabla columnas={col} filas={r.filas} alClic={x => elegir(x.sku)} etiqueta="Calendario de reabasto" />
        {r.total_filas > r.filas.length && <p className="vt-nota">Se muestran {r.filas.length} de {r.total_filas}. Filtra por SKU o situación para ver el resto.</p>}
      </>}
      {sku && <section style={{ marginTop: 20 }} aria-label={'Detalle ' + sku}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2>{sku}</h2><button className="cl-btn" onClick={() => elegir('')}>Cerrar</button></div>
        <Detalle sku={sku} factor={f} canal={canal} meses={meses} />
      </section>}
    </div>
  )
}
