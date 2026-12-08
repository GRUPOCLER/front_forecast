import { useState } from 'react'
import { api } from './api.js'
import { useDatos, useRetardo, Cargando, Fallo, Tabla, SelCanal, Semaforo, num, pesos, fechaMx, descargarCsv } from './ui.jsx'

const NOMBRE_ERP = { ODOO: 'Odoo', SAP: 'SAP', R1: 'Retail ONE' }

export default function Compras() {
  const [texto, setTexto] = useState('')
  const [solo, setSolo] = useState(true)
  const [factor, setFactor] = useState('100')
  const [canal, setCanal] = useState('')
  const t = useRetardo(texto)
  const fd = useRetardo(factor)
  const f = Math.max(0, Number(fd) || 0) / 100
  const d = useDatos(() => api.compras({ texto: t, solo_alertas: solo, factor: f === 1 ? '' : f, canal_factor: f === 1 ? '' : canal }), [t, solo, f, canal])
  const columnas = [
    { k: 'semaforo', t: 'Estado', f: x => <Semaforo valor={x.semaforo} /> },
    { k: 'sku', t: 'SKU' }, { k: 'descripcion', t: 'Descripción' },
    { k: 'disponible', t: 'Disponible', num: true, f: x => num(x.disponible) },
    { k: 'stock_seguridad', t: 'Stock de seguridad', num: true, f: x => num(x.stock_seguridad) },
    { k: 'en_camino', t: 'En camino', num: true, f: x => num(x.en_camino) },
    { k: 'demanda_cobertura', t: 'Demanda del periodo', num: true, f: x => num(x.demanda_cobertura) },
    { k: 'linea_demanda', t: 'Compra por demanda', num: true, f: x => num(x.linea_demanda) },
    { k: 'linea_urgente', t: 'Urgente (reponer SS)', num: true, f: x => x.linea_urgente > 0 ? <strong>{num(x.linea_urgente)}</strong> : '0' },
    { k: 'total', t: 'Total sugerido', num: true, f: x => <strong>{num(x.total)}</strong> },
    { k: 'monto_estimado', t: 'Monto estimado', num: true, f: x => pesos(x.monto_estimado) },
    { k: 'sugerencia', t: 'Nota', f: x => <>{x.sugerencia}{x.reglas_odoo_automaticas > 0 && <span className="vt-nota"> Ojo: la regla de Odoo está en automático (puede generar compra sola).</span>}</> },
  ]
  return (
    <div>
      <div className="cl-pagehead"><h1>Requerimiento de compra</h1></div>
      <div className="cl-filters">
        <div className="cl-field"><label htmlFor="ct">SKU</label><input id="ct" className="cl-input" value={texto} onChange={e => setTexto(e.target.value)} placeholder="Parte del SKU" /></div>
        <label className="vt-check"><input type="checkbox" checked={solo} onChange={e => setSolo(e.target.checked)} />Solo SKU en alerta</label>
        <div className="cl-field"><label htmlFor="cf">Simular demanda (%)</label><input id="cf" type="number" min="0" max="500" step="5" className="cl-input" value={factor} onChange={e => setFactor(e.target.value)} /></div>
        {f !== 1 && <SelCanal id="cc" etiqueta="Aplicar a" valor={canal} onChange={setCanal} />}
        <span className="cl-spacer" />
        <button className="cl-btn" disabled={!d.datos?.filas?.length} onClick={() => descargarCsv('requerimiento_compra.csv', columnas.filter(c => c.k !== 'semaforo').map(c => ({ t: c.t, k: c.k })).concat([{ t: 'Estado', k: 'semaforo' }]), d.datos.filas)}>Descargar CSV</button>
      </div>
      {f !== 1 && <p className="cl-card" role="status"><strong>Simulación:</strong> demanda del plan al {Math.round(f * 100)} %{canal ? ` solo en ${canal}` : ' en todos los canales'}. No se guarda nada.</p>}
      {d.datos && <p className="vt-nota">Total = demanda de los próximos {d.datos.cobertura_meses} meses del plan + stock de seguridad − disponible − en camino. La parte urgente es lo que falta para completar el stock de seguridad. Cortes de stock: {Object.entries(d.datos.cortes_stock).map(([k, v]) => `${NOMBRE_ERP[k] || k} ${fechaMx(v)}`).join(' · ') || 'sin datos'}.</p>}
      {d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : d.cargando && !d.datos ? <Cargando /> :
        <Tabla columnas={columnas} filas={d.datos.filas} vacio={solo ? 'Ningún SKU en alerta.' : 'Sin resultados.'} />}
    </div>
  )
}
