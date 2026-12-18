import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from './api.js'
import Cumplimiento from './Cumplimiento.jsx'
import { useDatos, useRetardo, Cargando, Fallo, Pestanas, Encabezado, Termino, Tabla, SelCanal, EstadoPolitica, num, pesos, pct, mesCorto, fechaMx, descargarCsv, Rejilla } from './ui.jsx'
import { Grafica, Columnas, Lineas, BarrasH, MatrizABCXYZ, Indicador, Lecturas, TablaSimple, SERIES, DispersionMargen, COLOR_CUADRANTE } from './charts.jsx'
import { Semaforo } from './ui.jsx'

const pesosC = (n) => n == null ? '-' : Math.abs(n) >= 1e6 ? '$' + (n / 1e6).toLocaleString('es-MX', { maximumFractionDigits: 1 }) + ' M' : pesos(n)

function Resumen() {
  const { datos: d, error, reintentar } = useDatos(() => api.rResumen(), [])
  if (error) return <Fallo error={error} onReintentar={reintentar} />
  if (!d) return <Cargando />
  const serie = [...d.historia, ...d.plan]
  const t = d.totales
  const delta = t.real_12m > 0 ? t.plan_12m / t.real_12m - 1 : null
  const crec = t.real_12m_anterior > 0 ? t.real_12m / t.real_12m_anterior - 1 : null
  return (
    <div className="vt-stack">
      <div className="vt-heroe">
        <span className="vt-heroe__sup">Resumen ejecutivo{d.corrida ? ` · forecast del ${fechaMx(d.corrida.fecha)}` : ''}</span>
        <p className="vt-heroe__t">{d.lecturas[0]}</p>
      </div>
      <div className="cl-kpis">
        <Indicador etiqueta="Plan próximos 12 meses" valor={num(t.plan_12m, 0)} nota="piezas" delta={delta} />
        <Indicador etiqueta="Plan valorizado" valor={pesosC(t.monto_plan_12m)} nota="piezas × precio real de venta (12 meses)" />
        <Indicador etiqueta="Real últimos 12 meses" valor={num(t.real_12m, 0)} nota="piezas (incluye ventas perdidas)" delta={crec} />
        <Indicador etiqueta="Real facturado" valor={pesosC(t.monto_real_12m)} nota="lo facturado, neto de devoluciones" />
      </div>
      <Lecturas items={d.lecturas.slice(1)} />
      <Grafica titulo="Demanda real y plan por canal" subtitulo="Piezas por mes. Los últimos 24 meses son reales; la zona sombreada es el plan de los próximos 12."
        ayuda={<><p>Cada columna es un mes y cada color un canal. Los 6 canales con más volumen tienen color propio; el resto se agrupa en Otros.</p><p>Compara la altura de las columnas del plan contra las del mismo mes del año anterior para ver si el plan es razonable.</p></>}
        tabla={<TablaSimple columnas={[{ k: 'periodo', t: 'Mes', f: f => mesCorto(f.periodo) }, ...d.canales.map(c => ({ k: c, t: c, num: true, f: f => num(f[c] || 0) }))]} filas={serie} />}>
        <Columnas datos={serie} series={d.canales} corte={d.historia.length} />
      </Grafica>
      <Grafica titulo="Valor de la demanda" subtitulo="Pesos: lo facturado (línea continua) y el plan a precio real de venta (discontinua)."
        tabla={<TablaSimple columnas={[{ k: 'periodo', t: 'Mes', f: f => mesCorto(f.periodo) }, { k: 'monto', t: 'Monto', num: true, f: f => pesos(f.monto) }]} filas={[...d.monto_historia, ...d.monto_plan]} />}>
        <Lineas periodos={[...d.monto_historia, ...d.monto_plan].map(x => x.periodo)} formato={pesos}
          series={[{ nombre: 'Real', valores: [...d.monto_historia.map(x => x.monto), ...d.monto_plan.map(() => null)], color: SERIES[0] },
            { nombre: 'Plan', valores: [...d.monto_historia.map((x, i) => i === d.monto_historia.length - 1 ? x.monto : null), ...d.monto_plan.map(x => x.monto)], color: SERIES[1], discontinua: true }]} />
      </Grafica>
    </div>
  )
}

function Precision() {
  const { datos: d, error, reintentar } = useDatos(() => api.rPrecision(), [])
  if (error) return <Fallo error={error} onReintentar={reintentar} />
  if (!d) return <Cargando />
  const metodos = { promedio_movil: 'Promedio móvil', suavizado: 'Suavizado', tendencia: 'Tendencia', estacional: 'Estacional', holt_winters: 'Tendencia + temporada', repetir_anio: 'Mismo mes del año anterior', intermitente: 'Demanda intermitente', historia_corta: 'Historia corta' }
  return (
    <div className="vt-stack">
      <Lecturas items={d.lecturas} />
      {d.meses.length > 0 && <Grafica titulo="Error y sesgo del forecast por mes" subtitulo="Forecast hecho el mes anterior contra lo vendido. Menos es mejor en el error; cerca de 0 es mejor en el sesgo."
        ayuda={<><p><Termino id="wape">Error</Termino>: de cada 100 piezas vendidas, cuántas se equivocó el forecast.</p><p><Termino id="sesgo">Sesgo</Termino>: arriba de 0 pronosticó de más; abajo, de menos.</p><p>La línea del plan muestra el error después de los ajustes comerciales: si queda abajo del forecast, los ajustes ayudaron.</p></>}
        tabla={<TablaSimple columnas={[{ k: 'periodo', t: 'Mes', f: f => mesCorto(f.periodo) }, { k: 'real', t: 'Real', num: true, f: f => num(f.real) }, { k: 'forecast', t: 'Forecast', num: true, f: f => num(f.forecast) },
          { k: 'wape', t: 'Error', num: true, f: f => pct(f.wape) }, { k: 'wape_plan', t: 'Error del plan', num: true, f: f => pct(f.wape_plan) }, { k: 'sesgo', t: 'Sesgo', num: true, f: f => pct(f.sesgo) },
          { k: 'cobertura', t: 'Dentro del rango', num: true, f: f => f.cobertura == null ? '-' : pct(f.cobertura) }, { k: 'oficial', t: 'Forecast', f: f => f.oficial ? 'Oficial' : 'Primero del mes' }]} filas={d.meses} />}>
        {d.meses.length >= 3 ? <Lineas periodos={d.meses.map(m => m.periodo)} porcentaje formato={pct} referencia={0.3}
          series={[{ nombre: 'Error forecast', valores: d.meses.map(m => m.wape) }, { nombre: 'Error plan', valores: d.meses.map(m => m.wape_plan), discontinua: true }]} />
          : <><p className="cl-muted">Con {d.meses.length} {d.meses.length === 1 ? 'mes cerrado' : 'meses cerrados'} todavía no hay tendencia; la gráfica aparece a partir del tercer mes.</p>
            <TablaSimple columnas={[{ k: 'periodo', t: 'Mes', f: f => mesCorto(f.periodo) }, { k: 'real', t: 'Real', num: true, f: f => num(f.real) }, { k: 'forecast', t: 'Forecast', num: true, f: f => num(f.forecast) },
              { k: 'wape', t: 'Error', num: true, f: f => pct(f.wape) }, { k: 'sesgo', t: 'Sesgo', num: true, f: f => pct(f.sesgo) },
              { k: 'cobertura', t: 'Dentro del rango', num: true, f: f => f.cobertura == null ? '-' : pct(f.cobertura) }]} filas={d.meses} /></>}
      </Grafica>}
      <Rejilla>
        <Grafica titulo={d.meses.length ? 'Error por canal (meses cerrados)' : 'Error estimado por canal'} subtitulo={d.meses.length ? 'Últimos 12 meses' : 'Prueba contra meses pasados del forecast vigente'}
          tabla={<TablaSimple columnas={[{ k: 'canal', t: 'Canal' }, { k: 'wape', t: 'Error', num: true, f: f => pct(f.wape) }]} filas={d.meses.length ? d.por_canal : d.prueba} />}>
          <BarrasH filas={(d.meses.length ? d.por_canal : d.prueba).map(x => ({ nombre: x.canal, valor: x.wape }))} formato={pct} />
        </Grafica>
        {d.por_tendencia?.length > 0 && <Grafica titulo="¿Se queda corto o se pasa según la tendencia?" subtitulo="Sesgo de la prueba a 12 meses, por tipo de producto (ponderado por volumen)"
          ayuda={<p>Los productos se agrupan por cómo vendieron los últimos 12 meses contra los 12 anteriores (más de 10 % de caída, estables o más de 10 % de alza). Un sesgo positivo en los que van a la baja significa que se compraría de más; uno negativo en los que van al alza, que podría faltar. Lo sano es que los tres queden cerca de 0.</p>}>
          <TablaSimple columnas={[{ k: 'tendencia', t: 'Productos', f: f => ({ baja: 'A la baja', estable: 'Estables', alza: 'Al alza' })[f.tendencia] || f.tendencia },
            { k: 'series', t: 'Series', num: true, f: f => num(f.series, 0) },
            { k: 'sesgo', t: 'Sesgo', num: true, f: f => <span className={'cl-badge ' + (Math.abs(f.sesgo) < 0.1 ? 'cl-badge--completado' : 'cl-badge--pendiente')}>{f.sesgo > 0 ? '+' : ''}{pct(f.sesgo)}</span> },
            { k: 'wape', t: 'Error', num: true, f: f => pct(f.wape) }]} filas={d.por_tendencia} />
        </Grafica>}
        <Grafica titulo="Método elegido por serie" subtitulo="Cada SKU y canal usa el método que menos se equivocó con su propia historia.">
          <BarrasH filas={Object.entries(d.metodos).map(([k, v]) => ({ nombre: metodos[k] || k, valor: v })).sort((a, b) => b.valor - a.valor)} formato={x => num(x, 0) + ' series'} color="var(--serie-7)" />
        </Grafica>
      </Rejilla>
    </div>
  )
}

function Inventario() {
  const { datos: d, error, reintentar } = useDatos(() => api.rInventario(), [])
  if (error) return <Fallo error={error} onReintentar={reintentar} />
  if (!d) return <Cargando />
  const col = { sin_stock: 'var(--danger)', menos_1: 'var(--serie-2)', '1_3': 'var(--serie-4)', '3_6': 'var(--serie-3)', '6_12': 'var(--serie-1)', mas_12: 'var(--serie-7)', sin_demanda: 'var(--serie-otros)' }
  return (
    <div className="vt-stack">
      <Lecturas items={d.lecturas} />
      <Rejilla>
        <Grafica titulo="SKU por cobertura" subtitulo={<>Cuántos meses alcanza el <Termino id="disponible">disponible</Termino> con la demanda del plan</>}
          ayuda={<p>Lo sano para maquinaria y refacciones de importación suele estar entre 3 y 6 meses. Abajo hay riesgo de quiebre; arriba, capital detenido.</p>}>
          <BarrasH filas={d.cubetas.map(c => ({ nombre: c.nombre, valor: c.skus, color: col[c.cubeta] }))} formato={x => num(x, 0) + ' SKU'} />
        </Grafica>
        <Grafica titulo="Valor del inventario por cobertura" subtitulo={`A costo. Total ${pesosC(d.valor_total)}`}>
          <BarrasH filas={d.cubetas.map(c => ({ nombre: c.nombre, valor: c.valor, color: col[c.cubeta] }))} formato={pesosC} />
        </Grafica>
      </Rejilla>
      <Grafica titulo="Stock de seguridad de Odoo contra el sugerido" subtitulo="Sugerido = nivel de servicio por clase x variación mensual de la demanda x raíz del tiempo de entrega"
        ayuda={<><p>El stock de seguridad protege contra la parte de la demanda que no se puede predecir. Mientras más varía la venta de un producto y más tarda en llegar, más resguardo necesita.</p>
          <p>Nivel de servicio objetivo: clase A 97 %, B 95 %, C 90 % (probabilidad de no quedarse sin stock mientras llega la compra). "Bajo" es menos de 70 % del sugerido; "alto", más de 150 %.</p>
          <p>El sugerido no cambia nada en Odoo: sirve para revisar y, si se está de acuerdo, ajustar la regla de reabastecimiento allá.</p></>}
        tabla={d.ss_bajo.length ? <TablaSimple filas={d.ss_bajo} columnas={[{ k: 'sku', t: 'SKU' }, { k: 'descripcion', t: 'Descripción' }, { k: 'clase', t: 'Clase' }, { k: 'cuadrante', t: 'Grupo', f: f => NOMBRES_CUAD[f.cuadrante] || '-' }, { k: 'ss_actual', t: 'SS en Odoo', num: true, f: f => num(f.ss_actual, 0) }, { k: 'ss_sugerido', t: 'SS sugerido', num: true, f: f => num(f.ss_sugerido, 0) }]} /> : null}>
        <BarrasH filas={[['bajo', 'Menor al sugerido', 'var(--danger)'], ['adecuado', 'Adecuado', 'var(--serie-3)'], ['alto', 'Mayor al sugerido', 'var(--serie-1)'], ['sin_dato', 'Sin datos suficientes', 'var(--serie-otros)']]
          .map(([k, n, c]) => ({ nombre: n, valor: d.ss_evaluacion[k] || 0, color: c }))} formato={x => num(x, 0) + ' SKU'} />
        {d.ss_bajo.length > 0 && <><h4 style={{ margin: '12px 0 4px' }}>Prioridad: menor al sugerido (estrellas y clase A primero)</h4>
          <TablaSimple filas={d.ss_bajo.slice(0, 10)} columnas={[{ k: 'sku', t: 'SKU' }, { k: 'clase', t: 'Clase' }, { k: 'cuadrante', t: 'Grupo', f: f => NOMBRES_CUAD[f.cuadrante] || '-' }, { k: 'ss_actual', t: 'En Odoo', num: true, f: f => num(f.ss_actual, 0) }, { k: 'ss_sugerido', t: 'Sugerido', num: true, f: f => num(f.ss_sugerido, 0) }, { k: 'semaforo', t: 'Stock', f: f => <Semaforo valor={f.semaforo} /> }]} /></>}
      </Grafica>
      <Rejilla>
        <Grafica titulo="Mayor valor detenido" subtitulo={`Más de ${d.exceso_meses} meses de cobertura o sin demanda en el plan`}
          acciones={<button className="cl-btn cl-btn--ghost" onClick={() => descargarCsv('exceso_inventario.csv', [{ t: 'SKU', k: 'sku' }, { t: 'Descripción', k: 'descripcion' }, { t: 'Disponible', k: 'disponible' }, { t: 'Cobertura meses', k: 'cobertura_meses' }, { t: 'Valor', k: 'valor' }], d.exceso)}>CSV</button>}>
          {d.exceso.length ? <TablaSimple filas={d.exceso.slice(0, 10)} columnas={[{ k: 'sku', t: 'SKU' }, { k: 'disponible', t: 'Disponible', num: true, f: f => num(f.disponible) },
            { k: 'cobertura_meses', t: 'Meses', num: true, f: f => f.cobertura_meses == null ? 'Sin demanda' : num(f.cobertura_meses) }, { k: 'valor', t: 'Valor', num: true, f: f => pesos(f.valor) }]} /> : <p className="cl-muted">Sin excesos.</p>}
        </Grafica>
        <Grafica titulo="Riesgo de quiebre" subtitulo="Menos de un mes de cobertura, ordenados por demanda">
          {d.riesgo.length ? <TablaSimple filas={d.riesgo.slice(0, 10)} columnas={[{ k: 'sku', t: 'SKU' }, { k: 'disponible', t: 'Disponible', num: true, f: f => num(f.disponible) },
            { k: 'demanda_mensual', t: 'Demanda al mes', num: true, f: f => num(f.demanda_mensual) }, { k: 'cobertura_meses', t: 'Meses', num: true, f: f => num(f.cobertura_meses) }]} /> : <p className="cl-muted">Ningún SKU en riesgo.</p>}
        </Grafica>
      </Rejilla>
    </div>
  )
}

function Perdidas() {
  const [meses, setMeses] = useState(6)
  const { datos: d, error, reintentar } = useDatos(() => api.rPerdidas(meses), [meses])
  if (error) return <Fallo error={error} onReintentar={reintentar} />
  if (!d) return <Cargando />
  return (
    <div className="vt-stack">
      <div className="cl-filters"><div className="cl-field"><label htmlFor="rm">Periodo</label>
        <select id="rm" className="cl-input" value={meses} onChange={e => setMeses(Number(e.target.value))}><option value={3}>3 meses</option><option value={6}>6 meses</option><option value={12}>12 meses</option></select></div>
        <span className="cl-spacer" /><span className="cl-muted">Total perdido: <strong>{pesosC(d.total)}</strong></span></div>
      <Lecturas items={d.lecturas} />
      <Grafica titulo="Piezas no surtidas por mes" subtitulo={<><Termino id="perdida">Ventas perdidas</Termino> y <Termino id="backorder">backorders</Termino></>}
        tabla={<TablaSimple columnas={[{ k: 'periodo', t: 'Mes', f: f => mesCorto(f.periodo) }, { k: 'perdida', t: 'Perdidas', num: true }, { k: 'backorder', t: 'Backorder', num: true }, { k: 'monto', t: 'Monto perdido', num: true, f: f => pesos(f.monto) }]} filas={d.por_mes} />}>
        <Columnas datos={d.por_mes.map(m => ({ periodo: m.periodo, 'Venta perdida': m.perdida, Backorder: m.backorder }))} series={['Venta perdida', 'Backorder']} alto={220} />
      </Grafica>
      <Rejilla>
        <Grafica titulo="Por motivo" subtitulo="Monto de venta perdida">
          {d.por_motivo.length ? <BarrasH filas={d.por_motivo.map(x => ({ nombre: x.nombre, valor: x.monto }))} formato={pesosC} /> : <p className="cl-muted">Sin datos.</p>}
        </Grafica>
        <Grafica titulo="Por canal" subtitulo="Monto de venta perdida">
          {d.por_canal.length ? <BarrasH filas={d.por_canal.map(x => ({ nombre: x.canal, valor: x.monto }))} formato={pesosC} color="var(--serie-2)" /> : <p className="cl-muted">Sin datos.</p>}
        </Grafica>
      </Rejilla>
      {d.top_skus.length > 0 && <Grafica titulo="SKU con más venta perdida" subtitulo="Candidatos a subir su stock de seguridad">
        <TablaSimple filas={d.top_skus} columnas={[{ k: 'sku', t: 'SKU' }, { k: 'descripcion', t: 'Descripción' }, { k: 'cantidad', t: 'Piezas', num: true, f: f => num(f.cantidad) }, { k: 'monto', t: 'Monto', num: true, f: f => pesos(f.monto) }]} />
      </Grafica>}
    </div>
  )
}

const NOMBRES_CUAD = { estrella: 'Estrellas', volumen: 'Volumen', joya: 'Joyas', revisar: 'Por revisar' }

const RIESGO = { todos: 'Todos', riesgo: 'En riesgo (sin stock, en seguridad o por reordenar)', sin_stock: 'Sin stock', en_seguridad: 'En stock de seguridad', ok: 'Bien' }
const LIMITES = [[100, 'Top 100 por utilidad'], [300, 'Top 300'], [1000, 'Top 1,000'], [0, 'Todos']]

function Margen() {
  const [canal, setCanal] = useState('')
  const { datos: d, error, reintentar, cargando } = useDatos(() => api.rMargen(canal), [canal])
  const [cuad, setCuad] = useState('estrella')
  const [texto, setTexto] = useState('')
  const [categoria, setCategoria] = useState('')
  const [riesgo, setRiesgo] = useState('todos')
  const [limite, setLimite] = useState(300)
  const t = useRetardo(texto)
  const filtrados = useMemo(() => {
    if (!d) return []
    const q = t.trim().toLowerCase()
    return d.skus.filter(x =>
      (!q || x.sku.toLowerCase().includes(q) || (x.descripcion || '').toLowerCase().includes(q)) &&
      (!categoria || x.categoria === categoria) &&
      (riesgo === 'todos' || (riesgo === 'riesgo' ? ['sin_stock', 'en_seguridad', 'reordenar'].includes(x.semaforo) : x.semaforo === riesgo)))
  }, [d, t, categoria, riesgo])
  if (error) return <Fallo error={error} onReintentar={reintentar} />
  if (!d) return <Cargando />
  const resumen = Object.fromEntries(d.cuadrantes.map(c => [c.cuadrante, { ...c, skus: 0, utilidad: 0 }]))
  filtrados.forEach(x => { resumen[x.cuadrante].skus += 1; resumen[x.cuadrante].utilidad += x.utilidad })
  const utilTotal = Object.values(resumen).reduce((a, c) => a + c.utilidad, 0) || 1
  const enGrafica = limite ? [...filtrados].sort((a, b) => b.utilidad - a.utilidad).slice(0, limite) : filtrados
  const lista = filtrados.filter(x => x.cuadrante === cuad)
  const hayFiltro = t || categoria || riesgo !== 'todos'
  const cols = [{ t: 'SKU', k: 'sku' }, { t: 'Descripción', k: 'descripcion' }, { t: 'Categoría', k: 'categoria' }, { t: 'Grupo', v: f => NOMBRES_CUAD[f.cuadrante] }, { t: 'Piezas 12 meses', k: 'piezas' },
    { t: 'Venta', k: 'venta' }, { t: 'Utilidad', k: 'utilidad' }, { t: 'Margen', v: f => Math.round(f.margen * 100) + ' %' }, { t: 'Estado de stock', k: 'semaforo' }]
  return (
    <div className={'vt-stack' + (cargando ? ' vt-atenuado' : '')}>
      <div className="cl-filters">
        <SelCanal id="mc" valor={canal} onChange={setCanal} />
        <div className="cl-field"><label htmlFor="mt">Buscar</label><input id="mt" className="cl-input" value={texto} onChange={e => setTexto(e.target.value)} placeholder="SKU o descripción" /></div>
        <div className="cl-field"><label htmlFor="mk">Categoría</label><select id="mk" className="cl-input" value={categoria} onChange={e => setCategoria(e.target.value)}><option value="">Todas</option>{d.categorias.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
        <div className="cl-field" style={{ flexBasis: 240 }}><label htmlFor="mr">Estado de stock</label><select id="mr" className="cl-input" value={riesgo} onChange={e => setRiesgo(e.target.value)}>{Object.entries(RIESGO).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
        <div className="cl-field"><label htmlFor="ml">En la gráfica</label><select id="ml" className="cl-input" value={limite} onChange={e => setLimite(Number(e.target.value))}>{LIMITES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
        {hayFiltro && <button type="button" className="cl-btn cl-btn--ghost" onClick={() => { setTexto(''); setCategoria(''); setRiesgo('todos') }}>Quitar filtros</button>}
      </div>
      <Lecturas items={d.lecturas} titulo={canal ? `Lo que dicen los datos de ${canal}` : 'Lo que dicen los datos'} />
      <div className="cl-kpis">
        {d.cuadrantes.map(c0 => { const c = resumen[c0.cuadrante]; return (
          <button key={c.cuadrante} type="button" className={'cl-kpi vz-cuad' + (cuad === c.cuadrante ? ' is-sel' : '')} onClick={() => setCuad(c.cuadrante)} style={{ borderTopColor: COLOR_CUADRANTE[c.cuadrante] }} aria-pressed={cuad === c.cuadrante}>
            <div className="cl-kpi__label">{c.nombre} · {c.descripcion.toLowerCase()}</div>
            <div className="cl-kpi__value">{num(c.skus, 0)} <small className="cl-muted" style={{ fontSize: 14 }}>SKU</small></div>
            <div className="cl-kpi__note">{Math.round(c.utilidad / utilTotal * 100)} % de la utilidad · {pesosC(c.utilidad)}</div>
          </button>) })}
      </div>
      <p className="vt-nota">{hayFiltro ? `Mostrando ${num(filtrados.length, 0)} de ${num(d.skus.length, 0)} productos con los filtros elegidos. ` : ''}Los grupos se calculan con todos los productos{canal ? ` de ${canal}` : ''}; los filtros solo cambian lo que ves.</p>
      {filtrados.length > 0 && <Grafica titulo="Margen contra piezas vendidas" subtitulo={`Últimos 12 meses (${mesCorto(d.desde)} a ${mesCorto(d.hasta)}). Cortes: ${num(d.corte_volumen, 0)} piezas al año y ${Math.round(d.corte_margen * 100)} % de margen.${limite && filtrados.length > limite ? ` Se muestran los ${limite} con más utilidad de ${num(filtrados.length, 0)}.` : ''}`}
        ayuda={<><p>Cada punto es un producto. Más a la derecha, más piezas vendidas; más arriba, más margen sobre su costo actual.</p>
          <p>Las líneas punteadas dividen los cuatro grupos: arriba a la derecha las <Termino id="estrella">estrellas</Termino>, que no deben faltar. El corte de piezas es la mediana de los productos con venta y el de margen es el margen promedio de toda la venta.</p>
          <p>Si hay demasiados puntos, usa los filtros o limita la gráfica al top por utilidad.</p></>}>
        <DispersionMargen puntos={enGrafica} corteX={d.corte_volumen} corteY={d.corte_margen} nombres={NOMBRES_CUAD} resaltar={cuad} />
      </Grafica>}
      <Grafica titulo={`${NOMBRES_CUAD[cuad]}: ${d.cuadrantes.find(c => c.cuadrante === cuad)?.accion || ''}`} subtitulo={`${num(lista.length, 0)} productos. Ordena con un clic en el encabezado.`}
        acciones={<button className="cl-btn cl-btn--ghost" onClick={() => descargarCsv('matriz_margen_rotacion.csv', cols, filtrados)}>CSV de lo filtrado</button>}>
        <Tabla filas={lista} buscar={false} tope={50} vacio="Ningún producto en este grupo con estos filtros." columnas={[{ k: 'sku', t: 'SKU' }, { k: 'descripcion', t: 'Descripción' }, { k: 'categoria', t: 'Categoría' },
          { k: 'piezas', t: 'Piezas 12 meses', num: true, f: f => num(f.piezas, 0) }, { k: 'margen', t: 'Margen', num: true, f: f => pct(f.margen) },
          { k: 'utilidad', t: 'Utilidad', num: true, f: f => pesos(f.utilidad) }, { k: 'semaforo', t: 'Stock', f: f => <Semaforo valor={f.semaforo} /> }]} />
      </Grafica>
      {d.sin_costo_total > 0 && <p className="vt-nota">Sin costo registrado ({d.sin_costo_total}): {d.sin_costo.slice(0, 20).join(', ')}{d.sin_costo_total > 20 ? '...' : ''}. Captura su costo en Odoo para clasificarlos.</p>}
    </div>
  )
}

function AbcXyz() {
  const { datos: d, error, reintentar } = useDatos(() => api.rAbcXyz(), [])
  const [sel, setSel] = useState(null)
  if (error) return <Fallo error={error} onReintentar={reintentar} />
  if (!d) return <Cargando />
  // Sin eleccion: la celda con productos de mayor valor (AX, AY, ... en ese orden)
  const c = sel ? d.celdas.find(x => x.celda === sel) : d.celdas.find(x => x.skus > 0)
  return (
    <div className="vt-stack">
      <Lecturas items={d.lecturas} />
      {d.celdas.length > 0 && <Rejilla abc>
        <Grafica titulo="Matriz de valor y estabilidad" subtitulo={<><Termino id="abc">ABC</Termino> por monto de 12 meses y <Termino id="xyz">XYZ</Termino> por estabilidad. El color más intenso es más monto.</>}
          ayuda={<><p>Arriba a la izquierda (AX) están los productos importantes y fáciles de pronosticar. Abajo a la derecha (CZ), los de poco valor y venta errática.</p><p>Haz clic en una celda para ver su política sugerida y la lista de sus productos.</p></>}
          tabla={<TablaSimple filas={d.celdas} columnas={[{ k: 'celda', t: 'Celda' }, { k: 'skus', t: 'SKU', num: true }, { k: 'monto', t: 'Monto 12 meses', num: true, f: f => pesos(f.monto) }, { k: 'politica', t: 'Política sugerida' }]} />}>
          <MatrizABCXYZ celdas={d.celdas} formato={pesosC} elegida={c?.celda} onElegir={setSel} />
        </Grafica>
        {c && <section className="cl-card vz-card">
          <h3 style={{ margin: 0 }}>Celda {c.celda}</h3>
          <p className="cl-muted" style={{ margin: 0 }}>{num(c.skus, 0)} SKU · {pesosC(c.monto)} en 12 meses</p>
          <p style={{ lineHeight: '22px' }}><strong>Política sugerida:</strong> {c.politica}</p>
        </section>}
      </Rejilla>}
      {c && c.skus > 0 && <ProductosCelda celda={c.celda} />}
    </div>
  )
}

const ESTADO_TXT = { quiebre: 'Quiebre', urge_anticipar: 'Urge anticipar', critico: 'Crítico', ordenar: 'Ordenar', ok: 'OK', sobreinventario: 'Sobreinventario', sin_dato: 'Sin dato' }
const diasDesde = (iso) => iso ? Math.round((Date.now() - new Date(iso + 'T12:00:00').getTime()) / 86400000) : null

// Productos de la celda elegida: lo que hace falta para decidir sin ir a otra pantalla
function ProductosCelda({ celda }) {
  const d = useDatos(() => api.rAbcProductos(celda), [celda])
  if (d.error) return <Fallo error={d.error} onReintentar={d.reintentar} />
  if (!d.datos) return <Cargando />
  const columnas = [
    { k: 'sku', t: 'SKU', f: f => <><strong>{f.sku}</strong>{f.cuadrante === 'estrella' && <span className="cl-badge cl-badge--tar ms-1">Estrella</span>}<div className="vt-nota vt-desc">{f.descripcion}</div></> },
    { k: 'ultima_venta', t: 'Última venta', nw: true, f: f => f.ultima_venta ? <span title={`Hace ${diasDesde(f.ultima_venta)} días`}>{fechaMx(f.ultima_venta)}</span> : '-' },
    { k: 'demanda_12m', t: 'Demanda 12 meses', num: true, f: f => num(f.demanda_12m, 0) },
    { k: 'promedio_mes', t: 'Promedio al mes', num: true, f: f => num(f.promedio_mes, 1) },
    { k: 'meses_con_venta', t: 'Meses con venta', num: true, f: f => `${f.meses_con_venta} de 12` },
    { k: 'variacion', t: 'Variación', num: true, f: f => f.variacion == null ? '-' : <span title="Desviación entre promedio: menos de 0.5 es estable, más de 1 es errática">{num(f.variacion, 2)}</span> },
    { k: 'forecast_3m', t: 'Forecast 3 meses', num: true, f: f => num(f.forecast_3m, 0) },
    { k: 'disponible', t: 'Existencia', num: true, f: f => num(f.disponible, 0) },
    { k: 'en_camino', t: 'En camino', num: true, f: f => f.en_camino ? num(f.en_camino, 0) : '0' },
    { k: 'cobertura_meses', t: 'Cobertura', num: true, f: f => f.cobertura_meses == null ? '-' : <span className="text-nowrap">{num(f.cobertura_meses, 1)} {Number(f.cobertura_meses) === 1 ? 'mes' : 'meses'}</span> },
    { k: 'ultima_compra', t: 'Última compra', nw: true, f: f => f.ultima_compra ? <span title={f.proveedor || ''}>{fechaMx(f.ultima_compra)}{f.ultima_compra_cant ? ` · ${num(f.ultima_compra_cant, 0)} pzas` : ''}</span> : <span className="cl-muted">sin dato</span> },
    { k: 'estado', t: 'Qué hacer', v: f => ESTADO_TXT[f.estado] || '', f: f => f.estado ? <EstadoPolitica valor={f.estado} /> : '-' },
  ]
  const csv = [{ t: 'SKU', k: 'sku' }, { t: 'Descripción', k: 'descripcion' }, { t: 'Última venta', k: 'ultima_venta' }, { t: 'Demanda 12 meses', k: 'demanda_12m' },
    { t: 'Promedio al mes', k: 'promedio_mes' }, { t: 'Meses con venta', k: 'meses_con_venta' }, { t: 'Variación', k: 'variacion' }, { t: 'Forecast 3 meses', k: 'forecast_3m' },
    { t: 'Forecast 12 meses', k: 'forecast_12m' }, { t: 'Existencia', k: 'disponible' }, { t: 'En camino', k: 'en_camino' }, { t: 'Cobertura (meses)', k: 'cobertura_meses' },
    { t: 'Última compra', k: 'ultima_compra' }, { t: 'Cantidad última compra', k: 'ultima_compra_cant' }, { t: 'Proveedor', k: 'proveedor' }, { t: 'Qué hacer', v: f => ESTADO_TXT[f.estado] || '' },
    { t: 'Compra sugerida', k: 'compra_sugerida' }]
  return (
    <section className="cl-card">
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <h3 className="m-0 flex-grow-1">Productos en {celda} ({num(d.datos.productos.length, 0)})</h3>
        <button className="cl-btn" onClick={() => descargarCsv(`productos_${celda}.csv`, csv, d.datos.productos)}>Descargar CSV</button>
      </div>
      <p className="cl-help">Ordenados por venta de 12 meses. Última compra = la orden de compra confirmada más reciente en Odoo. Cobertura = existencia entre el forecast mensual.</p>
      <Tabla columnas={columnas} filas={d.datos.productos} placeholder="SKU o descripción" vacio="Sin productos en esta celda." />
    </section>
  )
}

export default function Reportes() {
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') || 'resumen'
  const setTab = (t) => setSp(t === 'resumen' ? {} : { tab: t })
  return (
    <div>
      <Encabezado titulo="Reportes" sub="Indicadores para la revisión mensual con Dirección, Compras y los canales. Cada gráfica tiene su tabla y una explicación de cómo leerla.">
        <button className="cl-btn" onClick={() => window.print()}>Imprimir o guardar PDF</button>
      </Encabezado>
      <div className="no-print"><Pestanas valor={tab} onChange={setTab} opciones={[['resumen', 'Resumen ejecutivo'], ['precision', 'Precisión del forecast'], ['cumplimiento', 'Cumplimiento del plan'], ['margen', 'Margen y rotación'], ['inventario', 'Salud del inventario'], ['perdidas', 'Ventas perdidas'], ['abc', 'Matriz ABC-XYZ']]} /></div>
      {tab === 'resumen' && <Resumen />}
      {tab === 'precision' && <Precision />}
      {tab === 'cumplimiento' && <Cumplimiento />}
      {tab === 'margen' && <Margen />}
      {tab === 'inventario' && <Inventario />}
      {tab === 'perdidas' && <Perdidas />}
      {tab === 'abc' && <AbcXyz />}
    </div>
  )
}
