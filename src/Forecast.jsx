import { useEffect, useState } from 'react'
import { abrirAsistente, fijarContexto } from './chat.js'
import { PerfilAnual, Grafica, TablaSimple, Lecturas, Columnas } from './charts.jsx'
import { useSearchParams } from 'react-router-dom'
import { api, puede } from './api.js'
import { useDatos, useRetardo, Cargando, Fallo, Vacio, Tabla, SelCanal, Modal, GraficaSerie, Pestanas, Encabezado, Termino, Segmentos, SelUnidad, useUnidad, num, pct, pesos, pesosCorto, mesCorto, fechaMx, useToast, descargarCsv } from './ui.jsx'

const METODOS = { promedio_movil: 'Promedio móvil', suavizado: 'Suavizado', tendencia: 'Tendencia', estacional: 'Estacional', holt_winters: 'Tendencia + temporada (Holt-Winters)', repetir_anio: 'Mismo mes año anterior', intermitente: 'Demanda intermitente', historia_corta: 'Historia corta', sin_historia: 'Sin historia' }

const MES_LARGO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const x2 = (v) => v.toLocaleString('es-MX', { maximumFractionDigits: 2 }) + '×'

// Por que este numero: tendencia (sin temporada) x factor del mes = resultado.
function Explicacion({ e }) {
  return (
    <div className="vt-explica">
      <h3 className="vt-subtitulo">Por qué el sistema pronostica esto</h3>
      <Lecturas items={e.lecturas} />
      {e.con_temporada && (
        <Grafica titulo="Año típico del producto" subtitulo="Cuánto vende cada mes contra su tendencia (1.0× = un mes normal)"
          ayuda={<p>Cada barra es el factor de temporada de ese mes. Las barras azules son meses arriba de lo normal y las naranjas, abajo. Se recalculan cada mes con la venta nueva (método Holt-Winters).</p>}
          tabla={<TablaSimple columnas={[{ k: 'm', t: 'Mes' }, { k: 'f', t: 'Factor', num: true }]} filas={e.factores.map((f, i) => ({ m: MES_LARGO[i], f: x2(f) }))} />}>
          <PerfilAnual factores={e.factores} />
        </Grafica>
      )}
      <details className="vt-detalles">
        <summary>Ver la cuenta mes por mes: tendencia × temporada</summary>
        <TablaSimple columnas={[{ k: 'mes', t: 'Mes', f: r => MES_LARGO[r.mes] }, { k: 'tendencia', t: 'Tendencia', num: true, f: r => num(r.tendencia, 1) },
          { k: 'factor', t: 'Temporada', num: true, f: r => x2(r.factor) }, { k: 'resultado', t: 'Resultado', num: true, f: r => num(r.resultado, 0) }]} filas={e.futuro} />
        <p className="cl-help">Es la lectura estadística de la historia. El plan oficial puede diferir si el sistema eligió otro método que le atinó mejor en la prueba contra meses pasados, o si hay ajustes aprobados.</p>
      </details>
    </div>
  )
}

function Detalle({ fila, periodos, onCerrar, onGuardado }) {
  const avisar = useToast()
  const s = useDatos(() => api.serie(fila.sku, fila.canal), [fila.sku, fila.canal])
  const [f, setF] = useState({ periodo: periodos[0], cantidad: '', motivo: '', referencia: '' })
  const [enviando, setEnviando] = useState(false)
  const [unidad, setUnidad] = useUnidad()
  const actual = fila.meses[f.periodo]
  const total = !fila.canal
  const nombre = total ? `todos sus canales (${fila.canales?.length || 0})` : fila.canal
  useEffect(() => { fijarContexto({ sku: fila.sku, canal: fila.canal || '' }); return () => fijarContexto({}) }, [fila.sku, fila.canal])
  async function proponer() {
    setEnviando(true)
    try {
      await api.ajusteProponer({ sku: fila.sku, canal: fila.canal, ...f })
      avisar('Ajuste propuesto. Queda pendiente de aprobación.')
      onGuardado()
    } catch (e) { avisar(e.message, 'error') } finally { setEnviando(false) }
  }
  return (
    <Modal titulo={`${fila.sku} · ${total ? 'total' : fila.canal}`} onCerrar={onCerrar} ancho={780}
      acciones={<><button className="cl-btn" onClick={onCerrar}>Cerrar</button>
        <button className="cl-btn" onClick={() => abrirAsistente(`¿Por qué el forecast de ${fila.sku} en ${nombre} se ve así? ¿Tiene temporada o tendencia, y hubo pedidos atípicos?`)}>Preguntar al asistente</button>
        {!total && puede('planeacion', 'director', 'gerente') && <button className="cl-btn cl-btn--primary" disabled={enviando || f.cantidad === '' || f.motivo.trim().length < 5} onClick={proponer}>{enviando ? 'Enviando...' : 'Proponer ajuste'}</button>}</>}>
      {total ? <p className="cl-muted">Suma de {fila.canales?.join(', ')}. Cada canal tiene su propio método; para ver el de cada uno o proponer un ajuste, usa la vista por canal.</p>
        : <p className="cl-muted">Método: {METODOS[fila.metodo] || fila.metodo} · error en la prueba a 12 meses contra el pasado: {fila.error_prueba == null ? 'sin prueba' : pct(fila.error_prueba)} · clase {fila.abc}{fila.xyz}</p>}
      {s.error ? <Fallo error={s.error} /> : !s.datos ? <Cargando /> : <>
        <div className="vt-barra"><SelUnidad unidad={unidad} onChange={setUnidad} />
          <span className="vt-nota vt-grow">{unidad === 'pesos' ? `Historia: lo facturado. Plan: piezas × ${pesos(s.datos.precio)} (precio real de venta de los últimos 12 meses).` : 'Historia y plan en piezas (la historia incluye ventas perdidas).'}</span></div>
        <GraficaSerie historia={s.datos.historia} plan={s.datos.plan} unidad={unidad} />
        {s.datos.explicacion && <Explicacion e={s.datos.explicacion} />}
      </>}
      {!total && puede('planeacion', 'director', 'gerente') && (
        <div className="cl-formgrid" style={{ marginTop: 16 }}>
          <div className="cl-field"><label htmlFor="ap">Mes</label>
            <select id="ap" className="cl-input" value={f.periodo} onChange={e => setF({ ...f, periodo: e.target.value })}>{periodos.map(p => <option key={p} value={p}>{mesCorto(p)}</option>)}</select>
            <span className="cl-help">Plan actual: {actual ? num(actual.plan) : '-'} (forecast {actual ? num(actual.p50) : '-'})</span></div>
          <div className="cl-field"><label htmlFor="ac">Cantidad nueva del mes</label><input id="ac" type="number" min="0" className="cl-input" value={f.cantidad} onChange={e => setF({ ...f, cantidad: e.target.value })} /></div>
          <div className="cl-field" style={{ gridColumn: '1 / -1' }}><label htmlFor="am">Motivo (lo acordado en la reunión)</label><textarea id="am" className="cl-input" value={f.motivo} onChange={e => setF({ ...f, motivo: e.target.value })} /></div>
          <div className="cl-field"><label htmlFor="ar">Referencia (minuta, reunión)</label><input id="ar" className="cl-input" value={f.referencia} onChange={e => setF({ ...f, referencia: e.target.value })} /></div>
        </div>
      )}
    </Modal>
  )
}

const POR_PAGINA = 50

function Plan({ canalInicial = '' }) {
  const avisar = useToast()
  const [texto, setTexto] = useState('')
  const [canal, setCanal] = useState(canalInicial)
  const [vista, setVista] = useState('sku')
  const [abc, setAbc] = useState('')
  const [orden, setOrden] = useState('volumen')
  const [unidad, setUnidad] = useUnidad()
  const pz = unidad === 'piezas'
  const [pagina, setPagina] = useState(1)
  const [sel, setSel] = useState(null)
  const [calculando, setCalculando] = useState(false)
  const [exportando, setExportando] = useState(false)
  const t = useRetardo(texto)
  const filtros = { texto: t, canal, abc, orden, vista }
  const d = useDatos(() => api.series({ ...filtros, pagina, por_pagina: POR_PAGINA }), [t, canal, abc, orden, pagina, vista])
  const cambiar = (fn) => (v) => { fn(v); setPagina(1) }
  const periodos = d.datos?.periodos || []
  const filas = d.datos?.series || []
  const paginas = Math.max(1, Math.ceil((d.datos?.total || 0) / POR_PAGINA))
  async function calcular() {
    setCalculando(true)
    try { const r = await api.correr(); avisar(`Forecast calculado: ${r.series} series${r.oficial ? '. Quedó como forecast oficial del mes.' : '. Es una versión de trabajo; el oficial del mes no cambió.'}`); d.reintentar() } catch (e) { avisar(e.message, 'error') } finally { setCalculando(false) }
  }
  async function exportar() {
    setExportando(true)
    try {
      const todas = []
      for (let p = 1; p <= Math.min(paginas * POR_PAGINA / 200 + 1, 50); p++) {
        const r = await api.series({ ...filtros, pagina: p, por_pagina: 200 })
        todas.push(...r.series)
        if (r.series.length < 200) break
      }
      descargarCsv(vista === 'sku' ? 'plan_demanda_por_sku.csv' : 'plan_demanda_por_canal.csv', [{ t: 'SKU', k: 'sku' }, { t: 'Descripción', k: 'descripcion' }, { t: vista === 'sku' ? 'Canales' : 'Canal', v: f => f.canal || f.canales.join(' / ') }, { t: 'Clase', v: f => (f.abc || '') + (f.xyz || '') },
        ...periodos.map(p => ({ t: p, v: f => f.meses[p]?.plan ?? '' })), { t: 'Total piezas', v: f => Math.round(f.total * 10) / 10 }, { t: 'Precio real', v: f => f.precio ?? '' }, { t: 'Total pesos', v: f => Math.round(f.monto_total ?? 0) }], todas)
    } catch (e) { avisar(e.message, 'error') } finally { setExportando(false) }
  }
  const columnas = [
    { k: 'sku', t: 'SKU', sinOrden: true, f: f => <><strong>{f.sku}</strong>{f.descripcion && <div className="vt-nota vt-desc">{f.descripcion}</div>}</> },
    vista === 'sku' ? { k: 'canales', t: 'Canales', sinOrden: true, nw: true, f: f => <span title={f.canales.join(', ')}>{f.canales.length === 1 ? f.canales[0] : `${f.canales.length} canales`}</span> }
      : { k: 'canal', t: 'Canal', sinOrden: true, nw: true }, { k: 'clase', t: <Termino id="abc">Clase</Termino>, sinOrden: true, f: f => (f.abc || '') + (f.xyz || '') },
    ...periodos.map(p => ({ k: p, t: mesCorto(p), num: true, sinOrden: true,
      f: f => { const m = f.meses[p]; return m ? <span className={m.ajustado ? 'vt-ajustado' : ''} title={(m.ajustado ? `Ajustado (forecast ${num(m.p50, 0)} piezas)` : `Rango probable ${num(m.p10, 0)} a ${num(m.p90, 0)} piezas`) + (pz ? ` · ${pesosCorto(m.monto)}` : ` · ${num(m.plan, 0)} piezas`)}>{pz ? num(m.plan, 0) : pesosCorto(m.monto)}</span> : '-' } })),
    { k: 'total', t: pz ? 'Total (piezas)' : 'Total (pesos)', num: true, sinOrden: true, f: f => <strong>{pz ? num(f.total, 0) : pesosCorto(f.monto_total)}</strong> },
    { k: 'pendientes', t: 'Ajustes pend.', num: true, sinOrden: true, f: f => f.pendientes ? <span className="cl-badge cl-badge--pendiente">{f.pendientes}</span> : '' },
  ]
  return (
    <>
      <div className="vt-barra"><SelUnidad unidad={unidad} onChange={setUnidad} /><Segmentos etiqueta="Ver" valor={vista} onChange={v => { setVista(v); setPagina(1) }} opciones={[['sku', 'Total por SKU'], ['canal', 'Por SKU y canal']]} /></div>
      <div className="cl-filters">
        <div className="cl-field"><label htmlFor="ft">Buscar</label><input id="ft" className="cl-input" value={texto} onChange={e => { setTexto(e.target.value); setPagina(1) }} placeholder="SKU o descripción" /></div>
        <SelCanal id="fc" valor={canal} onChange={cambiar(setCanal)} />
        <div className="cl-field"><label htmlFor="fa">Clase ABC</label><select id="fa" className="cl-input" value={abc} onChange={e => cambiar(setAbc)(e.target.value)}><option value="">Todas</option><option value="A">A</option><option value="B">B</option><option value="C">C</option></select></div>
        <div className="cl-field"><label htmlFor="fo">Ordenar por</label><select id="fo" className="cl-input" value={orden} onChange={e => cambiar(setOrden)(e.target.value)}><option value="volumen">Mayor volumen (piezas)</option><option value="monto">Mayor monto (pesos)</option><option value="sku">SKU</option></select></div>
        <span className="cl-spacer" />
        <button className="cl-btn" disabled={!filas.length || exportando} onClick={exportar}>{exportando ? 'Preparando...' : 'Descargar CSV'}</button>
        {puede('planeacion') && <button className="cl-btn cl-btn--primary" disabled={calculando} onClick={calcular}>{calculando ? 'Calculando...' : 'Calcular forecast'}</button>}
      </div>
      {d.datos?.corrida && <p className="vt-nota">Forecast calculado el {fechaMx(d.datos.corrida.fecha)} con historia hasta {mesCorto(d.datos.corrida.ultimo_mes_cerrado)}. En azul, los meses con ajuste aprobado; pasa el cursor sobre un número para ver su rango probable. Haz clic en una fila para ver la gráfica y proponer un ajuste.</p>}
      {d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : d.cargando && !d.datos ? <Cargando /> :
        !d.datos.corrida ? <Vacio titulo="Sin forecast" texto="Carga ventas (Odoo o archivos) y pulsa Calcular forecast." /> :
          <div className={d.cargando ? 'vt-atenuado' : ''}>
            <Tabla columnas={columnas} filas={filas} buscar={false} tope={POR_PAGINA} alClic={setSel} vacio="Sin resultados con estos filtros." />
            <div className="vt-row vt-paginas">
              <span className="vt-nota">{num(d.datos.total, 0)} {vista === 'sku' ? 'SKU' : 'series'} · página {pagina} de {paginas}. Solo se muestran productos que el canal vende; las combinaciones sin venta en 12 meses no se pronostican.</span>
              <span className="cl-spacer" />
              <button className="cl-btn" disabled={pagina <= 1} onClick={() => setPagina(p => p - 1)}>Anterior</button>
              <button className="cl-btn" disabled={pagina >= paginas} onClick={() => setPagina(p => p + 1)}>Siguiente</button>
            </div>
          </div>}
      {sel && <Detalle fila={sel} periodos={periodos} onCerrar={() => setSel(null)} onGuardado={() => { setSel(null); d.reintentar() }} />}
    </>
  )
}

function Ajustes() {
  const avisar = useToast()
  const [estado, setEstado] = useState('borrador')
  const d = useDatos(() => api.ajustes(estado), [estado])
  const [res, setRes] = useState(null)
  async function resolver(decision) {
    try { await api.ajusteResolver(res.a.id, decision, res.nota); avisar(decision === 'aprobado' ? 'Ajuste aprobado: ya cuenta en el plan.' : 'Ajuste rechazado.'); setRes(null); d.reintentar() } catch (e) { avisar(e.message, 'error') }
  }
  const columnas = [
    { k: 'sku', t: 'SKU' }, { k: 'canal', t: 'Canal' }, { k: 'periodo', t: 'Mes', f: a => mesCorto(a.periodo) },
    { k: 'cantidad_base', t: 'Antes', num: true, f: a => num(a.cantidad_base) }, { k: 'cantidad', t: 'Propuesto', num: true, f: a => num(a.cantidad) },
    { k: 'motivo', t: 'Motivo' }, { k: 'origen', t: 'Origen', f: a => a.origen === 'ia' ? <span className="cl-badge cl-badge--mix">CLERbot</span> : 'Persona' },
    { k: 'creado_por', t: 'Propuso' }, { k: 'creado_en', t: 'Fecha', f: a => fechaMx(a.creado_en) },
    ...(estado === 'borrador' && puede('planeacion', 'director') ? [{ k: 'acc', t: '', sinOrden: true, f: a => <button className="cl-btn" onClick={() => setRes({ a, nota: '' })}>Resolver</button> }] : [{ k: 'resuelto_por', t: 'Resolvió' }]),
  ]
  return (
    <>
      <div className="cl-filters"><div className="cl-field"><label>Estado</label>
        <select className="cl-input" value={estado} onChange={e => setEstado(e.target.value)}><option value="borrador">Pendientes</option><option value="aprobado">Aprobados</option><option value="rechazado">Rechazados</option></select></div></div>
      {d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : !d.datos ? <Cargando /> : <Tabla columnas={columnas} filas={d.datos} vacio="No hay ajustes en este estado." />}
      {res && <Modal titulo={`Ajuste ${res.a.sku} · ${res.a.canal} · ${mesCorto(res.a.periodo)}`} onCerrar={() => setRes(null)}
        acciones={<><button className="cl-btn" onClick={() => setRes(null)}>Cancelar</button><button className="cl-btn cl-btn--danger" onClick={() => resolver('rechazado')}>Rechazar</button><button className="cl-btn cl-btn--primary" onClick={() => resolver('aprobado')}>Aprobar</button></>}>
        <p>De <strong>{num(res.a.cantidad_base)}</strong> a <strong>{num(res.a.cantidad)}</strong>. Motivo: {res.a.motivo}</p>
        <div className="cl-field"><label htmlFor="rn">Nota (opcional)</label><input id="rn" className="cl-input" value={res.nota} onChange={e => setRes({ ...res, nota: e.target.value })} /></div>
      </Modal>}
    </>
  )
}

function Corridas() {
  const avisar = useToast()
  const d = useDatos(() => api.corridas(), [])
  async function oficial(id) {
    try { await api.marcarOficial(id); avisar('Forecast oficial actualizado.'); d.reintentar() } catch (e) { avisar(e.message, 'error') }
  }
  return (
    <>
      <p className="vt-sub" style={{ marginBottom: 12 }}>El <strong>forecast oficial</strong> de cada mes es contra el que se mide la precisión. Se marca solo: la primera corrida después de cerrar el mes (la tarea nocturna la calcula del día 1 al 3). Recalcular después crea una versión de trabajo y no cambia el oficial, salvo que Planeación lo decida aquí.</p>
      {d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : !d.datos ? <Cargando /> :
        <Tabla filas={d.datos} buscar={false} columnas={[{ k: 'fecha', t: 'Calculado', f: c => fechaMx(c.fecha) }, { k: 'ultimo_mes_cerrado', t: 'Historia hasta', f: c => mesCorto(c.ultimo_mes_cerrado) },
          { k: 'usuario', t: 'Usuario' }, { k: 'series', t: 'Series', num: true },
          { k: 'estado', t: 'Estado', sinOrden: true, f: c => <>{c.oficial && <span className="cl-badge cl-badge--completado">Oficial del mes</span>} {c.vigente && <span className="cl-badge cl-badge--tar">Vigente</span>}</> },
          ...(puede('planeacion') ? [{ k: 'acc', t: '', sinOrden: true, f: c => !c.oficial && <button className="cl-btn cl-btn--ghost" onClick={() => oficial(c.id)}>Marcar como oficial</button> }] : [])]} />}
    </>
  )
}

const numCorto = (v) => Math.abs(v) >= 1e6 ? (v / 1e6).toLocaleString('es-MX', { maximumFractionDigits: 2 }) + ' M' : num(v, 0)

function General({ irACanal }) {
  const d = useDatos(() => api.general(), [])
  const [unidad, setUnidad] = useUnidad()
  if (d.error) return <Fallo error={d.error} onReintentar={d.reintentar} />
  if (!d.datos) return <Cargando />
  const g = d.datos
  if (!g.corrida) return <Vacio titulo="Sin forecast" texto="Carga ventas (Odoo o archivos) y calcula el forecast." />
  const pz = unidad === 'piezas'
  const val = (x, p) => pz ? x.meses[p] : x.monto_meses[p]
  const fmt = (v) => pz ? num(v, 0) : pesosCorto(v)
  // la grafica distingue a lo mas 6 canales (los de mas venta); el resto se suma en "Otros" para no repetir colores
  const todos = g.canales.map(c => c.canal)
  const visibles = todos.length > 7 ? todos.slice(0, 6) : todos
  const nombres = todos.length > 7 ? [...visibles, 'Otros'] : visibles
  const agrupar = (valores) => {
    const o = {}
    for (const n of todos) o[visibles.includes(n) ? n : 'Otros'] = (o[visibles.includes(n) ? n : 'Otros'] || 0) + (valores(n) || 0)
    return o
  }
  // 12 meses reales + 12 del plan, en piezas, apilados por canal
  const hist = Array.from({ length: 12 }, (_, k) => {
    const [a, m] = g.corrida.ultimo_mes_cerrado.split('-').map(Number)
    const f = new Date(a, m - 1 - 11 + k, 1)
    return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`
  })
  const porCanal = Object.fromEntries(g.canales.map(c => [c.canal, c]))
  const serie = [...hist.map(p => ({ periodo: p, ...agrupar(n => g.historia[n]?.[p]) })),
    ...g.periodos.map(p => ({ periodo: p, ...agrupar(n => porCanal[n]?.meses[p]) }))]
  const var_ = (v) => v == null ? '-' : <span className={'cl-badge ' + (Math.abs(v) < 0.1 ? 'cl-badge--neutro' : v > 0 ? 'cl-badge--completado' : 'cl-badge--pendiente')}>{v > 0 ? '+' : ''}{pct(v)}</span>
  const filas = [{ ...g.total, canal: 'Total', _total: true }, ...g.canales]
  const columnas = [
    { k: 'canal', t: 'Canal', nw: true, f: x => x._total ? <strong>Total</strong> : x.canal === 'SIN CANAL' ? <span className="cl-badge cl-badge--error" title="Ventas sin vendedor ni equipo asignado a un canal">SIN CANAL</span> : x.canal },
    ...g.periodos.map(p => ({ k: p, t: mesCorto(p), num: true, sinOrden: true, v: x => val(x, p), f: x => x._total ? <strong>{fmt(val(x, p))}</strong> : fmt(val(x, p)) })),
    { k: 'total', t: 'Total 12 meses', num: true, v: x => pz ? x.total : x.monto, f: x => <strong>{fmt(pz ? x.total : x.monto)}</strong> },
    { k: 'variacion', t: 'Contra últimos 12', num: true, f: x => var_(x.variacion) },
    { k: 'skus', t: 'SKU', num: true, f: x => num(x.skus, 0) },
  ]
  return (
    <div className="vt-stack">
      <div className="cl-kpis">
        <div className="cl-kpi"><div className="cl-kpi__label">Plan 12 meses</div><div className="cl-kpi__value">{numCorto(g.total.total)}</div><div className="cl-kpi__note">piezas · {mesCorto(g.periodos[0])} a {mesCorto(g.periodos[11])}</div></div>
        <div className="cl-kpi"><div className="cl-kpi__label">Valor estimado</div><div className="cl-kpi__value" title={pesos(g.total.monto)}>{pesosCorto(g.total.monto)}</div><div className="cl-kpi__note">a precio real de venta</div></div>
        <div className="cl-kpi"><div className="cl-kpi__label">Contra últimos 12 meses</div><div className="cl-kpi__value">{g.total.variacion == null ? '-' : `${g.total.variacion > 0 ? '+' : ''}${pct(g.total.variacion)}`}</div><div className="cl-kpi__note">{num(g.total.real_12m, 0)} piezas vendidas</div></div>
        <div className="cl-kpi"><div className="cl-kpi__label">Productos con forecast</div><div className="cl-kpi__value">{num(g.total.skus, 0)}</div><div className="cl-kpi__note">en {g.canales.length} canales</div></div>
      </div>
      <Lecturas items={g.lecturas} />
      <Grafica titulo="Venta real y plan por canal" subtitulo={`Piezas por mes. A la izquierda, los últimos 12 meses reales; la zona sombreada es el plan.${todos.length > 7 ? ' Se muestran los 6 canales de más venta; el resto va en Otros.' : ''}`}
        tabla={<TablaSimple columnas={[{ k: 'periodo', t: 'Mes', f: f => mesCorto(f.periodo) }, ...nombres.map(n => ({ k: n, t: n, num: true, f: f => num(f[n] || 0) }))]} filas={serie} />}>
        <Columnas datos={serie} series={nombres} corte={12} alto={260} />
      </Grafica>
      <section className="cl-card">
        <div className="vt-barra">
          <h3 style={{ margin: 0 }} className="vt-grow">Plan por canal</h3>
          <SelUnidad unidad={unidad} onChange={setUnidad} />
          <button className="cl-btn" onClick={() => descargarCsv(`forecast_por_canal_${unidad}.csv`, columnas.map(c => ({ t: typeof c.t === 'string' ? c.t : c.k, v: c.v || (x => x[c.k]) })), filas)}>Descargar CSV</button>
        </div>
        <p className="cl-help">El canal sale de la asignación por vendedor y equipo de ventas (Administración). Haz clic en un canal para ver sus productos.</p>
        <Tabla columnas={columnas} filas={filas} buscar={false} tope={50} alClic={x => !x._total && irACanal(x.canal)} vacio="Sin canales con forecast." />
      </section>
    </div>
  )
}

export default function Forecast() {
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') || 'general'
  const setTab = (t) => setSp(t === 'general' ? {} : { tab: t })
  const irACanal = (c) => setSp({ tab: 'plan', canal: c })
  return (
    <div>
      <Encabezado titulo="Forecast y plan de demanda" sub={<>El <Termino id="forecast">forecast</Termino> sale de la historia; el <Termino id="plan">plan</Termino> suma los ajustes comerciales aprobados. Cada celda es el plan del mes, en piezas o en pesos según la unidad que elijas.</>} />
      <Pestanas valor={tab} onChange={setTab} opciones={[['general', 'Vista general'], ['plan', 'Plan por producto'], ['ajustes', 'Ajustes'], ['corridas', 'Historial y forecast oficial']]} />
      {tab === 'general' && <General irACanal={irACanal} />}
      {tab === 'plan' && <Plan key={sp.get('canal') || ''} canalInicial={sp.get('canal') || ''} />}
      {tab === 'ajustes' && <Ajustes />}
      {tab === 'corridas' && <Corridas />}
    </div>
  )
}
