import { useState } from 'react'
import { api, puede } from './api.js'
import { useDatos, Cargando, Fallo, Tabla, SelCanal, Modal, Pestanas, SubirArchivo, ErroresCarga, num, fechaMx, hoyIso, descargarBlob, useToast } from './ui.jsx'

const MOTIVOS = [['sin_stock', 'Sin stock'], ['apartado_otro_canal', 'Apartado para otro canal'], ['llegada_lejana', 'La mercancía llega muy tarde'], ['otro', 'Otro']]

function Captura({ alGuardar }) {
  const avisar = useToast()
  const vacio = { fecha: hoyIso(), canal: '', vendedor: '', cliente: '', sku: '', cantidad: '', tipo: 'perdida', motivo: 'sin_stock', sku_sustituto: '', comentario: '' }
  const [f, setF] = useState(vacio)
  const [abierto, setAbierto] = useState(false)
  const [subiendo, setSubiendo] = useState(false)
  const [errorCarga, setErrorCarga] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function guardar() {
    try { await api.perdidaCrear(f); avisar('Registro guardado.'); setF({ ...vacio, fecha: f.fecha, canal: f.canal, vendedor: f.vendedor }); alGuardar() } catch (e) { avisar(e.message, 'error') }
  }
  async function subir(a) {
    setSubiendo(true); setErrorCarga(null)
    try { const r = await api.perdidasCargar(a); avisar(`${r.guardados} registros cargados.`); alGuardar() } catch (e) { setErrorCarga(e) } finally { setSubiendo(false) }
  }
  if (!puede('planeacion', 'captura')) return null
  return (
    <div className="cl-filters">
      <button className="cl-btn cl-btn--primary" onClick={() => setAbierto(true)}>Registrar</button>
      <span className="cl-spacer" />
      <button className="cl-btn" onClick={async () => descargarBlob('plantilla_ventas_perdidas.xlsx', await api.perdidasPlantilla())}>Plantilla</button>
      <SubirArchivo etiqueta="Carga masiva" onArchivo={subir} cargando={subiendo} />
      <ErroresCarga error={errorCarga} />
      {abierto && <Modal titulo="Registrar venta perdida o backorder" onCerrar={() => setAbierto(false)} ancho={620}
        acciones={<><button className="cl-btn" onClick={() => setAbierto(false)}>Cerrar</button><button className="cl-btn cl-btn--primary" disabled={!f.canal || !f.sku || !(f.cantidad > 0)} onClick={guardar}>Guardar y registrar otro</button></>}>
        <div className="cl-formgrid">
          <div className="cl-field"><label htmlFor="pf">Fecha</label><input id="pf" type="date" max={hoyIso()} className="cl-input" value={f.fecha} onChange={set('fecha')} /></div>
          <SelCanal id="pc" valor={f.canal} onChange={v => setF({ ...f, canal: v })} todos={false} />
          <div className="cl-field"><label htmlFor="ps">SKU</label><input id="ps" className="cl-input" value={f.sku} onChange={set('sku')} /></div>
          <div className="cl-field"><label htmlFor="pq">Cantidad</label><input id="pq" type="number" min="1" className="cl-input" value={f.cantidad} onChange={set('cantidad')} /></div>
          <div className="cl-field"><label htmlFor="pt">¿El cliente espera?</label><select id="pt" className="cl-input" value={f.tipo} onChange={set('tipo')}><option value="perdida">No: venta perdida</option><option value="backorder">Sí: backorder</option></select></div>
          <div className="cl-field"><label htmlFor="pm">Motivo</label><select id="pm" className="cl-input" value={f.motivo} onChange={set('motivo')}>{MOTIVOS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
          <div className="cl-field"><label htmlFor="pv">Vendedor</label><input id="pv" className="cl-input" value={f.vendedor} onChange={set('vendedor')} /></div>
          <div className="cl-field"><label htmlFor="pcl">Cliente (opcional)</label><input id="pcl" className="cl-input" value={f.cliente} onChange={set('cliente')} /></div>
          <div className="cl-field"><label htmlFor="pss">SKU que se vendió en su lugar</label><input id="pss" className="cl-input" value={f.sku_sustituto} onChange={set('sku_sustituto')} /></div>
        </div>
        <div className="cl-field"><label htmlFor="pco">Comentario</label><textarea id="pco" className="cl-input" value={f.comentario} onChange={set('comentario')} /></div>
      </Modal>}
    </div>
  )
}

export function Registros() {
  const avisar = useToast()
  const [tipo, setTipo] = useState('')
  const [n, setN] = useState(0)
  const d = useDatos(() => api.perdidas({ tipo }), [tipo, n])
  async function estado(id, e) { try { await api.perdidaEstado(id, e); setN(x => x + 1) } catch (err) { avisar(err.message, 'error') } }
  const columnas = [
    { k: 'fecha', t: 'Fecha', f: v => fechaMx(v.fecha) }, { k: 'canal', t: 'Canal' }, { k: 'sku', t: 'SKU' }, { k: 'cantidad', t: 'Cantidad', num: true, f: v => num(v.cantidad) },
    { k: 'tipo', t: 'Tipo', f: v => v.tipo === 'perdida' ? 'Venta perdida' : 'Backorder' }, { k: 'motivo', t: 'Motivo', f: v => (MOTIVOS.find(m => m[0] === v.motivo) || [0, v.motivo])[1] },
    { k: 'cliente', t: 'Cliente' }, { k: 'vendedor', t: 'Vendedor' }, { k: 'capturado_por', t: 'Capturó' },
    { k: 'estado', t: 'Estado', f: v => v.tipo === 'backorder' && v.estado === 'abierto' && puede('planeacion', 'captura')
      ? <button className="cl-btn" onClick={() => estado(v.id, 'surtido')}>Marcar surtido</button> : v.estado },
  ]
  return (
    <>
      <Captura alGuardar={() => setN(x => x + 1)} />
      <div className="cl-filters"><div className="cl-field"><label>Tipo</label><select className="cl-input" value={tipo} onChange={e => setTipo(e.target.value)}><option value="">Todos</option><option value="perdida">Ventas perdidas</option><option value="backorder">Backorders</option></select></div>
        <span className="vt-nota">Últimos 90 días. Las ventas perdidas se suman a la demanda del forecast.</span></div>
      {d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : !d.datos ? <Cargando /> : <Tabla columnas={columnas} filas={d.datos} vacio="Sin registros." />}
    </>
  )
}

export function Semanas() {
  const avisar = useToast()
  const d = useDatos(() => api.semanas(), [])
  async function cerrar(s) { try { await api.semanaCerrar(s); avisar(`Semana ${s} cerrada.`); d.reintentar() } catch (e) { avisar(e.message, 'error') } }
  return d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : !d.datos ? <Cargando /> : (
    <>
      <p className="vt-nota">El responsable designado cierra cada semana cuando terminó de capturar (aunque no haya habido ventas perdidas).</p>
      <Tabla buscar={false} filas={d.datos} columnas={[
        { k: 'semana', t: 'Semana' }, { k: 'inicio', t: 'Inicia', f: s => fechaMx(s.inicio) }, { k: 'registros', t: 'Registros', num: true },
        { k: 'cerrada', t: 'Estado', f: s => s.cerrada ? <span className="cl-badge cl-badge--completado">Cerrada por {s.cerrado_por}</span>
          : puede('planeacion', 'captura') ? <button className="cl-btn" onClick={() => cerrar(s.semana)}>Cerrar semana</button> : <span className="cl-badge cl-badge--pendiente">Sin cerrar</span> }]} />
    </>
  )
}

export default function Perdidas() {
  const [tab, setTab] = useState('registros')
  return (
    <div>
      <div className="cl-pagehead"><h1>Ventas perdidas y backorders</h1></div>
      <Pestanas valor={tab} onChange={setTab} opciones={[['registros', 'Registros'], ['semanas', 'Cierre semanal']]} />
      {tab === 'registros' ? <Registros /> : <Semanas />}
    </div>
  )
}
