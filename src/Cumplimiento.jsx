// Cumplimiento del plan por canal: lo planeado (forecast oficial + ajustes aprobados al inicio del mes) contra lo facturado,
// en piezas y en pesos, y si la venta corresponde a los productos planeados.
import { useState } from 'react'
import { api } from './api.js'
import { useDatos, Cargando, Fallo, Tabla, Modal, Segmentos, num, pesosCorto, pct, mesCorto, descargarCsv } from './ui.jsx'
import { Lecturas } from './charts.jsx'

const BADGE = { cumplio: 'cl-badge--completado', supero: 'cl-badge--tar', mezcla_distinta: 'cl-badge--pendiente', debajo: 'cl-badge--error', sin_plan: 'cl-badge--pendiente' }
const CORTO = { cumplio: 'Cumplió', supero: 'Superó', mezcla_distinta: 'Monto con otra mezcla', debajo: 'Por debajo', sin_plan: 'Sin plan' }
const EST_SKU = { cumplido: 'Cumplido', excedido: 'Excedido', faltante: 'Faltante', sin_venta: 'Sin venta', no_planeado: 'No planeado' }

// los últimos 12 meses cerrados (el mes en curso no cuenta)
function mesesCerrados() {
  const out = []
  const h = new Date()
  for (let k = 1; k <= 12; k++) { const d = new Date(h.getFullYear(), h.getMonth() - k, 1); out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`) }
  return out
}

const Estado = ({ e, txt }) => <span className={'cl-badge ' + (BADGE[e] || '')} title={txt}>{CORTO[e] || e}</span>
const pc = (v) => v == null ? '-' : Math.round(v * 100) + ' %'

export default function Cumplimiento() {
  const meses = mesesCerrados()
  const [fin, setFin] = useState(meses[0])
  const [ventana, setVentana] = useState('1')
  const [corte, setCorte] = useState('inicio')
  const [canal, setCanal] = useState(null)
  const d = useDatos(() => api.rCumplimiento(fin, ventana, corte), [fin, ventana, corte])
  const t = d.datos?.total
  const columnas = [
    { k: 'canal', t: 'Canal' },
    { k: 'estado', t: 'Resultado', sinOrden: true, f: c => <Estado e={c.estado} txt={c.estado_txt} /> },
    { k: 'plan_q', t: 'Plan (piezas)', num: true, f: c => num(c.plan_q, 0) },
    { k: 'real_q', t: 'Vendido (piezas)', num: true, f: c => num(c.real_q, 0) },
    { k: 'cumpl_q', t: '% piezas', num: true, f: c => pc(c.cumpl_q) },
    { k: 'plan_m', t: 'Plan (pesos)', num: true, f: c => pesosCorto(c.plan_m) },
    { k: 'real_m', t: 'Facturado (pesos)', num: true, f: c => pesosCorto(c.real_m) },
    { k: 'cumpl_m', t: '% pesos', num: true, f: c => pc(c.cumpl_m) },
    { k: 'mezcla', t: 'Productos planeados que se vendieron', num: true, f: c => pc(c.mezcla) },
    { k: 'exactitud', t: 'Exactitud', num: true, f: c => pc(c.exactitud) },
    { k: 'ajustes', t: 'Ajustes', num: true, f: c => c.ajustes ? `${c.ajustes} (↑${c.suben} ↓${c.bajan})` : '-' },
  ]
  return (
    <div className="vt-stack">
      <div className="cl-filters">
        <div className="cl-field"><label htmlFor="cu-mes">Mes</label>
          <select id="cu-mes" className="cl-input" value={fin} onChange={e => setFin(e.target.value)}>{meses.map(m => <option key={m} value={m}>{mesCorto(m)}</option>)}</select></div>
        <div className="cl-field"><label>Periodo</label>
          <Segmentos etiqueta="Periodo" valor={ventana} onChange={setVentana} opciones={[['1', 'Un mes'], ['3', '3 meses'], ['6', '6 meses']]} /></div>
        <div className="cl-field"><label>Plan contra el que se mide</label>
          <Segmentos etiqueta="Plan" valor={corte} onChange={setCorte} opciones={[['inicio', 'Al inicio del mes'], ['final', 'Con ajustes posteriores']]} /></div>
        <span className="cl-spacer" />
        {d.datos?.canales?.length > 0 && <button className="cl-btn" onClick={() => descargarCsv('cumplimiento_por_canal.csv', [
          { t: 'Canal', k: 'canal' }, { t: 'Resultado', v: c => CORTO[c.estado] }, { t: 'Plan piezas', k: 'plan_q' }, { t: 'Vendido piezas', k: 'real_q' }, { t: '% piezas', v: c => c.cumpl_q == null ? '' : Math.round(c.cumpl_q * 100) },
          { t: 'Plan pesos', k: 'plan_m' }, { t: 'Facturado pesos', k: 'real_m' }, { t: '% pesos', v: c => c.cumpl_m == null ? '' : Math.round(c.cumpl_m * 100) },
          { t: '% productos planeados vendidos', v: c => c.mezcla == null ? '' : Math.round(c.mezcla * 100) }, { t: 'Ventas fuera de plan (pesos)', k: 'fuera_plan_m' },
          { t: 'Exactitud %', v: c => c.exactitud == null ? '' : Math.round(c.exactitud * 100) }, { t: 'Ajustes', k: 'ajustes' }], d.datos.canales)}>Descargar CSV</button>}
      </div>
      {d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : !d.datos ? <Cargando /> : <>
        <Lecturas items={d.datos.lecturas} />
        {d.datos.sin_forecast.length > 0 && <p className="vt-nota">Sin plan de referencia en: {d.datos.sin_forecast.map(mesCorto).join(', ')} (no había forecast calculado el mes anterior, o sus valores ya se depuraron).</p>}
        {d.datos.canales.length > 0 && <>
          <div className="cl-kpis">
            <div className="cl-kpi"><div className="cl-kpi__label">Resultado general</div><div className="cl-kpi__value" style={{ fontSize: 20 }}><Estado e={t.estado} txt={t.estado_txt} /></div></div>
            <div className="cl-kpi"><div className="cl-kpi__label">Piezas vendidas / planeadas</div><div className="cl-kpi__value">{pc(t.cumpl_q)}</div><div className="cl-kpi__note">{num(t.real_q, 0)} de {num(t.plan_q, 0)}</div></div>
            <div className="cl-kpi"><div className="cl-kpi__label">Pesos facturados / planeados</div><div className="cl-kpi__value">{pc(t.cumpl_m)}</div><div className="cl-kpi__note">{pesosCorto(t.real_m)} de {pesosCorto(t.plan_m)}</div></div>
            <div className="cl-kpi"><div className="cl-kpi__label">Productos planeados que se vendieron</div><div className="cl-kpi__value">{pc(t.mezcla)}</div><div className="cl-kpi__note">{pesosCorto(t.fuera_plan_m)} vendidos fuera del plan</div></div>
            <div className="cl-kpi"><div className="cl-kpi__label">Exactitud del plan</div><div className="cl-kpi__value">{pc(t.exactitud)}</div>
              <div className="cl-kpi__note">{t.mejora_ajustes == null ? 'sin ajustes' : `ajustes ${t.mejora_ajustes > 0 ? 'mejoraron' : 'empeoraron'} ${Math.abs(t.mejora_ajustes * 100).toFixed(1)} pts`}</div></div>
          </div>
          <section className="cl-card">
            <h3 style={{ marginTop: 0 }}>Cumplimiento por canal</h3>
            <p className="cl-help">Cumplió = vendió lo planeado en piezas y pesos con los mismos productos (±{Math.round(d.datos.tolerancia * 100)} %). Monto con otra mezcla = alcanzó los pesos pero no con los productos planeados (menos de {Math.round(d.datos.umbral_mezcla * 100)} % de las piezas planeadas). Haz clic en un canal para ver sus productos y los motivos de cada ajuste.</p>
            <Tabla columnas={columnas} filas={d.datos.canales} buscar={false} tope={50} alClic={c => setCanal(c.canal)} vacio="Sin canales." />
          </section>
        </>}
      </>}
      {canal && <Detalle canal={canal} fin={fin} ventana={ventana} corte={corte} onCerrar={() => setCanal(null)} />}
    </div>
  )
}

function Detalle({ canal, fin, ventana, corte, onCerrar }) {
  const d = useDatos(() => api.rCumplimientoDetalle(canal, fin, ventana, corte), [canal, fin, ventana, corte])
  const cols = [
    { k: 'sku', t: 'SKU', f: f => <><strong>{f.sku}</strong>{f.descripcion && <div className="vt-nota vt-desc">{f.descripcion}</div>}</> },
    { k: 'estado', t: 'Resultado', sinOrden: true, f: f => EST_SKU[f.estado] },
    { k: 'estadistico', t: 'Forecast sistema', num: true, f: f => num(f.estadistico, 0) },
    { k: 'plan_q', t: 'Plan', num: true, f: f => <span className={f.ajustado ? 'vt-ajustado' : ''}>{num(f.plan_q, 0)}</span> },
    { k: 'real_q', t: 'Vendido', num: true, f: f => num(f.real_q, 0) },
    { k: 'dif_q', t: 'Diferencia', num: true, f: f => (f.dif_q > 0 ? '+' : '') + num(f.dif_q, 0) },
    { k: 'plan_m', t: 'Plan (pesos)', num: true, f: f => pesosCorto(f.plan_m) },
    { k: 'real_m', t: 'Facturado', num: true, f: f => pesosCorto(f.real_m) },
    { k: 'dif_m', t: 'Dif. pesos', num: true, f: f => (f.dif_m > 0 ? '+' : '') + pesosCorto(f.dif_m) },
    { k: 'motivo', t: 'Motivo del ajuste', sinOrden: true, f: f => f.ajustado ? <span title={f.referencia || ''}>{f.motivo} <span className="vt-nota">({f.ajusto})</span></span> : '' },
  ]
  return (
    <Modal titulo={`${canal} · ${d.datos?.periodos?.map(mesCorto).join(', ') || ''}`} onCerrar={onCerrar} ancho={1100} acciones={<button className="cl-btn" onClick={onCerrar}>Cerrar</button>}>
      {d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : !d.datos ? <Cargando /> : <>
        <p className="cl-muted">Ordenado por la diferencia en pesos. En azul, el plan que Planeación ajustó. Ventas de productos no planeados: <strong>{pesosCorto(d.datos.no_planeado_m)}</strong>.</p>
        <Tabla columnas={cols} filas={d.datos.filas} buscar tope={50} vacio="Sin productos en este periodo." />
      </>}
    </Modal>
  )
}
