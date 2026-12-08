import { Link } from 'react-router-dom'
import { api } from './api.js'
import { useDatos, Cargando, Fallo, num, fechaMx, Semaforo } from './ui.jsx'

const NOMBRE_ERP = { ODOO: 'Odoo', SAP: 'SAP', R1: 'Retail ONE' }

function Kpi({ etiqueta, valor, nota, a }) {
  const cuerpo = <><div className="cl-kpi__label">{etiqueta}</div><div className="cl-kpi__value">{valor}</div>{nota && <div className="cl-kpi__note">{nota}</div>}</>
  return a ? <Link to={a} className="cl-kpi" style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}>{cuerpo}</Link> : <div className="cl-kpi">{cuerpo}</div>
}

export default function Tablero() {
  const { datos: d, error, cargando, reintentar } = useDatos(() => api.tablero(), [])
  if (error) return <Fallo error={error} onReintentar={reintentar} />
  if (cargando && !d) return <Cargando />
  const s = d.semaforo
  return (
    <div className="vt-stack">
      <div className="cl-pagehead"><h1>Tablero</h1>
        <span className="cl-muted">{d.forecast ? `Forecast vigente: calculado el ${fechaMx(d.forecast.fecha)} con historia hasta ${d.forecast.ultimo_mes_cerrado}` : 'Aún no hay forecast calculado'}</span>
      </div>
      <div className="cl-kpis">
        <Kpi etiqueta="Sin stock" valor={num(s.sin_stock, 0)} nota="SKU con demanda en el plan" a="/compras" />
        <Kpi etiqueta="En stock de seguridad" valor={num(s.en_seguridad, 0)} nota="Reponer con urgencia" a="/compras" />
        <Kpi etiqueta="Por reordenar" valor={num(s.reordenar, 0)} nota="Bajo el punto de reorden" a="/compras" />
        <Kpi etiqueta="Ventas atípicas por revisar" valor={num(d.atipicas_pendientes, 0)} nota={`${d.atipicas_no_notificadas} sin aviso previo del canal`} a="/eventos" />
        <Kpi etiqueta="Ajustes por aprobar" valor={num(d.ajustes_pendientes, 0)} a="/forecast" />
        <Kpi etiqueta="Eventos abiertos" valor={num(d.eventos_abiertos, 0)} nota="Licitaciones, Full, gobierno" a="/eventos" />
      </div>
      <div className="vt-grid2">
        <section className="cl-card">
          <h2 style={{ marginTop: 0 }}>Datos al día</h2>
          {d.cargas.map(c => (
            <div key={c.erp} className="vt-alerta">
              <span className={'cl-badge ' + (c.vencida ? 'cl-badge--error' : 'cl-badge--completado')}>{c.vencida ? 'Vencida' : 'Al día'}</span>
              <span className="vt-grow"><strong>{NOMBRE_ERP[c.erp]}</strong> · último corte {fechaMx(c.ultimo_corte)}{c.dias != null ? ` (hace ${c.dias} días)` : ''}</span>
            </div>
          ))}
          <div className="vt-alerta">
            <span className={'cl-badge ' + (d.ventas_perdidas_semana.cerrada ? 'cl-badge--completado' : 'cl-badge--pendiente')}>{d.ventas_perdidas_semana.cerrada ? 'Cerrada' : 'Sin cerrar'}</span>
            <span className="vt-grow"><strong>Ventas perdidas</strong> · semana {d.ventas_perdidas_semana.semana}</span>
            {!d.ventas_perdidas_semana.cerrada && <Link to="/perdidas" className="cl-btn">Ir a capturar</Link>}
          </div>
        </section>
        <section className="cl-card">
          <h2 style={{ marginTop: 0 }}>Reposición urgente de stock de seguridad</h2>
          {d.urgentes.length === 0 ? <p className="cl-muted">Ningún SKU por debajo de su stock de seguridad.</p> : d.urgentes.map(f => (
            <div key={f.sku} className="vt-alerta">
              <Semaforo valor={f.semaforo} />
              <span className="vt-grow"><strong>{f.sku}</strong> {f.descripcion}<br /><span className="vt-nota">Disponible {num(f.disponible)} · SS {num(f.stock_seguridad)} · en camino {num(f.en_camino)}</span></span>
              <strong>{num(f.linea_urgente)} urgentes</strong>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
