import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from './api.js'
import { useDatos, Cargando, Fallo, Pestanas, Encabezado, Termino, num, pesos, pct, mesCorto, fechaMx, descargarCsv } from './ui.jsx'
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
        <Indicador etiqueta="Plan valorizado" valor={pesosC(t.monto_plan_12m)} nota="a precio de lista" />
        <Indicador etiqueta="Real últimos 12 meses" valor={num(t.real_12m, 0)} nota="piezas (incluye ventas perdidas)" delta={crec} />
        <Indicador etiqueta="Real valorizado" valor={pesosC(t.monto_real_12m)} nota="a precio de lista" />
      </div>
      <Lecturas items={d.lecturas.slice(1)} />
      <Grafica titulo="Demanda real y plan por canal" subtitulo="Piezas por mes. Los últimos 24 meses son reales; la zona sombreada es el plan de los próximos 12."
        ayuda={<><p>Cada columna es un mes y cada color un canal. Los 6 canales con más volumen tienen color propio; el resto se agrupa en Otros.</p><p>Compara la altura de las columnas del plan contra las del mismo mes del año anterior para ver si el plan es razonable.</p></>}
        tabla={<TablaSimple columnas={[{ k: 'periodo', t: 'Mes', f: f => mesCorto(f.periodo) }, ...d.canales.map(c => ({ k: c, t: c, num: true, f: f => num(f[c] || 0) }))]} filas={serie} />}>
        <Columnas datos={serie} series={d.canales} corte={d.historia.length} />
      </Grafica>
      <Grafica titulo="Valor de la demanda" subtitulo="Pesos a precio de lista: real (línea continua) y plan (discontinua)."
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
  const metodos = { promedio_movil: 'Promedio móvil', suavizado: 'Suavizado', tendencia: 'Tendencia', estacional: 'Estacional', repetir_anio: 'Mismo mes del año anterior', intermitente: 'Demanda intermitente', historia_corta: 'Historia corta' }
  return (
    <div className="vt-stack">
      <Lecturas items={d.lecturas} />
      {d.meses.length > 0 && <Grafica titulo="Error y sesgo del forecast por mes" subtitulo="Forecast hecho el mes anterior contra lo vendido. Menos es mejor en el error; cerca de 0 es mejor en el sesgo."
        ayuda={<><p><Termino id="wape">Error</Termino>: de cada 100 piezas vendidas, cuántas se equivocó el forecast.</p><p><Termino id="sesgo">Sesgo</Termino>: arriba de 0 pronosticó de más; abajo, de menos.</p><p>La línea del plan muestra el error después de los ajustes comerciales: si queda abajo del forecast, los ajustes ayudaron.</p></>}
        tabla={<TablaSimple columnas={[{ k: 'periodo', t: 'Mes', f: f => mesCorto(f.periodo) }, { k: 'real', t: 'Real', num: true, f: f => num(f.real) }, { k: 'forecast', t: 'Forecast', num: true, f: f => num(f.forecast) },
          { k: 'wape', t: 'Error', num: true, f: f => pct(f.wape) }, { k: 'wape_plan', t: 'Error del plan', num: true, f: f => pct(f.wape_plan) }, { k: 'sesgo', t: 'Sesgo', num: true, f: f => pct(f.sesgo) }]} filas={d.meses} />}>
        {d.meses.length >= 3 ? <Lineas periodos={d.meses.map(m => m.periodo)} porcentaje formato={pct} referencia={0.3}
          series={[{ nombre: 'Error forecast', valores: d.meses.map(m => m.wape) }, { nombre: 'Error plan', valores: d.meses.map(m => m.wape_plan), discontinua: true }]} />
          : <><p className="cl-muted">Con {d.meses.length} {d.meses.length === 1 ? 'mes cerrado' : 'meses cerrados'} todavía no hay tendencia; la gráfica aparece a partir del tercer mes.</p>
            <TablaSimple columnas={[{ k: 'periodo', t: 'Mes', f: f => mesCorto(f.periodo) }, { k: 'real', t: 'Real', num: true, f: f => num(f.real) }, { k: 'forecast', t: 'Forecast', num: true, f: f => num(f.forecast) },
              { k: 'wape', t: 'Error', num: true, f: f => pct(f.wape) }, { k: 'sesgo', t: 'Sesgo', num: true, f: f => pct(f.sesgo) }]} filas={d.meses} /></>}
      </Grafica>}
      <div className="vt-grid2">
        <Grafica titulo={d.meses.length ? 'Error por canal (meses cerrados)' : 'Error estimado por canal'} subtitulo={d.meses.length ? 'Últimos 12 meses' : 'Prueba contra meses pasados del forecast vigente'}
          tabla={<TablaSimple columnas={[{ k: 'canal', t: 'Canal' }, { k: 'wape', t: 'Error', num: true, f: f => pct(f.wape) }]} filas={d.meses.length ? d.por_canal : d.prueba} />}>
          <BarrasH filas={(d.meses.length ? d.por_canal : d.prueba).map(x => ({ nombre: x.canal, valor: x.wape }))} formato={pct} />
        </Grafica>
        <Grafica titulo="Método elegido por serie" subtitulo="Cada SKU y canal usa el método que menos se equivocó con su propia historia.">
          <BarrasH filas={Object.entries(d.metodos).map(([k, v]) => ({ nombre: metodos[k] || k, valor: v })).sort((a, b) => b.valor - a.valor)} formato={x => num(x, 0) + ' series'} color="var(--serie-7)" />
        </Grafica>
      </div>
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
      <div className="vt-grid2">
        <Grafica titulo="SKU por cobertura" subtitulo={<>Cuántos meses alcanza el <Termino id="disponible">disponible</Termino> con la demanda del plan</>}
          ayuda={<p>Lo sano para maquinaria y refacciones de importación suele estar entre 3 y 6 meses. Abajo hay riesgo de quiebre; arriba, capital detenido.</p>}>
          <BarrasH filas={d.cubetas.map(c => ({ nombre: c.nombre, valor: c.skus, color: col[c.cubeta] }))} formato={x => num(x, 0) + ' SKU'} />
        </Grafica>
        <Grafica titulo="Valor del inventario por cobertura" subtitulo={`A costo. Total ${pesosC(d.valor_total)}`}>
          <BarrasH filas={d.cubetas.map(c => ({ nombre: c.nombre, valor: c.valor, color: col[c.cubeta] }))} formato={pesosC} />
        </Grafica>
      </div>
      <div className="vt-grid2">
        <Grafica titulo="Mayor valor detenido" subtitulo={`Más de ${d.exceso_meses} meses de cobertura o sin demanda en el plan`}
          acciones={<button className="cl-btn cl-btn--ghost" onClick={() => descargarCsv('exceso_inventario.csv', [{ t: 'SKU', k: 'sku' }, { t: 'Descripción', k: 'descripcion' }, { t: 'Disponible', k: 'disponible' }, { t: 'Cobertura meses', k: 'cobertura_meses' }, { t: 'Valor', k: 'valor' }], d.exceso)}>CSV</button>}>
          {d.exceso.length ? <TablaSimple filas={d.exceso.slice(0, 10)} columnas={[{ k: 'sku', t: 'SKU' }, { k: 'disponible', t: 'Disponible', num: true, f: f => num(f.disponible) },
            { k: 'cobertura_meses', t: 'Meses', num: true, f: f => f.cobertura_meses == null ? 'Sin demanda' : num(f.cobertura_meses) }, { k: 'valor', t: 'Valor', num: true, f: f => pesos(f.valor) }]} /> : <p className="cl-muted">Sin excesos.</p>}
        </Grafica>
        <Grafica titulo="Riesgo de quiebre" subtitulo="Menos de un mes de cobertura, ordenados por demanda">
          {d.riesgo.length ? <TablaSimple filas={d.riesgo.slice(0, 10)} columnas={[{ k: 'sku', t: 'SKU' }, { k: 'disponible', t: 'Disponible', num: true, f: f => num(f.disponible) },
            { k: 'demanda_mensual', t: 'Demanda al mes', num: true, f: f => num(f.demanda_mensual) }, { k: 'cobertura_meses', t: 'Meses', num: true, f: f => num(f.cobertura_meses) }]} /> : <p className="cl-muted">Ningún SKU en riesgo.</p>}
        </Grafica>
      </div>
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
      <div className="vt-grid2">
        <Grafica titulo="Por motivo" subtitulo="Monto de venta perdida">
          {d.por_motivo.length ? <BarrasH filas={d.por_motivo.map(x => ({ nombre: x.nombre, valor: x.monto }))} formato={pesosC} /> : <p className="cl-muted">Sin datos.</p>}
        </Grafica>
        <Grafica titulo="Por canal" subtitulo="Monto de venta perdida">
          {d.por_canal.length ? <BarrasH filas={d.por_canal.map(x => ({ nombre: x.canal, valor: x.monto }))} formato={pesosC} color="var(--serie-2)" /> : <p className="cl-muted">Sin datos.</p>}
        </Grafica>
      </div>
      {d.top_skus.length > 0 && <Grafica titulo="SKU con más venta perdida" subtitulo="Candidatos a subir su stock de seguridad">
        <TablaSimple filas={d.top_skus} columnas={[{ k: 'sku', t: 'SKU' }, { k: 'descripcion', t: 'Descripción' }, { k: 'cantidad', t: 'Piezas', num: true, f: f => num(f.cantidad) }, { k: 'monto', t: 'Monto', num: true, f: f => pesos(f.monto) }]} />
      </Grafica>}
    </div>
  )
}

const NOMBRES_CUAD = { estrella: 'Estrellas', volumen: 'Volumen', joya: 'Joyas', revisar: 'Por revisar' }

function Margen() {
  const { datos: d, error, reintentar } = useDatos(() => api.rMargen(), [])
  const [cuad, setCuad] = useState('estrella')
  if (error) return <Fallo error={error} onReintentar={reintentar} />
  if (!d) return <Cargando />
  const utilTotal = d.cuadrantes.reduce((a, c) => a + c.utilidad, 0) || 1
  const lista = d.skus.filter(x => x.cuadrante === cuad)
  const cols = [{ t: 'SKU', k: 'sku' }, { t: 'Descripción', k: 'descripcion' }, { t: 'Grupo', v: f => NOMBRES_CUAD[f.cuadrante] }, { t: 'Piezas 12 meses', k: 'piezas' },
    { t: 'Venta', k: 'venta' }, { t: 'Utilidad', k: 'utilidad' }, { t: 'Margen', v: f => Math.round(f.margen * 100) + ' %' }, { t: 'Estado de stock', k: 'semaforo' }]
  return (
    <div className="vt-stack">
      <Lecturas items={d.lecturas} />
      <div className="cl-kpis">
        {d.cuadrantes.map(c => (
          <button key={c.cuadrante} type="button" className={'cl-kpi vz-cuad' + (cuad === c.cuadrante ? ' is-sel' : '')} onClick={() => setCuad(c.cuadrante)} style={{ borderTopColor: COLOR_CUADRANTE[c.cuadrante] }}>
            <div className="cl-kpi__label">{c.nombre} · {c.descripcion.toLowerCase()}</div>
            <div className="cl-kpi__value">{num(c.skus, 0)} <small className="cl-muted" style={{ fontSize: 14 }}>SKU</small></div>
            <div className="cl-kpi__note">{Math.round(c.utilidad / utilTotal * 100)} % de la utilidad · {pesosC(c.utilidad)}</div>
          </button>
        ))}
      </div>
      {d.skus.length > 0 && <Grafica titulo="Margen contra piezas vendidas" subtitulo={`Últimos 12 meses (${mesCorto(d.desde)} a ${mesCorto(d.hasta)}). Cortes: ${num(d.corte_volumen, 0)} piezas al año y ${Math.round(d.corte_margen * 100)} % de margen.`}
        ayuda={<><p>Cada punto es un producto. Más a la derecha, más piezas vendidas; más arriba, más margen sobre su costo actual.</p>
          <p>Las líneas punteadas dividen los cuatro grupos: arriba a la derecha las <Termino id="estrella">estrellas</Termino>, que no deben faltar. El corte de piezas es la mediana de los productos con venta y el de margen es el margen promedio de toda la venta.</p></>}
        tabla={<TablaSimple filas={d.skus} columnas={[{ k: 'sku', t: 'SKU' }, { k: 'cuadrante', t: 'Grupo', f: f => NOMBRES_CUAD[f.cuadrante] }, { k: 'piezas', t: 'Piezas', num: true, f: f => num(f.piezas, 0) }, { k: 'margen', t: 'Margen', num: true, f: f => pct(f.margen) }, { k: 'utilidad', t: 'Utilidad', num: true, f: f => pesos(f.utilidad) }]} />}>
        <DispersionMargen puntos={d.skus} corteX={d.corte_volumen} corteY={d.corte_margen} nombres={NOMBRES_CUAD} />
      </Grafica>}
      <Grafica titulo={`${NOMBRES_CUAD[cuad]}: ${d.cuadrantes.find(c => c.cuadrante === cuad)?.accion || ''}`} subtitulo="Ordenados por utilidad. Elige otro grupo en los recuadros de arriba."
        acciones={<button className="cl-btn cl-btn--ghost" onClick={() => descargarCsv('matriz_margen_rotacion.csv', cols, d.skus)}>CSV</button>}>
        {lista.length ? <TablaSimple filas={lista.slice(0, 50)} columnas={[{ k: 'sku', t: 'SKU' }, { k: 'descripcion', t: 'Descripción' }, { k: 'piezas', t: 'Piezas 12 meses', num: true, f: f => num(f.piezas, 0) },
          { k: 'margen', t: 'Margen', num: true, f: f => pct(f.margen) }, { k: 'utilidad', t: 'Utilidad', num: true, f: f => pesos(f.utilidad) }, { k: 'semaforo', t: 'Stock', f: f => <Semaforo valor={f.semaforo} /> }]} />
          : <p className="cl-muted">Ningún producto en este grupo.</p>}
      </Grafica>
      {d.sin_costo_total > 0 && <p className="vt-nota">Sin costo registrado ({d.sin_costo_total}): {d.sin_costo.slice(0, 20).join(', ')}{d.sin_costo_total > 20 ? '...' : ''}. Captura su costo en Odoo para clasificarlos.</p>}
    </div>
  )
}

function AbcXyz() {
  const { datos: d, error, reintentar } = useDatos(() => api.rAbcXyz(), [])
  const [sel, setSel] = useState('AX')
  if (error) return <Fallo error={error} onReintentar={reintentar} />
  if (!d) return <Cargando />
  const c = d.celdas.find(x => x.celda === sel)
  return (
    <div className="vt-stack">
      <Lecturas items={d.lecturas} />
      {d.celdas.length > 0 && <div className="vt-grid2" style={{ gridTemplateColumns: 'minmax(320px, 3fr) minmax(260px, 2fr)' }}>
        <Grafica titulo="Matriz de valor y estabilidad" subtitulo={<><Termino id="abc">ABC</Termino> por monto de 12 meses y <Termino id="xyz">XYZ</Termino> por estabilidad. El color más intenso es más monto.</>}
          ayuda={<><p>Arriba a la izquierda (AX) están los productos importantes y fáciles de pronosticar. Abajo a la derecha (CZ), los de poco valor y venta errática.</p><p>Haz clic en una celda para ver la política sugerida.</p></>}
          tabla={<TablaSimple filas={d.celdas} columnas={[{ k: 'celda', t: 'Celda' }, { k: 'skus', t: 'SKU', num: true }, { k: 'monto', t: 'Monto 12 meses', num: true, f: f => pesos(f.monto) }, { k: 'politica', t: 'Política sugerida' }]} />}>
          <MatrizABCXYZ celdas={d.celdas} formato={pesosC} elegida={sel} onElegir={setSel} />
        </Grafica>
        {c && <section className="cl-card vz-card">
          <h3 style={{ margin: 0 }}>Celda {c.celda}</h3>
          <p className="cl-muted" style={{ margin: 0 }}>{num(c.skus, 0)} SKU · {pesosC(c.monto)} en 12 meses</p>
          <p style={{ lineHeight: '22px' }}><strong>Política sugerida:</strong> {c.politica}</p>
          {c.ejemplos.length > 0 && <p className="vt-nota">Ejemplos: {c.ejemplos.join(', ')}</p>}
        </section>}
      </div>}
    </div>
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
      <div className="no-print"><Pestanas valor={tab} onChange={setTab} opciones={[['resumen', 'Resumen ejecutivo'], ['precision', 'Precisión del forecast'], ['margen', 'Margen y rotación'], ['inventario', 'Salud del inventario'], ['perdidas', 'Ventas perdidas'], ['abc', 'Matriz ABC-XYZ']]} /></div>
      {tab === 'resumen' && <Resumen />}
      {tab === 'precision' && <Precision />}
      {tab === 'margen' && <Margen />}
      {tab === 'inventario' && <Inventario />}
      {tab === 'perdidas' && <Perdidas />}
      {tab === 'abc' && <AbcXyz />}
    </div>
  )
}
