import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from './api.js'
import ClerbotComenta from './ClerbotComenta.jsx'
import { useDatos, useRetardo, Cargando, Fallo, Tabla, SelCanal, Semaforo, EstadoPolitica, ESTADOS_POLITICA, Segmentos, Encabezado, Termino, num, pesos, pesosCorto, fechaMx, descargarCsv } from './ui.jsx'

const NOMBRE_ERP = { ODOO: 'Odoo', SAP: 'SAP', R1: 'Retail ONE' }
const VEREDICTO = { rentable: ['cl-badge--completado', 'Rentable'], marginal: ['cl-badge--pendiente', 'Marginal'], no_rentable: ['cl-badge--error', 'No rentable'], sin_dato: ['cl-badge--neutro', 'Sin dato'] }
const NOTA_ESTADO = {
  quiebre: 'Existencia en cero con demanda: se pierde venta hoy.', urge_anticipar: 'La existencia se acaba antes de que llegue la OC: adelantar el embarque, no comprar más.',
  critico: 'Ya se consumió la reserva de seguridad: ordenar en esta revisión.', ordenar: 'En punto de reorden: colocar orden.',
  ok: 'Dentro de rango.', sobreinventario: 'Arriba del máximo: no comprar; considerar traspaso o liquidar.', sin_dato: 'Sin pronóstico ni existencia.',
}
const pctx = (v) => v == null ? '-' : `${(v * 100).toLocaleString('es-MX', { maximumFractionDigits: 1 })} %`

function Veredicto({ p }) {
  const [c, t] = VEREDICTO[p.veredicto] || VEREDICTO.sin_dato
  return <span className={'cl-badge ' + c} title={p.rentabilidad != null ? `Margen anual ${pesos(p.margen_anual)} / costo de almacenar ${pesos(p.costo_almacenar_anual)}` : 'Sin margen o sin costo'}>{p.rentabilidad != null ? `${num(p.rentabilidad, 1)}× ` : ''}{t}</span>
}

export default function Compras() {
  const [sp, setSp] = useSearchParams()
  const vista = sp.get('vista') === 'odoo' ? 'odoo' : 'politica'
  const [texto, setTexto] = useState('')
  const [solo, setSolo] = useState(true)
  const [estrellas, setEstrellas] = useState(sp.get('estrellas') === '1')
  const [estado, setEstado] = useState('')
  const [factor, setFactor] = useState('100')
  const [canal, setCanal] = useState('')
  const t = useRetardo(texto)
  const fd = useRetardo(factor)
  const f = Math.max(0, Number(fd) || 0) / 100
  const [limite, setLimite] = useState(300)
  const consulta = (lim) => ({ texto: t, solo_alertas: solo, solo_estrellas: estrellas, factor: f === 1 ? '' : f, canal_factor: f === 1 ? '' : canal, vista, estado: vista === 'politica' ? estado : '', limite: lim })
  const d = useDatos(() => api.compras(consulta(limite)), [t, solo, estrellas, f, canal, vista, estado, limite])
  const [bajando, setBajando] = useState(false)
  const cambiarVista = (v) => { const n = new URLSearchParams(sp); n.set('vista', v); setSp(n, { replace: true }) }

  // el servidor ya filtra, ordena y cuenta; aqui solo se muestra
  const filas = d.datos?.filas || []
  const conteo = d.datos?.conteo || {}
  const resumen = d.datos?.resumen

  const colOdoo = [
    { k: 'semaforo', t: 'Estado', f: x => <Semaforo valor={x.semaforo} /> },
    { k: 'sku', t: 'SKU' }, { k: 'cuadrante', t: 'Grupo', v: x => x.cuadrante === 'estrella' ? 'Estrella' : '', f: x => x.cuadrante === 'estrella' ? <span className="cl-badge cl-badge--tar">Estrella</span> : '' },
    { k: 'descripcion', t: 'Descripción' },
    { k: 'disponible', t: 'Disponible', num: true, f: x => num(x.disponible) },
    { k: 'stock_seguridad', t: 'Stock de seguridad (Odoo)', num: true, f: x => num(x.stock_seguridad) },
    { k: 'ss_sugerido', t: 'SS sugerido', num: true, f: x => <span title={`Nivel de servicio ${pctx(x.nivel_servicio)}`}>{num(x.ss_sugerido, 0)}{x.ss_evaluacion === 'bajo' ? <span className="cl-badge cl-badge--error" style={{ marginLeft: 6 }}>Bajo</span> : x.ss_evaluacion === 'alto' ? <span className="cl-badge cl-badge--neutro" style={{ marginLeft: 6 }}>Alto</span> : null}</span> },
    { k: 'en_camino', t: 'En camino', num: true, f: x => <span title={x.en_camino_cotizado ? `Incluye ${num(x.en_camino_cotizado)} en cotización de compra` : ''}>{num(x.en_camino)}{x.en_camino_cotizado ? ' *' : ''}</span> },
    { k: 'demanda_cobertura', t: 'Demanda del periodo', num: true, f: x => num(x.demanda_cobertura) },
    { k: 'linea_demanda', t: 'Compra por demanda', num: true, f: x => num(x.linea_demanda) },
    { k: 'linea_urgente', t: 'Urgente (reponer SS)', num: true, f: x => x.linea_urgente > 0 ? <strong>{num(x.linea_urgente)}</strong> : '0' },
    { k: 'total', t: 'Total sugerido', num: true, f: x => <strong>{num(x.total)}</strong> },
    { k: 'monto_estimado', t: 'Monto estimado', num: true, f: x => pesos(x.monto_estimado) },
    { k: 'sugerencia', t: 'Nota', f: x => <>{x.sugerencia}{x.reglas_odoo_automaticas > 0 && <span className="vt-nota"> Ojo: la regla de Odoo está en automático (puede generar compra sola).</span>}</> },
  ]
  const colPol = [
    { k: 'estado', t: 'Qué hacer', v: x => ESTADOS_POLITICA[x.politica.estado], f: x => <EstadoPolitica valor={x.politica.estado} /> },
    { k: 'sku', t: 'SKU' }, { k: 'cuadrante', t: 'Grupo', v: x => x.cuadrante === 'estrella' ? 'Estrella' : '', f: x => x.cuadrante === 'estrella' ? <span className="cl-badge cl-badge--tar">Estrella</span> : '' },
    { k: 'descripcion', t: 'Descripción', f: x => <span className="vt-celda-larga">{x.descripcion}</span> },
    { k: 'ns', t: 'Nivel de servicio', num: true, v: x => x.politica.nivel_servicio, f: x => <span title={x.politica.base_nivel_servicio === 'margen' ? `Por margen: ${pesos(x.politica.margen_unitario)} por pieza` : x.politica.base_nivel_servicio === 'clase_abc' ? `Sin margen: se usa el de la clase ${x.clase_abc}` : 'Margen no positivo: se usa el mínimo'}>{pctx(x.politica.nivel_servicio)}</span> },
    { k: 'disponible', t: 'Existencia', num: true, f: x => num(x.disponible) },
    { k: 'en_camino', t: 'En camino', num: true, f: x => x.en_camino ? <span title={(x.politica.meses_a_llegada != null ? `Primera llegada en ${num(x.politica.meses_a_llegada, 1)} meses. ` : '') + (x.en_camino_cotizado ? `Incluye ${num(x.en_camino_cotizado)} en cotización de compra` : '')}>{num(x.en_camino)}{x.en_camino_cotizado ? ' *' : ''}</span> : '0' },
    { k: 'ss', t: 'Stock de seguridad', num: true, v: x => x.politica.stock_seguridad, f: x => <span title={`Variación usada: ${num(x.politica.sigma_mensual, 1)} piezas/mes (${x.politica.fuente_sigma === 'error_forecast' ? 'error real del forecast' : 'variación de la venta'}); tiempo de entrega ${num(x.politica.lead_time, 1)} meses`}>{num(x.politica.stock_seguridad, 0)}</span> },
    { k: 'minimo', t: 'Mínimo', num: true, v: x => x.politica.minimo, f: x => num(x.politica.minimo, 0) },
    { k: 'maximo', t: 'Máximo', num: true, v: x => x.politica.maximo, f: x => num(x.politica.maximo, 0) },
    { k: 'compra', t: 'Comprar (pzas)', num: true, v: x => x.politica.compra_sugerida, f: x => x.politica.compra_sugerida > 0 ? <strong title={x.politica.sobrecompra_moq > 0 ? `Incluye ${num(x.politica.sobrecompra_moq, 0)} de sobrecompra por MOQ` : ''}>{num(x.politica.compra_sugerida, 0)}</strong> : '0' },
    { k: 'valor', t: 'Valor de la compra', num: true, v: x => x.politica.valor_compra, f: x => pesos(x.politica.valor_compra) },
    { k: 'rent', t: 'Rentabilidad', v: x => x.politica.rentabilidad, f: x => <Veredicto p={x.politica} /> },
    { k: 'nota', t: 'Nota', v: x => NOTA_ESTADO[x.politica.estado], f: x => <span className="vt-celda-larga">{NOTA_ESTADO[x.politica.estado]}{x.politica.sobrecompra_moq > 0 && <span className="vt-nota"> MOQ {num(x.politica.moq, 0)}: sobrecompra de {num(x.politica.sobrecompra_moq, 0)}.</span>}{x.politica.estado === 'sobreinventario' && <span className="vt-nota"> {pesos(x.politica.valor_exceso)} detenidos.</span>}</span> },
  ]
  const columnas = vista === 'odoo' ? colOdoo : colPol
  const csv = vista === 'odoo'
    ? colOdoo.filter(c => c.k !== 'semaforo').map(c => ({ t: c.t, k: c.k })).concat([{ t: 'Estado', k: 'semaforo' }])
    : colPol.map(c => ({ t: c.t, k: c.k, v: c.v }))
  const kpis = ['quiebre', 'urge_anticipar', 'critico', 'ordenar', 'sobreinventario']

  return (
    <div>
      <Encabezado titulo="Requerimiento de compra" sub={<>Dos formas de ver la compra: la <strong>política sugerida</strong> (nivel de servicio por margen, <Termino id="minimo">mínimo</Termino> y <Termino id="maximo">máximo</Termino>) y las <strong>reglas de Odoo</strong> (forecast + reponer el <Termino id="ss">stock de seguridad</Termino> de Odoo). Compras tiene la última palabra.</>} />
      <div className="vt-barra">
        <Segmentos etiqueta="Vista" valor={vista} onChange={cambiarVista} opciones={[['politica', 'Política sugerida'], ['odoo', 'Reglas de Odoo']]} />
      </div>
      <div className="cl-filters">
        <div className="cl-field"><label htmlFor="ct">SKU</label><input id="ct" className="cl-input" value={texto} onChange={e => setTexto(e.target.value)} placeholder="Parte del SKU" /></div>
        {vista === 'politica' && <div className="cl-field"><label htmlFor="ce">Qué hacer</label>
          <select id="ce" className="cl-input" value={estado} onChange={e => setEstado(e.target.value)}><option value="">Todos</option>{Object.entries(ESTADOS_POLITICA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>}
        <label className="vt-check"><input type="checkbox" checked={solo} onChange={e => setSolo(e.target.checked)} />Solo SKU que requieren acción</label>
        <label className="vt-check"><input type="checkbox" checked={estrellas} onChange={e => setEstrellas(e.target.checked)} />Solo <Termino id="estrella">estrellas</Termino></label>
        <div className="cl-field"><label htmlFor="cf">Simular demanda (%)</label><input id="cf" type="number" min="0" max="500" step="5" className="cl-input" value={factor} onChange={e => setFactor(e.target.value)} /></div>
        {f !== 1 && <SelCanal id="cc" etiqueta="Aplicar a" valor={canal} onChange={setCanal} />}
        <span className="cl-spacer" />
        <button className="cl-btn" disabled={!filas.length || bajando} onClick={async () => {
          setBajando(true)
          try { const todo = await api.compras(consulta(0)); descargarCsv(vista === 'odoo' ? 'compra_reglas_odoo.csv' : 'compra_politica_sugerida.csv', csv, todo.filas) } finally { setBajando(false) }
        }}>{bajando ? 'Preparando...' : 'Descargar CSV'}</button>
      </div>
      {d.datos && vista === 'politica' && <div className="cl-kpis">
        {kpis.map(k => (
          <button key={k} type="button" className={'cl-kpi vt-kpi-boton' + (estado === k ? ' is-activo' : '')} aria-pressed={estado === k} onClick={() => { setEstado(estado === k ? '' : k); if (estado !== k) setSolo(false) }}>
            <div className="cl-kpi__label">{ESTADOS_POLITICA[k]}</div>
            <div className="cl-kpi__value">{num(conteo[k]?.n || 0, 0)}</div>
            <div className="cl-kpi__note">{k === 'sobreinventario' ? `${pesosCorto(conteo[k]?.monto || 0)} detenidos` : k === 'urge_anticipar' ? 'adelantar embarque' : `${pesosCorto(conteo[k]?.monto || 0)} a comprar`}</div>
          </button>
        ))}
      </div>}
      {resumen && vista === 'odoo' && resumen.filas > 0 && <div className="cl-kpis">
        <div className="cl-kpi"><div className="cl-kpi__label">SKU con compra sugerida</div><div className="cl-kpi__value">{num(resumen.con_compra, 0)}</div><div className="cl-kpi__note">de {num(resumen.filas, 0)} en la vista</div></div>
        <div className="cl-kpi"><div className="cl-kpi__label">Piezas urgentes</div><div className="cl-kpi__value">{num(resumen.urgentes, 0)}</div><div className="cl-kpi__note">para completar stock de seguridad</div></div>
        <div className="cl-kpi"><div className="cl-kpi__label">Monto sugerido</div><div className="cl-kpi__value">{pesosCorto(resumen.monto)}</div><div className="cl-kpi__note">a costo</div></div>
      </div>}
      {vista === 'politica' && <ClerbotComenta pantalla="compras" factor={f} canal={canal} />}
      {f !== 1 && <p className="cl-card" role="status"><strong>Simulación:</strong> demanda del plan al {Math.round(f * 100)} %{canal ? ` solo en ${canal}` : ' en todos los canales'}. No se guarda nada.</p>}
      {d.datos && vista === 'politica' && <p className="vt-nota">Cada SKU tiene su propio <Termino id="ns_optimo">nivel de servicio</Termino> según su margen y lo que cuesta guardarlo. El stock de seguridad usa el error real del forecast y la variación del tiempo de entrega. Se compra hasta el máximo respetando <Termino id="moq">MOQ</Termino> y múltiplo. Los parámetros están en Administración &gt; Política de inventario. Nada se escribe en Odoo.</p>}
      {d.datos && vista === 'odoo' && <p className="vt-nota">Total = demanda de los próximos {d.datos.cobertura_meses} meses del plan + stock de seguridad − disponible − en camino. La parte urgente es lo que falta para completar el stock de seguridad. Cortes de stock: {Object.entries(d.datos.cortes_stock).map(([k, v]) => `${NOMBRE_ERP[k] || k} ${fechaMx(v)}`).join(' · ') || 'sin datos'}.</p>}
      {d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : d.cargando && !d.datos ? <Cargando /> :
        <>
          <Tabla columnas={columnas} filas={filas} vacio={solo ? 'Ningún SKU requiere acción.' : 'Sin resultados.'} />
          {d.datos.total_filas > filas.length && <div className="d-flex align-items-center gap-3 mt-2">
            <span className="vt-nota">Se muestran los {num(filas.length, 0)} más urgentes de {num(d.datos.total_filas, 0)}. El CSV trae todos.</span>
            <button className="cl-btn" onClick={() => setLimite(l => l + 500)}>Cargar 500 más</button>
          </div>}
        </>}
    </div>
  )
}
