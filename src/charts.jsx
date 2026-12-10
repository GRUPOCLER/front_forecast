// Graficas propias en SVG (sin dependencias). Reglas: colores categoricos en orden fijo y validados
// (claro y oscuro), barras <= 24px con punta redondeada, separacion de 2px entre segmentos, lineas de 2px,
// tooltip al pasar el cursor, leyenda con 2+ series y siempre una vista de tabla.
import { useMemo, useRef, useState } from 'react'
import { num, mesCorto } from './ui.jsx'

export const SERIES = ['var(--serie-1)', 'var(--serie-2)', 'var(--serie-3)', 'var(--serie-4)', 'var(--serie-5)', 'var(--serie-6)', 'var(--serie-7)']
export const OTROS = 'var(--serie-otros)'

const compacto = (n) => {
  const a = Math.abs(n)
  if (a >= 1e6) return (n / 1e6).toLocaleString('es-MX', { maximumFractionDigits: 1 }) + ' M'
  if (a >= 1e4) return (n / 1e3).toLocaleString('es-MX', { maximumFractionDigits: 0 }) + ' mil'
  return num(n, 0)
}
function ticksLimpios(max) {
  if (max <= 0) return [0, 1]
  const paso0 = max / 4, mag = 10 ** Math.floor(Math.log10(paso0))
  const paso = [1, 2, 2.5, 5, 10].map(m => m * mag).find(p => p >= paso0)
  const out = []
  for (let v = 0; v <= max + paso * 0.001; v += paso) out.push(v)
  if (out[out.length - 1] < max) out.push(out[out.length - 1] + paso)
  return out
}

function Tip({ tip }) {
  if (!tip) return null
  return (
    <div className="vz-tip" style={{ left: tip.x, top: tip.y }} role="status">
      <strong>{tip.titulo}</strong>
      {tip.filas.map((f, i) => <div key={i} className="vz-tip__fila">{f.color && <span className="vz-sw" style={{ background: f.color }} />}<span className="vt-grow">{f.nombre}</span><b>{f.valor}</b></div>)}
    </div>
  )
}

function useTip() {
  const ref = useRef(null)
  const [tip, setTip] = useState(null)
  const mostrar = (e, titulo, filas) => {
    const r = ref.current.getBoundingClientRect()
    const x = Math.min(e.clientX - r.left + 14, r.width - 220)
    setTip({ x: Math.max(0, x), y: e.clientY - r.top + 12, titulo, filas })
  }
  return { ref, tip, mostrar, ocultar: () => setTip(null) }
}

export function Leyenda({ items }) {
  if (items.length < 2) return null
  return <div className="vt-leyenda" role="list">{items.map(i => <span key={i.nombre} role="listitem"><span className={'vz-sw' + (i.linea ? ' vz-sw--linea' : '')} style={{ background: i.color, borderColor: i.color }} />{i.nombre}</span>)}</div>
}

// Marco comun: titulo, subtitulo, ayuda de lectura y vista de tabla.
export function Grafica({ titulo, subtitulo, ayuda, tabla, children, acciones }) {
  const [verTabla, setVerTabla] = useState(false)
  const [verAyuda, setVerAyuda] = useState(false)
  return (
    <section className="cl-card vz-card">
      <header className="vz-head">
        <div className="vt-grow"><h3>{titulo}</h3>{subtitulo && <p className="cl-muted">{subtitulo}</p>}</div>
        <div className="vt-acciones no-print">
          {acciones}
          {ayuda && <button type="button" className="cl-btn cl-btn--ghost" aria-expanded={verAyuda} onClick={() => setVerAyuda(v => !v)}>Cómo leerla</button>}
          {tabla && <button type="button" className="cl-btn cl-btn--ghost" aria-pressed={verTabla} onClick={() => setVerTabla(v => !v)}>{verTabla ? 'Ver gráfica' : 'Ver tabla'}</button>}
        </div>
      </header>
      {verAyuda && <div className="vz-ayuda">{ayuda}</div>}
      {verTabla && tabla ? tabla : children}
    </section>
  )
}

export function TablaSimple({ columnas, filas }) {
  return (
    <div className="cl-tablewrap"><table className="cl-table">
      <thead><tr>{columnas.map(c => <th key={c.k} className={c.num ? 'cl-num' : ''}>{c.t}</th>)}</tr></thead>
      <tbody>{filas.map((f, i) => <tr key={i}>{columnas.map(c => <td key={c.k} className={c.num ? 'cl-num' : ''}>{c.f ? c.f(f) : f[c.k]}</td>)}</tr>)}</tbody>
    </table></div>
  )
}

// Columnas apiladas por mes. datos: [{periodo, [serie]: valor}]. corte: indice donde empieza el pronostico.
export function Columnas({ datos, series, formato = num, corte = null, alto = 260, etiquetaCorte = 'Plan' }) {
  const { ref, tip, mostrar, ocultar } = useTip()
  const W = 760, H = alto, M = { l: 52, r: 12, t: 18, b: 28 }
  const totales = datos.map(d => series.reduce((s, k) => s + (d[k] || 0), 0))
  const ticks = ticksLimpios(Math.max(0, ...totales))
  const max = ticks[ticks.length - 1] || 1
  const banda = (W - M.l - M.r) / Math.max(1, datos.length)
  const ancho = Math.min(24, banda * 0.62)
  const Y = (v) => H - M.b - (v / max) * (H - M.t - M.b)
  const color = (k) => k === 'Otros' ? OTROS : SERIES[series.indexOf(k) % SERIES.length]
  const cada = Math.ceil(datos.length / 12)
  return (
    <div ref={ref} className="vz-wrap" onMouseLeave={ocultar}>
      <Leyenda items={series.map(k => ({ nombre: k, color: color(k) }))} />
      <svg className="vt-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Gráfica de columnas por mes">
        {ticks.map(t => <g key={t}><line x1={M.l} x2={W - M.r} y1={Y(t)} y2={Y(t)} className="vz-grid" /><text x={M.l - 8} y={Y(t) + 3} textAnchor="end" className="vz-eje">{compacto(t)}</text></g>)}
        {corte != null && corte > 0 && corte < datos.length && <g>
          <rect x={M.l + corte * banda} y={M.t - 6} width={(datos.length - corte) * banda} height={H - M.b - M.t + 6} className="vz-zona" />
          <text x={M.l + corte * banda + 6} y={M.t + 4} className="vz-eje">{etiquetaCorte}</text></g>}
        {datos.map((d, i) => {
          const cx = M.l + banda * i + banda / 2
          let acum = 0
          const visibles = series.filter(k => (d[k] || 0) > 0)
          return (
            <g key={d.periodo}>
              {visibles.map((k, j) => {
                const v = d[k] || 0
                const y0 = Y(acum), y1 = Y(acum + v)
                acum += v
                const h = Math.max(0, y0 - y1 - (j > 0 ? 2 : 0))
                const ultimo = j === visibles.length - 1
                const r = ultimo ? Math.min(4, h, ancho / 2) : 0
                const x = cx - ancho / 2, y = y1
                const p = r > 0 ? `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + ancho - r} Q${x + ancho},${y} ${x + ancho},${y + r} V${y + h} Z` : `M${x},${y + h} V${y} H${x + ancho} V${y + h} Z`
                return <path key={k} d={p} fill={color(k)} />
              })}
              {i % cada === 0 && <text x={cx} y={H - 8} textAnchor="middle" className="vz-eje">{mesCorto(d.periodo)}</text>}
              <rect x={M.l + banda * i} y={M.t} width={banda} height={H - M.t - M.b} fill="transparent"
                onMouseMove={e => mostrar(e, mesCorto(d.periodo) + (corte != null && i >= corte ? ' (plan)' : ''),
                  [...series.filter(k => d[k]).map(k => ({ nombre: k, valor: formato(d[k]), color: color(k) })).reverse(), ...(series.length > 1 ? [{ nombre: 'Total', valor: formato(totales[i]) }] : [])])} />
            </g>
          )
        })}
        <line x1={M.l} x2={W - M.r} y1={Y(0)} y2={Y(0)} className="vz-base" />
      </svg>
      <Tip tip={tip} />
    </div>
  )
}

// Lineas. series: [{nombre, valores:[...], color?, discontinua?}] sobre los mismos periodos.
export function Lineas({ periodos, series, formato = num, alto = 240, porcentaje = false, referencia = null }) {
  const { ref, tip, mostrar, ocultar } = useTip()
  const W = 760, H = alto, M = { l: 52, r: 110, t: 14, b: 28 }
  const todos = series.flatMap(s => s.valores.filter(v => v != null))
  const minimo = Math.min(0, ...todos)
  const ticks = ticksLimpios(Math.max(0, ...todos, referencia || 0))
  const max = ticks[ticks.length - 1] || 1
  const X = (i) => M.l + (i * (W - M.l - M.r)) / Math.max(1, periodos.length - 1)
  const Y = (v) => H - M.b - ((v - minimo) / (max - minimo || 1)) * (H - M.t - M.b)
  const [cruz, setCruz] = useState(null)
  const fmtEje = porcentaje ? (v) => Math.round(v * 100) + ' %' : compacto
  const color = (s, i) => s.color || SERIES[i % SERIES.length]
  // etiquetas al final de la linea solo si no chocan entre si (si chocan, la leyenda y el tooltip bastan)
  const finales = series.map(s => s.valores[s.valores.length - 1]).filter(v => v != null).map(Y).sort((a, b) => a - b)
  const etiquetar = series.length <= 4 && finales.every((y, i) => i === 0 || y - finales[i - 1] > 16)
  return (
    <div ref={ref} className="vz-wrap" onMouseLeave={() => { ocultar(); setCruz(null) }}>
      <Leyenda items={series.map((s, i) => ({ nombre: s.nombre, color: color(s, i), linea: true }))} />
      <svg className="vt-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Gráfica de líneas"
        onMouseMove={e => {
          const r = e.currentTarget.getBoundingClientRect()
          const xs = (e.clientX - r.left) / r.width * W
          const i = Math.max(0, Math.min(periodos.length - 1, Math.round((xs - M.l) / ((W - M.l - M.r) / Math.max(1, periodos.length - 1)))))
          setCruz(i)
          mostrar(e, mesCorto(periodos[i]), series.filter(s => s.valores[i] != null).map((s, k) => ({ nombre: s.nombre, valor: formato(s.valores[i]), color: color(s, series.indexOf(s)) })))
        }}>
        {ticks.map(t => <g key={t}><line x1={M.l} x2={W - M.r} y1={Y(t)} y2={Y(t)} className="vz-grid" /><text x={M.l - 8} y={Y(t) + 3} textAnchor="end" className="vz-eje">{fmtEje(t)}</text></g>)}
        {referencia != null && <g><line x1={M.l} x2={W - M.r} y1={Y(referencia)} y2={Y(referencia)} className="vz-ref" /><text x={W - M.r + 6} y={Y(referencia) + 3} className="vz-eje">Meta {fmtEje(referencia)}</text></g>}
        {periodos.map((p, i) => i % Math.ceil(periodos.length / 12) === 0 && <text key={p} x={X(i)} y={H - 8} textAnchor="middle" className="vz-eje">{mesCorto(p)}</text>)}
        {cruz != null && <line x1={X(cruz)} x2={X(cruz)} y1={M.t} y2={H - M.b} className="vz-cruz" />}
        {series.map((s, si) => {
          const pts = s.valores.map((v, i) => v == null ? null : [X(i), Y(v)])
          const segs = []
          let cur = []
          pts.forEach(p => { if (p) cur.push(p); else if (cur.length) { segs.push(cur); cur = [] } })
          if (cur.length) segs.push(cur)
          const ult = [...pts].reverse().find(Boolean)
          return (
            <g key={s.nombre}>
              {segs.map((sg, k) => <polyline key={k} points={sg.map(p => p.join(',')).join(' ')} fill="none" stroke={color(s, si)} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.discontinua ? '6 4' : undefined} />)}
              {ult && <circle cx={ult[0]} cy={ult[1]} r="4" fill={color(s, si)} className="vz-punto" />}
              {ult && etiquetar && s.valores[s.valores.length - 1] != null && <text x={ult[0] + 8} y={ult[1] + 4} className="vz-etq">{s.nombre}</text>}
              {cruz != null && pts[cruz] && <circle cx={pts[cruz][0]} cy={pts[cruz][1]} r="4" fill={color(s, si)} className="vz-punto" />}
            </g>
          )
        })}
      </svg>
      <Tip tip={tip} />
    </div>
  )
}

// Barras horizontales (ranking). filas: [{nombre, valor, detalle?}]
export function BarrasH({ filas, formato = num, color = 'var(--serie-1)', max: maxDado }) {
  const { ref, tip, mostrar, ocultar } = useTip()
  const max = maxDado || Math.max(1, ...filas.map(f => f.valor))
  return (
    <div ref={ref} className="vz-wrap" onMouseLeave={ocultar}>
      <ul className="vz-barras">
        {filas.map(f => (
          <li key={f.nombre} onMouseMove={e => mostrar(e, f.nombre, [{ nombre: 'Valor', valor: formato(f.valor) }, ...(f.detalle ? [{ nombre: f.detalle, valor: '' }] : [])])}>
            <span className="vz-barras__n" title={f.nombre}>{f.nombre}</span>
            <span className="vz-barras__pista"><span className="vz-barras__b" style={{ width: f.valor > 0 ? `${Math.max(0.8, (f.valor / max) * 100)}%` : 0, background: f.color || color }} /></span>
            <span className="vz-barras__v">{formato(f.valor)}</span>
          </li>
        ))}
      </ul>
      <Tip tip={tip} />
    </div>
  )
}

// Mapa de calor 3x3 ABC (filas) x XYZ (columnas), escala de un solo tono por monto.
const RAMPA = ['#e3effa', '#b6d5f8', '#84b9f3', '#519ced', '#2370cd', '#0f4a96']
const TINTA = ['#12293f', '#12293f', '#12293f', '#12293f', '#ffffff', '#ffffff']
export function MatrizABCXYZ({ celdas, formato, onElegir, elegida }) {
  const por = useMemo(() => Object.fromEntries(celdas.map(c => [c.celda, c])), [celdas])
  const max = Math.max(1, ...celdas.map(c => c.monto))
  const total = celdas.reduce((s, c) => s + c.monto, 0) || 1
  const nivel = (v) => v <= 0 ? 0 : Math.min(RAMPA.length - 1, Math.ceil((v / max) * (RAMPA.length - 1)))
  const X = { X: 'X · estable', Y: 'Y · variable', Z: 'Z · errática' }
  const A = { A: 'A · 80 % del monto', B: 'B · siguiente 15 %', C: 'C · último 5 %' }
  return (
    <div className="vz-matriz" role="grid" aria-label="Matriz ABC por XYZ">
      <span />{'XYZ'.split('').map(x => <span key={x} className="vz-matriz__col" role="columnheader">{X[x]}</span>)}
      {'ABC'.split('').map(a => [
        <span key={a} className="vz-matriz__fila" role="rowheader">{A[a]}</span>,
        ...'XYZ'.split('').map(x => {
          const c = por[a + x] || { skus: 0, monto: 0 }
          const n = nivel(c.monto)
          return (
            <button key={a + x} type="button" role="gridcell" className={'vz-celda' + (elegida === a + x ? ' is-sel' : '')} style={{ background: RAMPA[n], color: TINTA[n] }} onClick={() => onElegir?.(a + x)}
              aria-label={`${a}${x}: ${c.skus} SKU, ${formato(c.monto)}`}>
              <strong>{a}{x}</strong><span>{num(c.skus, 0)} SKU</span><span>{formato(c.monto)} · {Math.round(c.monto / total * 100)} %</span>
            </button>
          )
        })])}
    </div>
  )
}

// Indicador grande con variacion (tile ejecutivo)
export function Indicador({ etiqueta, valor, nota, delta, bueno = 'arriba' }) {
  const dir = delta == null ? null : delta >= 0 ? 'arriba' : 'abajo'
  const clase = dir == null ? '' : dir === bueno ? 'vz-delta--bien' : 'vz-delta--mal'
  return (
    <div className="cl-kpi">
      <div className="cl-kpi__label">{etiqueta}</div>
      <div className="cl-kpi__value">{valor}</div>
      {delta != null && <div className={'vz-delta ' + clase}>{delta >= 0 ? 'Sube' : 'Baja'} {Math.abs(Math.round(delta * 100))} %</div>}
      {nota && <div className="cl-kpi__note">{nota}</div>}
    </div>
  )
}

export function Lecturas({ items, titulo = 'Lo que dicen los datos' }) {
  if (!items?.length) return null
  return (
    <section className="vz-lecturas" aria-label={titulo}>
      <h3>{titulo}</h3>
      <ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
    </section>
  )
}

// Dispersion margen (y) contra piezas (x, escala logaritmica) con los cortes que forman los 4 cuadrantes.
export const COLOR_CUADRANTE = { estrella: 'var(--serie-1)', joya: 'var(--serie-2)', volumen: 'var(--serie-3)', revisar: 'var(--serie-otros)' }
export function DispersionMargen({ puntos, corteX, corteY, nombres, alto = 380, resaltar }) {
  // con muchos puntos: marcas chicas y semitransparentes para que se vea la densidad
  const denso = puntos.length > 400
  const { ref, tip, mostrar, ocultar } = useTip()
  const W = 760, H = alto, M = { l: 56, r: 16, t: 16, b: 40 }
  const xs = puntos.map(p => Math.max(1, p.piezas))
  const lx0 = Math.floor(Math.log10(Math.min(...xs, corteX || 1))), lx1 = Math.ceil(Math.log10(Math.max(...xs, corteX || 10) + 1))
  const ys = puntos.map(p => p.margen)
  const y0 = Math.min(0, Math.floor(Math.min(...ys, corteY) * 10) / 10), y1 = Math.max(0.1, Math.ceil((Math.max(...ys, corteY) + 0.04) * 10) / 10)
  const X = (v) => M.l + ((Math.log10(Math.max(1, v)) - lx0) / Math.max(1, lx1 - lx0)) * (W - M.l - M.r)
  const Y = (v) => H - M.b - ((v - y0) / (y1 - y0 || 1)) * (H - M.t - M.b)
  const ticksX = []
  for (let e = lx0; e <= lx1; e++) ticksX.push(10 ** e)
  const ticksY = []
  for (let v = y0; v <= y1 + 1e-9; v += (y1 - y0) > 0.6 ? 0.2 : 0.1) ticksY.push(Math.round(v * 100) / 100)
  const esquinas = [['estrella', W - M.r - 8, M.t + 14, 'end'], ['joya', M.l + 8, M.t + 14, 'start'], ['volumen', W - M.r - 8, H - M.b - 8, 'end'], ['revisar', M.l + 8, H - M.b - 8, 'start']]
  return (
    <div ref={ref} className="vz-wrap" onMouseLeave={ocultar}>
      <Leyenda items={['estrella', 'volumen', 'joya', 'revisar'].map(k => ({ nombre: nombres[k], color: COLOR_CUADRANTE[k] }))} />
      <svg className="vt-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Dispersión de margen contra piezas vendidas">
        {ticksY.map(t => <g key={t}><line x1={M.l} x2={W - M.r} y1={Y(t)} y2={Y(t)} className="vz-grid" /><text x={M.l - 8} y={Y(t) + 3} textAnchor="end" className="vz-eje">{Math.round(t * 100)} %</text></g>)}
        {ticksX.map(t => <text key={t} x={X(t)} y={H - M.b + 16} textAnchor="middle" className="vz-eje">{t >= 1000 ? (t / 1000) + ' mil' : t}</text>)}
        <text x={(W + M.l) / 2} y={H - 6} textAnchor="middle" className="vz-eje">Piezas vendidas en 12 meses (escala logarítmica)</text>
        <line x1={X(corteX)} x2={X(corteX)} y1={M.t} y2={H - M.b} className="vz-ref" />
        <line x1={M.l} x2={W - M.r} y1={Y(corteY)} y2={Y(corteY)} className="vz-ref" />
        {esquinas.map(([k, x, y, a]) => <text key={k} x={x} y={y} textAnchor={a} className="vz-etq">{nombres[k]}</text>)}
        {puntos.map(p => (
          <g key={p.sku} onMouseMove={e => mostrar(e, p.sku, [{ nombre: p.descripcion || '', valor: '' }, { nombre: 'Piezas 12 meses', valor: num(p.piezas, 0) },
            { nombre: 'Margen', valor: Math.round(p.margen * 100) + ' %' }, { nombre: 'Utilidad', valor: '$' + num(p.utilidad, 0) }, { nombre: 'Grupo', valor: nombres[p.cuadrante], color: COLOR_CUADRANTE[p.cuadrante] }])}>
            <circle cx={X(p.piezas)} cy={Y(p.margen)} r={denso ? 2.5 : p.cuadrante === 'estrella' ? 6 : 4.5} fill={COLOR_CUADRANTE[p.cuadrante]} fillOpacity={resaltar && p.cuadrante !== resaltar ? 0.18 : denso ? 0.6 : 1} className={denso ? undefined : 'vz-punto'} />
            <circle cx={X(p.piezas)} cy={Y(p.margen)} r={denso ? 5 : 9} fill="transparent" />
          </g>
        ))}
      </svg>
      <Tip tip={tip} />
    </div>
  )
}


// Perfil del anio tipico: un factor por mes calendario contra la linea de referencia 1.0 (= promedio).
const INICIALES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
export function PerfilAnual({ factores, alto = 200 }) {
  const { ref, tip, mostrar, ocultar } = useTip()
  const W = 760, H = alto, M = { l: 44, r: 12, t: 14, b: 26 }
  const ticks = ticksLimpios(Math.max(1.2, ...factores))
  const max = ticks[ticks.length - 1] || 1
  const banda = (W - M.l - M.r) / 12
  const ancho = Math.min(24, banda * 0.62)
  const Y = (v) => H - M.b - (v / max) * (H - M.t - M.b)
  return (
    <div ref={ref} className="vz-wrap" onMouseLeave={ocultar}>
      <svg className="vt-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Factor de temporada por mes">
        {ticks.map(t => <g key={t}><line x1={M.l} x2={W - M.r} y1={Y(t)} y2={Y(t)} className="vz-grid" /><text x={M.l - 8} y={Y(t) + 3} textAnchor="end" className="vz-eje">{t.toLocaleString('es-MX', { maximumFractionDigits: 2 })}×</text></g>)}
        {factores.map((f, i) => {
          const cx = M.l + banda * i + banda / 2, y = Y(f), h = Math.max(0, Y(0) - y), r = Math.min(4, h, ancho / 2), x = cx - ancho / 2
          const d = h <= 0 ? '' : `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + ancho - r} Q${x + ancho},${y} ${x + ancho},${y + r} V${y + h} Z`
          return (
            <g key={i}>
              {d && <path d={d} fill={f >= 1 ? SERIES[0] : SERIES[1]} />}
              <text x={cx} y={H - 8} textAnchor="middle" className="vz-eje">{INICIALES[i]}</text>
              <rect x={M.l + banda * i} y={M.t} width={banda} height={H - M.t - M.b} fill="transparent"
                onMouseMove={e => mostrar(e, INICIALES[i], [{ nombre: 'Factor', valor: f.toLocaleString('es-MX', { maximumFractionDigits: 2 }) + '×' },
                  { nombre: f >= 1 ? 'Arriba de la tendencia' : 'Abajo de la tendencia', valor: Math.abs(Math.round((f - 1) * 100)) + ' %' }])} />
            </g>
          )
        })}
        <line x1={M.l} x2={W - M.r} y1={Y(1)} y2={Y(1)} className="vz-ref" />
        <text x={W - M.r} y={Y(1) - 4} textAnchor="end" className="vz-eje">promedio 1.0×</text>
        <line x1={M.l} x2={W - M.r} y1={Y(0)} y2={Y(0)} className="vz-base" />
      </svg>
      <Tip tip={tip} />
    </div>
  )
}
