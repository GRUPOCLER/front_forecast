import { ActualizarDatos } from './Actualizar.jsx'
import { useState } from 'react'
import { api, puede } from './api.js'
import { useDatos, Cargando, Fallo, Tabla, SelCanal, SubirArchivo, ErroresCarga, Modal, Encabezado, fechaMx, hoyIso, descargarBlob, useToast, Rejilla, pesos } from './ui.jsx'

const NOMBRE_ERP = { ODOO: 'Odoo', SAP: 'SAP', R1: 'Retail ONE' }

function Resumen({ r }) {
  const partes = [['ventas', 'ventas'], ['stock', 'SKU en stock'], ['oc', 'líneas de OC'], ['seguridad', 'reglas de stock de seguridad']]
    .filter(([k]) => r[k] != null).map(([k, n]) => `${r[k]} ${n}`)
  return <>{partes.join(' · ')}{r.sin_canal ? ` · ${r.sin_canal} sin canal` : ''}{r.sin_homologar_total ? ` · ${r.sin_homologar_total} SKU sin homologar` : ''}</>
}

const MOTIVOS = { no_comercializable: 'No se pueden vender (activos fijos y uso interno)', servicio: 'Servicios', no_inventariable: 'No inventariables', categoria_excluida: 'Categorías excluidas (activos fijos)', codigo_excluido: 'Códigos excluidos (anticipos)', sin_producto: 'Líneas sin producto' }

// Lo que se dejo fuera de la venta y por que, para validar el filtro de productos comercializables
function Excluidas({ e }) {
  const filas = Object.entries(e || {}).filter(([k]) => MOTIVOS[k])
  return (
    <p className="vt-nota">Ventas tomadas de {e?.fuente === 'facturas' ? 'facturas publicadas menos notas de crédito' : 'pedidos confirmados'}.
      {filas.length ? <> Se dejaron fuera: {filas.map(([k, v]) => `${MOTIVOS[k]}: ${v.lineas} líneas, ${pesos(v.monto)}${v.ejemplos?.length ? ` (ej. ${v.ejemplos.join(', ')})` : ''}`).join('; ')}.</> : ' No se dejó fuera nada.'}</p>
  )
}

export default function Cargas() {
  const avisar = useToast()
  const h = useDatos(() => api.historial(), [])
  const fr = useDatos(() => api.frescura(), [])
  const [erp, setErp] = useState('SAP')
  const [corte, setCorte] = useState(hoyIso())
  const [canal, setCanal] = useState('')
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState(null)
  const [res, setRes] = useState(null)
  const [sync, setSync] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  async function subir(a) {
    setSubiendo(true); setError(null)
    try { const r = await api.subirCarga(a, erp, corte, canal); setRes(r); avisar('Archivo cargado.'); h.reintentar(); fr.reintentar() } catch (e) { setError(e) } finally { setSubiendo(false) }
  }
  async function sincronizar() {
    setConfirmar(false); setSync(true)
    try { const r = await api.syncOdoo(36); setRes(r); avisar('Odoo sincronizado.'); h.reintentar(); fr.reintentar() } catch (e) { setError(e) } finally { setSync(false) }
  }
  return (
    <div className="vt-stack">
      <Encabezado titulo="Cargas de información" sub="Odoo se actualiza solo cada día (o cuando lo solicitas). SAP y Retail ONE se cargan cada semana con la plantilla; el responsable designado sube el archivo." />
      <ActualizarDatos />
      {fr.datos && <div className="cl-kpis">{fr.datos.map(c => (
        <div key={c.erp} className="cl-kpi"><div className="cl-kpi__label">{NOMBRE_ERP[c.erp]}</div>
          <div className="cl-kpi__value" style={{ fontSize: 20 }}>{c.ultimo_corte ? fechaMx(c.ultimo_corte) : 'Sin cargas'}</div>
          <div className="cl-kpi__note"><span className={'cl-badge ' + (c.vencida ? 'cl-badge--error' : 'cl-badge--completado')}>{c.vencida ? 'Vencida' : 'Al día'}</span></div></div>))}</div>}
      <Rejilla>
        {puede('planeacion', 'captura') && <section className="cl-card">
          <h2 style={{ marginTop: 0 }}>Archivo semanal SAP o Retail ONE</h2>
          <p className="cl-muted">Una sola plantilla con las hojas VENTAS, STOCK, OC y SEGURIDAD (cada hoja es opcional). Si el archivo trae un error, no se guarda nada.</p>
          <div className="cl-formgrid">
            <div className="cl-field"><label htmlFor="ce">Sistema</label><select id="ce" className="cl-input" value={erp} onChange={e => setErp(e.target.value)}><option value="SAP">SAP</option><option value="R1">Retail ONE</option></select></div>
            <div className="cl-field"><label htmlFor="cc">Fecha de corte del stock</label><input id="cc" type="date" max={hoyIso()} className="cl-input" value={corte} onChange={e => setCorte(e.target.value)} /></div>
            <SelCanal id="cd" etiqueta="Canal por defecto (si la hoja VENTAS no trae CANAL)" valor={canal} onChange={setCanal} todos={false} />
          </div>
          <div className="vt-row" style={{ marginTop: 12 }}>
            <button className="cl-btn" onClick={async () => descargarBlob('plantilla_carga_semanal.xlsx', await api.plantillaCarga())}>Descargar plantilla</button>
            <SubirArchivo etiqueta="Subir archivo" onArchivo={subir} cargando={subiendo} aceptar=".xlsx" />
          </div>
        </section>}
        {puede('planeacion') && <section className="cl-card">
          <h2 style={{ marginTop: 0 }}>Odoo: historial completo</h2>
          <p className="cl-muted">Solo la primera vez o si se corrigieron ventas de meses viejos en Odoo: vuelve a leer 48 meses de ventas facturadas. Para el día a día usa "Solicitar actualización" (3 meses, mucho más rápida). Solo lectura: no cambia nada en Odoo.</p>
          <button className="cl-btn" disabled={sync} onClick={() => setConfirmar(true)}>{sync ? 'Leyendo historial...' : 'Leer historial completo'}</button>
        </section>}
      </Rejilla>
      <ErroresCarga error={error} />
      {res && <div className="cl-card" role="status"><strong>Última carga:</strong> <Resumen r={res} />
        {res.sin_homologar?.length > 0 && <p className="vt-nota">SKU sin homologar (regístralos en Administración &gt; Equivalencias): {res.sin_homologar.slice(0, 30).join(', ')}{res.sin_homologar.length > 30 ? '...' : ''}</p>}
        {res.ventas_excluidas && <Excluidas e={res.ventas_excluidas} />}</div>}
      <section>
        <h2>Historial</h2>
        {h.error ? <Fallo error={h.error} onReintentar={h.reintentar} /> : !h.datos ? <Cargando /> :
          <Tabla filas={h.datos} columnas={[{ k: 'fecha', t: 'Fecha', f: c => fechaMx(c.fecha) }, { k: 'erp', t: 'Origen', f: c => NOMBRE_ERP[c.erp] },
            { k: 'archivo', t: 'Archivo', f: c => c.archivo || 'Sincronización' }, { k: 'corte', t: 'Corte', f: c => fechaMx(c.corte) },
            { k: 'usuario', t: 'Usuario' }, { k: 'resumen', t: 'Resumen', f: c => <Resumen r={c.resumen} /> }]} vacio="Aún no hay cargas." />}
      </section>
      {confirmar && <Modal titulo="Sincronizar Odoo" onCerrar={() => setConfirmar(false)}
        acciones={<><button className="cl-btn" onClick={() => setConfirmar(false)}>Cancelar</button><button className="cl-btn cl-btn--primary" onClick={sincronizar}>Sincronizar</button></>}>
        <p>Se leerán 48 meses de pedidos de Odoo (o los que existan). Puede tardar unos minutos; no cierres la página.</p>
      </Modal>}
    </div>
  )
}
