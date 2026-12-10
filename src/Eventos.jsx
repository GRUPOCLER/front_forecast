import { useState } from 'react'
import { api, puede } from './api.js'
import { useDatos, Cargando, Fallo, Tabla, SelCanal, Modal, Pestanas, num, pesos, mesCorto, fechaMx, useToast } from './ui.jsx'

const CLASES = [['evento_unico', 'Evento único (licitación, gobierno, Full)'], ['tendencia', 'Cambio real de tendencia'], ['promocion', 'Promoción'], ['error', 'Error de captura']]
const TIPOS = [['licitacion', 'Licitación'], ['full', 'Envío a Full'], ['gobierno', 'Programa de gobierno'], ['extraordinaria', 'Venta extraordinaria'], ['otro', 'Otro']]

export function Atipicas() {
  const avisar = useToast()
  const [estado, setEstado] = useState('pendiente')
  const d = useDatos(() => api.atipicas(estado), [estado])
  const [rev, setRev] = useState(null)
  async function detectar() {
    try { const r = await api.atipicasDetectar(); avisar(`${r.nuevas} nuevas ventas atípicas.`); d.reintentar() } catch (e) { avisar(e.message, 'error') }
  }
  async function guardar() {
    try { await api.atipicaRevisar(rev.a.id, { clasificacion: rev.clase, nota: rev.nota }); avisar('Revisión guardada.'); setRev(null); d.reintentar() } catch (e) { avisar(e.message, 'error') }
  }
  const [quien, setQuien] = useState(null)
  async function verQuien(a) {
    setQuien({ a, filas: null })
    try { setQuien({ a, filas: await api.atipicaClientes(a.id) }) } catch (e) { avisar(e.message, 'error'); setQuien(null) }
  }
  const columnas = [
    { k: 'sku', t: 'SKU' }, { k: 'canal', t: 'Canal' }, { k: 'periodo', t: 'Mes', f: a => mesCorto(a.periodo) },
    { k: 'cantidad', t: 'Vendido', num: true, f: a => num(a.cantidad) }, { k: 'esperado', t: 'Normal', num: true, f: a => num(a.esperado) },
    { k: 'monto', t: 'Monto', num: true, f: a => pesos(a.monto) },
    { k: 'direccion', t: 'Tipo', f: a => a.direccion === 'alta' ? 'Muy alta' : 'Muy baja' },
    { k: 'notificada', t: 'Aviso previo (política 12)', f: a => a.notificada ? <span className="cl-badge cl-badge--completado">Avisada</span> : <span className="cl-badge cl-badge--error">No avisada</span> },
    { k: 'quien', t: '', sinOrden: true, f: a => <button className="cl-btn cl-btn--ghost" onClick={() => verQuien(a)}>¿Quién compró?</button> },
    ...(estado === 'pendiente' && puede('planeacion') ? [{ k: 'acc', t: '', sinOrden: true, f: a => <button className="cl-btn" onClick={() => setRev({ a, clase: 'evento_unico', nota: '' })}>Revisar</button> }]
      : [{ k: 'clasificacion', t: 'Clasificación' }, { k: 'efecto', t: 'Efecto', f: a => a.efecto === 'topar' ? 'Se toma lo normal' : 'Se conserva' }, { k: 'nota', t: 'Nota' }]),
  ]
  return (
    <>
      <div className="cl-filters">
        <div className="cl-field"><label>Estado</label><select className="cl-input" value={estado} onChange={e => setEstado(e.target.value)}><option value="pendiente">Por revisar</option><option value="revisada">Revisadas</option></select></div>
        <span className="cl-spacer" />
        {puede('planeacion') && <button className="cl-btn" onClick={detectar}>Buscar ahora</button>}
      </div>
      <p className="vt-nota">Una venta es atípica cuando se sale mucho de lo normal del SKU en ese canal. Mientras no se revise, el forecast la usa tal cual.</p>
      {d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : !d.datos ? <Cargando /> : <Tabla columnas={columnas} filas={d.datos} vacio="Nada por revisar." />}
      {quien && <Modal titulo={`Quién compró ${quien.a.sku} · ${quien.a.canal} · ${mesCorto(quien.a.periodo)}`} onCerrar={() => setQuien(null)} acciones={<button className="cl-btn" onClick={() => setQuien(null)}>Cerrar</button>}>
        {!quien.filas ? <Cargando /> : quien.filas.length === 0 ? <p>Sin detalle de clientes para ese mes.</p> : <>
          <p>Principales clientes del mes y su vendedor. Si uno solo concentra la venta, pregunta si fue algo único o si se repetirá.</p>
          <Tabla buscar={false} filas={quien.filas} columnas={[{ k: 'cliente', t: 'Cliente' }, { k: 'vendedor', t: 'Vendedor' }, { k: 'cantidad', t: 'Piezas', num: true, f: r => num(r.cantidad) }, { k: 'participacion', t: 'Del total del mes', num: true, f: r => `${Math.round(r.participacion * 100)} %` }, { k: 'monto', t: 'Monto', num: true, f: r => pesos(r.monto) }]} />
        </>}
      </Modal>}
      {rev && <Modal titulo={`${rev.a.sku} · ${rev.a.canal} · ${mesCorto(rev.a.periodo)}`} onCerrar={() => setRev(null)}
        acciones={<><button className="cl-btn" onClick={() => setRev(null)}>Cancelar</button><button className="cl-btn cl-btn--primary" disabled={rev.nota.trim().length < 5} onClick={guardar}>Guardar revisión</button></>}>
        <p>Se vendieron <strong>{num(rev.a.cantidad)}</strong> cuando lo normal es <strong>{num(rev.a.esperado)}</strong>.</p>
        <div className="cl-field"><label htmlFor="rc">¿Qué fue?</label><select id="rc" className="cl-input" value={rev.clase} onChange={e => setRev({ ...rev, clase: e.target.value })}>{CLASES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
          <span className="cl-help">{['evento_unico', 'error'].includes(rev.clase) ? 'El forecast tomará lo normal para ese mes (el dato original no se borra).' : 'El forecast conservará la venta tal cual.'}</span></div>
        <div className="cl-field"><label htmlFor="rnota">Por qué</label><textarea id="rnota" className="cl-input" value={rev.nota} onChange={e => setRev({ ...rev, nota: e.target.value })} /></div>
      </Modal>}
    </>
  )
}

export function EventosLista() {
  const avisar = useToast()
  const d = useDatos(() => api.eventos('abierto'), [])
  const vacio = { tipo: 'licitacion', canal: '', sku: '', cantidad: '', probabilidad: 100, fecha_estimada: '', motivo: '' }
  const [f, setF] = useState(vacio)
  const [abierto, setAbierto] = useState(false)
  async function guardar() {
    try { await api.eventoCrear(f); avisar('Evento registrado. Planeación y Compras ya lo ven.'); setF(vacio); setAbierto(false); d.reintentar() } catch (e) { avisar(e.message, 'error') }
  }
  async function cerrar(id) { try { await api.eventoCerrar(id); d.reintentar() } catch (e) { avisar(e.message, 'error') } }
  const columnas = [
    { k: 'tipo', t: 'Tipo', f: e => (TIPOS.find(t => t[0] === e.tipo) || [0, e.tipo])[1] }, { k: 'canal', t: 'Canal' }, { k: 'sku', t: 'SKU' },
    { k: 'cantidad', t: 'Cantidad', num: true, f: e => num(e.cantidad) }, { k: 'probabilidad', t: 'Probabilidad', num: true, f: e => e.probabilidad + ' %' },
    { k: 'fecha_estimada', t: 'Fecha estimada', f: e => fechaMx(e.fecha_estimada) }, { k: 'motivo', t: 'Motivo' }, { k: 'creado_por', t: 'Avisó' },
    ...(puede('planeacion', 'director', 'gerente') ? [{ k: 'acc', t: '', sinOrden: true, f: e => <button className="cl-btn" onClick={() => cerrar(e.id)}>Cerrar</button> }] : []),
  ]
  return (
    <>
      <div className="cl-filters"><p className="vt-grow" style={{ margin: 0 }}>Política 12: toda venta extraordinaria, licitación, envío a Full o programa de gobierno se avisa aquí en cuanto surge.</p>
        {puede('planeacion', 'director', 'gerente') && <button className="cl-btn cl-btn--primary" onClick={() => setAbierto(true)}>Avisar evento</button>}</div>
      {d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : !d.datos ? <Cargando /> : <Tabla columnas={columnas} filas={d.datos} vacio="No hay eventos abiertos." />}
      {abierto && <Modal titulo="Avisar evento extraordinario" onCerrar={() => setAbierto(false)}
        acciones={<><button className="cl-btn" onClick={() => setAbierto(false)}>Cancelar</button><button className="cl-btn cl-btn--primary" disabled={!f.canal || !f.sku || !(f.cantidad > 0)} onClick={guardar}>Avisar</button></>}>
        <div className="cl-formgrid">
          <div className="cl-field"><label htmlFor="et">Tipo</label><select id="et" className="cl-input" value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}>{TIPOS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
          <SelCanal id="ec" valor={f.canal} onChange={v => setF({ ...f, canal: v })} todos={false} />
          <div className="cl-field"><label htmlFor="es">SKU</label><input id="es" className="cl-input" value={f.sku} onChange={e => setF({ ...f, sku: e.target.value })} /></div>
          <div className="cl-field"><label htmlFor="eq">Cantidad</label><input id="eq" type="number" min="1" className="cl-input" value={f.cantidad} onChange={e => setF({ ...f, cantidad: e.target.value })} /></div>
          <div className="cl-field"><label htmlFor="ep">Probabilidad (%)</label><input id="ep" type="number" min="1" max="100" className="cl-input" value={f.probabilidad} onChange={e => setF({ ...f, probabilidad: e.target.value })} /></div>
          <div className="cl-field"><label htmlFor="ef">Fecha estimada</label><input id="ef" type="date" className="cl-input" value={f.fecha_estimada} onChange={e => setF({ ...f, fecha_estimada: e.target.value })} /></div>
        </div>
        <div className="cl-field"><label htmlFor="em">Motivo</label><textarea id="em" className="cl-input" value={f.motivo} onChange={e => setF({ ...f, motivo: e.target.value })} /></div>
      </Modal>}
    </>
  )
}

export default function Eventos() {
  const [tab, setTab] = useState('atipicas')
  return (
    <div>
      <div className="cl-pagehead"><h1>Ventas atípicas y eventos</h1></div>
      <Pestanas valor={tab} onChange={setTab} opciones={[['atipicas', 'Ventas atípicas'], ['eventos', 'Eventos avisados']]} />
      {tab === 'atipicas' ? <Atipicas /> : <EventosLista />}
    </div>
  )
}
