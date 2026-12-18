import { Children, useState, useEffect, useCallback, useMemo, createContext, useContext } from 'react'
import { api } from './api.js'

export const num = (n, d = 1) => n == null ? '-' : new Intl.NumberFormat('es-MX', { maximumFractionDigits: d }).format(n)
export const pesos = (n) => n == null ? '-' : new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(n)
export const pesosCorto = (v) => v == null ? '-' : Math.abs(v) >= 1e6 ? '$' + (v / 1e6).toLocaleString('es-MX', { maximumFractionDigits: 1 }) + ' M' : pesos(v)
export const pct = (n) => n == null ? '-' : new Intl.NumberFormat('es-MX', { style: 'percent', maximumFractionDigits: 0 }).format(n)

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export const mesCorto = (p) => p ? `${MESES[parseInt(p.slice(5, 7), 10) - 1]} ${p.slice(2, 4)}` : ''
// Fechas siempre dd/mm/aaaa (hora de Mexico)
export function fechaMx(iso) {
  if (!iso) return '-'
  if (iso.length === 10) return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
  const d = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : iso + 'Z')
  return d.toLocaleString('es-MX', { timeZone: 'America/Mexico_City', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
export function hoyIso() {
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Mexico_City' }))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Semaforo de stock: siempre con palabras.
const POL = {
  quiebre: ['cl-badge--error', 'Quiebre: ordenar ya'], urge_anticipar: ['cl-badge--error', 'Urge anticipar'], critico: ['cl-badge--error', 'Crítico'],
  ordenar: ['cl-badge--pendiente', 'Ordenar'], ok: ['cl-badge--completado', 'OK'], sobreinventario: ['cl-badge--neutro', 'Sobreinventario'], sin_dato: ['cl-badge--neutro', 'Sin dato'],
}
export const ESTADOS_POLITICA = Object.fromEntries(Object.entries(POL).map(([k, v]) => [k, v[1]]))
export function EstadoPolitica({ valor }) {
  const [c, t] = POL[valor] || ['cl-badge--neutro', valor]
  return <span className={'cl-badge ' + c}>{t}</span>
}
const SEM = { sin_stock: ['cl-badge--error', 'Sin stock'], en_seguridad: ['cl-badge--error', 'En stock de seguridad'], reordenar: ['cl-badge--pendiente', 'Reordenar'], ok: ['cl-badge--completado', 'Bien'] }
export function Semaforo({ valor }) {
  const [c, t] = SEM[valor] || ['cl-badge--neutro', valor]
  return <span className={'cl-badge ' + c}>{t}</span>
}

export function descargarBlob(nombre, blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); URL.revokeObjectURL(a.href)
}
export function descargarCsv(nombre, columnas, filas) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const txt = [columnas.map(c => esc(c.t)).join(',')].concat(filas.map(f => columnas.map(c => esc(c.v ? c.v(f) : f[c.k])).join(','))).join('\r\n')
  descargarBlob(nombre, new Blob(['﻿' + txt], { type: 'text/csv;charset=utf-8' }))
}

const Ctx = createContext(() => {})
export const useToast = () => useContext(Ctx)
export function ToastProvider({ children }) {
  const [lista, setLista] = useState([])
  const avisar = useCallback((texto, tipo = 'ok') => {
    const id = Math.random()
    setLista(l => [...l, { id, texto, tipo }])
    setTimeout(() => setLista(l => l.filter(x => x.id !== id)), 5000)
  }, [])
  return (
    <Ctx.Provider value={avisar}>
      {children}
      <div className="cl-toasts" role="status" aria-live="polite">
        {lista.map(t => <div key={t.id} className="cl-toast"><strong className={t.tipo === 'ok' ? 'is-ok' : 'is-error'}>{t.tipo === 'ok' ? 'Listo' : 'Error'}</strong><span>{t.texto}</span></div>)}
      </div>
    </Ctx.Provider>
  )
}

export function Cargando() { return <div className="cl-empty"><div className="cl-skeleton" style={{ width: 180, margin: '0 auto' }} /></div> }
export function Vacio({ titulo, texto }) { return <div className="cl-empty"><h3>{titulo}</h3><p>{texto}</p></div> }
export function Fallo({ error, onReintentar }) {
  return <div className="cl-card vt-row" role="alert" style={{ alignItems: 'center' }}><p className="cl-error vt-grow">{error.message}</p>{onReintentar && <button type="button" className="cl-btn" onClick={onReintentar}>Reintentar</button>}</div>
}
export function ErroresCarga({ error }) {
  if (!error) return null
  return (
    <div className="cl-card" role="alert" style={{ borderColor: 'var(--danger)', marginTop: 12 }}>
      <p className="cl-error">{error.message}</p>
      {error.lista?.length > 0 && <ul style={{ margin: '8px 0 0 18px' }}>{error.lista.map((e, i) => <li key={i} className="cl-muted">{e}</li>)}</ul>}
    </div>
  )
}

// Rejilla responsive (Bootstrap): una columna en celular y tableta, dos en escritorio (abc: la primera mas ancha).
export function Rejilla({ children, abc = false }) {
  const hijos = Children.toArray(children).filter(Boolean)
  return (
    <div className="row g-3 mb-3">
      {hijos.map((h, i) => <div key={i} className={'col-12 ' + (abc ? (i === 0 ? 'col-xl-7' : 'col-xl-5') : 'col-xl-6')}>{h}</div>)}
    </div>
  )
}

export function useDatos(fn, deps, activo = true) {
  const [s, setS] = useState({ datos: null, error: null, cargando: true })
  const [n, setN] = useState(0)
  // al terminar una actualizacion de datos, todas las pantallas abiertas vuelven a leer
  useEffect(() => { const f = () => setN(x => x + 1); window.addEventListener('fc:datos-actualizados', f); return () => window.removeEventListener('fc:datos-actualizados', f) }, [])
  useEffect(() => {
    if (!activo) return
    let vivo = true
    setS(x => ({ ...x, error: null, cargando: true }))
    fn().then(d => vivo && setS({ datos: d, error: null, cargando: false })).catch(e => vivo && setS(x => ({ ...x, error: e, cargando: false })))
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n, activo])
  return { ...s, reintentar: () => setN(x => x + 1) }
}

export function useRetardo(v, ms = 400) {
  const [d, setD] = useState(v)
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t) }, [v, ms])
  return d
}

// Catalogo de canales (una vez por sesion)
let _canales = null
export function useCanales() {
  const [l, setL] = useState(_canales || [])
  useEffect(() => {
    if (_canales) return
    api.canales().then(d => { _canales = d.filter(c => c.activo).map(c => c.nombre); setL(_canales) }).catch(() => setL([]))
  }, [])
  return l
}
export const olvidarCanales = () => { _canales = null }

export function SelCanal({ id, etiqueta = 'Canal', valor, onChange, todos = true, requerido = false }) {
  const canales = useCanales()
  return (
    <div className="cl-field"><label htmlFor={id}>{etiqueta}</label>
      <select id={id} className="cl-input" value={valor} onChange={e => onChange(e.target.value)} required={requerido}>
        {todos ? <option value="">Todos los canales</option> : <option value="">Elige un canal</option>}
        {canales.map(c => <option key={c} value={c}>{c}</option>)}
      </select>
    </div>
  )
}

export function Segmentos({ opciones, valor, onChange, etiqueta }) {
  return (
    <div className="cl-segmented" role="group" aria-label={etiqueta}>
      {opciones.map(([k, n]) => <button key={k} type="button" aria-pressed={valor === k} onClick={() => onChange(k)}>{n}</button>)}
    </div>
  )
}

// Unidad de lectura (piezas o pesos): una sola preferencia para todas las pantallas
const CLAVE_UNIDAD = 'vt_unidad'
const leerUnidad = () => { try { return localStorage.getItem(CLAVE_UNIDAD) === 'pesos' ? 'pesos' : 'piezas' } catch { return 'piezas' } }
export function useUnidad() {
  const [u, setU] = useState(leerUnidad)
  useEffect(() => { const f = () => setU(leerUnidad()); window.addEventListener('vt-unidad', f); return () => window.removeEventListener('vt-unidad', f) }, [])
  const cambiar = (v) => { try { localStorage.setItem(CLAVE_UNIDAD, v) } catch { /* sin almacenamiento */ } window.dispatchEvent(new Event('vt-unidad')) }
  return [u, cambiar]
}
export function SelUnidad({ unidad, onChange }) {
  return <Segmentos etiqueta="Unidad" valor={unidad} onChange={onChange} opciones={[['piezas', 'Piezas'], ['pesos', 'Pesos']]} />
}

export function Pestanas({ opciones, valor, onChange }) {
  return (
    <div className="cl-tabs" role="tablist">
      {opciones.map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={valor === k} onClick={() => onChange(k)}>{n}</button>)}
    </div>
  )
}

// Ventana propia (sin confirm/alert del navegador)
export function Modal({ titulo, children, onCerrar, acciones, ancho }) {
  useEffect(() => {
    const f = (e) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [onCerrar])
  return (
    <div className="cl-scrim" onMouseDown={e => e.target === e.currentTarget && onCerrar()}>
      <div className="cl-modal" role="dialog" aria-modal="true" aria-label={titulo} style={ancho ? { width: `min(${ancho}px, 100%)` } : undefined}>
        <h2>{titulo}</h2>
        {children}
        <div className="cl-modal__actions">{acciones}</div>
      </div>
    </div>
  )
}

// Tabla con busqueda, orden por columna y "mostrar mas".
export function Tabla({ columnas, filas, buscar = true, vacio = 'Sin resultados.', tope = 50, etiqueta, placeholder = 'SKU, canal...', alClic }) {
  const [q, setQ] = useState('')
  const [orden, setOrden] = useState(null)
  const [limite, setLimite] = useState(tope)
  const valor = (c, f) => (c.v ? c.v(f) : f[c.k])
  const vista = useMemo(() => {
    const t = q.trim().toLowerCase()
    let l = t ? filas.filter(f => columnas.some(c => String(valor(c, f) ?? '').toLowerCase().includes(t))) : filas
    if (orden) {
      const c = columnas.find(x => x.k === orden.k)
      l = [...l].sort((x, y) => {
        const a = valor(c, x), b = valor(c, y)
        const r = typeof a === 'number' && typeof b === 'number' ? a - b : String(a ?? '').localeCompare(String(b ?? ''), 'es')
        return orden.desc ? -r : r
      })
    }
    return l
  }, [filas, q, orden, columnas]) // eslint-disable-line react-hooks/exhaustive-deps
  const alternar = (k) => setOrden(o => !o || o.k !== k ? { k, desc: false } : o.desc ? null : { k, desc: true })
  return (
    <div className="vt-stack" style={{ gap: 'var(--space-2)' }}>
      {buscar && filas.length > 8 && (
        <div className="cl-field" style={{ maxWidth: 320 }}>
          <label htmlFor={'bq' + (etiqueta || '')}>Buscar en la tabla</label>
          <input id={'bq' + (etiqueta || '')} className="cl-input" value={q} onChange={e => { setQ(e.target.value); setLimite(tope) }} placeholder={placeholder} />
        </div>
      )}
      {vista.length === 0 ? <p className="vt-nota">{vacio}</p> : (
        <div className="cl-tablewrap">
          <table className="cl-table">
            <thead><tr>{columnas.map(c => (
              <th key={c.k} className={c.num ? 'cl-num' : ''} aria-sort={orden?.k === c.k ? (orden.desc ? 'descending' : 'ascending') : 'none'}>
                {c.sinOrden ? c.t : <button type="button" className="vt-th" onClick={() => alternar(c.k)}>{c.t}{orden?.k === c.k ? (orden.desc ? ' (desc.)' : ' (asc.)') : ''}</button>}
              </th>))}</tr></thead>
            <tbody>{vista.slice(0, limite).map((f, i) => (
              <tr key={i} className={alClic ? 'vt-clic' : ''} onClick={alClic ? () => alClic(f) : undefined}>
                {columnas.map(c => <td key={c.k} className={(c.num ? 'cl-num ' : '') + (c.k === 'sku' || c.nw ? 'vt-nw' : '')}>{c.f ? c.f(f) : f[c.k]}</td>)}
              </tr>))}</tbody>
          </table>
        </div>
      )}
      <div className="vt-row">
        <span className="vt-nota">{vista.length} de {filas.length} registro{filas.length === 1 ? '' : 's'}</span>
        {vista.length > limite && <button type="button" className="cl-btn" onClick={() => setLimite(l => l + tope)}>Mostrar {Math.min(tope, vista.length - limite)} más</button>}
      </div>
    </div>
  )
}

// Grafica de historia + plan con rango p10-p90 (SVG simple)
export function GraficaSerie({ historia, plan, unidad = 'piezas' }) {
  const pz = unidad === 'piezas'
  const puntos = [...historia.map(h => ({ p: h.periodo, h: pz ? h.demanda : h.monto })), ...plan.map(x => ({ p: x.periodo, f: pz ? x.plan : x.monto, lo: pz ? x.p10 : x.monto_p10, hi: pz ? x.p90 : x.monto_p90 }))]
  if (!puntos.length) return null
  const W = 720, H = 220, M = { l: pz ? 44 : 64, r: 10, t: 10, b: 26 }
  const max = Math.max(1, ...puntos.map(x => Math.max(x.h || 0, x.f || 0, x.hi || 0)))
  const X = (i) => M.l + (i * (W - M.l - M.r)) / Math.max(1, puntos.length - 1)
  const Y = (v) => H - M.b - (v / max) * (H - M.t - M.b)
  const linea = (k) => puntos.map((x, i) => x[k] == null ? null : `${X(i)},${Y(x[k])}`).filter(Boolean).join(' ')
  const banda = puntos.map((x, i) => x.hi == null ? null : `${X(i)},${Y(x.hi)}`).filter(Boolean)
    .concat(puntos.map((x, i) => x.lo == null ? null : `${X(i)},${Y(x.lo)}`).filter(Boolean).reverse()).join(' ')
  const ticks = [0, 0.5, 1].map(t => Math.round(max * t))
  return (
    <div className="vt-chart-wrap">
      <div className="vt-leyenda"><span><span className="vt-sw" style={{ background: 'var(--chart-3)' }} />Demanda real</span><span><span className="vt-sw" style={{ background: 'var(--chart-1)' }} />Plan</span><span><span className="vt-sw" style={{ background: 'var(--accent-soft)' }} />Rango probable (p10 a p90)</span></div>
      <svg className="vt-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={pz ? 'Demanda histórica y plan en piezas' : 'Venta histórica y plan en pesos'}>
        {ticks.map(t => <g key={t}><line x1={M.l} x2={W - M.r} y1={Y(t)} y2={Y(t)} stroke="var(--border)" /><text x={M.l - 6} y={Y(t) + 3} textAnchor="end">{pz ? num(t, 0) : pesosCorto(t)}</text></g>)}
        {banda && <polygon points={banda} fill="var(--accent-soft)" />}
        <polyline points={linea('h')} fill="none" stroke="var(--chart-3)" strokeWidth="2" />
        <polyline points={linea('f')} fill="none" stroke="var(--chart-1)" strokeWidth="2" strokeDasharray="5 3" />
        {puntos.map((x, i) => i % 3 === 0 && <text key={x.p} x={X(i)} y={H - 8} textAnchor="middle">{mesCorto(x.p)}</text>)}
      </svg>
    </div>
  )
}

// Selector de archivo con la apariencia de CLER (el control nativo del navegador queda oculto)
let _idArchivo = 0
export function SubirArchivo({ etiqueta, onArchivo, cargando, aceptar = '.xlsx,.csv' }) {
  const [a, setA] = useState(null)
  const [id] = useState(() => 'archivo-' + (++_idArchivo))
  return (
    <div className="vt-archivo d-flex flex-wrap align-items-center gap-2">
      <input id={id} type="file" className="visually-hidden" accept={aceptar} onChange={e => setA(e.target.files[0] || null)} />
      <label htmlFor={id} className="cl-btn mb-0">Elegir archivo</label>
      <span className={'vt-archivo__nombre text-truncate' + (a ? '' : ' cl-muted')} title={a?.name}>{a ? a.name : 'Ningún archivo elegido'}</span>
      <button type="button" className="cl-btn" disabled={!a || cargando} onClick={() => onArchivo(a)}>{cargando ? 'Subiendo...' : etiqueta}</button>
    </div>
  )
}

// ---- Glosario: el mismo texto en los tooltips de la app y en la Guia ----
export const GLOSARIO = {
  ns_optimo: ['Nivel de servicio óptimo', 'Probabilidad de no quedarte sin pieza mientras llega la compra. Se calcula por SKU: sube cuando el margen es alto (quedarte sin pieza cuesta mucho) y baja cuando guardarla cuesta mucho.'],
  minimo: ['Mínimo (punto de reorden)', 'Demanda durante el tiempo de entrega + stock de seguridad. Si lo que tienes más lo que viene en camino baja de aquí, toca comprar.'],
  maximo: ['Máximo (nivel objetivo)', 'Hasta dónde se compra: demanda del tiempo de entrega más un periodo de revisión, más el stock de seguridad.'],
  rentabilidad: ['Rentabilidad del inventario', 'Margen que deja el SKU en un año entre lo que cuesta tenerlo guardado. Menos de 1× significa que guardarlo se come su margen.'],
  moq: ['MOQ', 'Cantidad mínima que acepta el proveedor por pedido. Si se necesita menos, se compra el mínimo y la diferencia se marca como sobrecompra.'],
  posicion: ['Posición de inventario', 'Lo disponible hoy más lo que viene en camino.'],
  forecast: ['Forecast', 'Pronóstico estadístico calculado con la historia de ventas (más ventas perdidas). No incluye ajustes comerciales.'],
  plan: ['Plan de demanda', 'El forecast más los ajustes comerciales aprobados. Es lo que se entrega a Compras.'],
  p50: ['p50', 'Valor central del pronóstico: la mitad de las veces la demanda real queda arriba y la mitad abajo.'],
  rango: ['Rango probable (p10 a p90)', 'En 8 de cada 10 meses la demanda real debería caer dentro de este rango. Si el rango es ancho, la demanda es difícil de predecir.'],
  wape: ['Error (WAPE)', 'Diferencia absoluta entre forecast y real, dividida entre lo real. 20 % quiere decir que el forecast se equivocó por 20 piezas de cada 100 vendidas.'],
  sesgo: ['Sesgo', 'Si es positivo, el forecast pronostica de más de forma sistemática; si es negativo, de menos. Lo ideal es cerca de 0.'],
  abc: ['Clase ABC', 'Por valor vendido en 12 meses. A: los SKU que suman el 80 % del monto; B: el siguiente 15 %; C: el último 5 %.'],
  xyz: ['Clase XYZ', 'Por estabilidad de la demanda. X: estable; Y: variable; Z: errática o intermitente.'],
  ss: ['Stock de seguridad', 'Inventario mínimo que se resguarda contra imprevistos. Se define en el sistema origen (Odoo, SAP o Retail ONE); aquí solo se lee.'],
  reorden: ['Punto de reorden', 'Stock de seguridad más la demanda esperada durante el tiempo de entrega. Si el disponible baja de aquí, hay que comprar.'],
  cobertura: ['Cobertura', 'Cuántos meses alcanza el stock disponible con la demanda mensual del plan.'],
  disponible: ['Disponible', 'Stock físico menos lo reservado para pedidos ya comprometidos.'],
  atipica: ['Venta atípica', 'Venta que se sale mucho de lo normal del SKU en ese canal. Se revisa para decidir si cuenta en la historia.'],
  perdida: ['Venta perdida', 'Demanda que no se vendió por falta de stock. Se suma a la historia para no subestimar lo que se agotó.'],
  backorder: ['Backorder', 'Venta comprometida que se surtirá después porque no había stock.'],
  oficial: ['Forecast oficial', 'La versión del forecast con la que se compromete el mes; contra ella se mide la precisión. Es la primera calculada después de cerrar el mes.'],
  ss_sugerido: ['Stock de seguridad sugerido', 'Nivel de servicio de la clase (A 97 %, B 95 %, C 90 %) x variación mensual de la demanda x raíz del tiempo de entrega. Sirve para revisar el de Odoo.'],
  margen: ['Matriz margen-rotación', 'Cruza cuántas piezas se venden en 12 meses contra el margen sobre costo. También se conoce como matriz de rentabilidad (o ingeniería de menú). Divide los productos en Estrellas, Volumen, Joyas y Por revisar.'],
  estrella: ['Producto estrella', 'Muchas ventas y mucho margen. No debe faltar: tiene prioridad en las alertas de stock y en las compras urgentes.'],
  urgente: ['Compra urgente', 'Lo que falta para completar el stock de seguridad (stock de seguridad menos disponible y en camino).'],
}

export function Termino({ id, children }) {
  const [ver, setVer] = useState(false)
  const g = GLOSARIO[id]
  if (!g) return children
  return (
    <button type="button" className="vt-termino" aria-expanded={ver} onClick={() => setVer(v => !v)} onBlur={() => setVer(false)}
      onMouseEnter={() => setVer(true)} onMouseLeave={() => setVer(false)}>
      {children || g[0]}
      {ver && <span className="vt-pop" role="tooltip"><strong>{g[0]}.</strong> {g[1]}</span>}
    </button>
  )
}

export function Encabezado({ titulo, sub, children }) {
  return (
    <div className="vt-pagehead">
      <div className="vt-grow"><h1>{titulo}</h1>{sub && <p className="vt-sub">{sub}</p>}</div>
      {children && <div className="vt-acciones no-print">{children}</div>}
    </div>
  )
}
