import { useState } from 'react'
import { api, puede } from './api.js'
import { useDatos, Cargando, Fallo, Tabla, SelCanal, Modal, num, pesos, mesCorto, fechaMx, useToast } from './ui.jsx'

const CLASES = [['evento_unico', 'Evento único (licitación, gobierno, Full)'], ['tendencia', 'Cambio real de tendencia'], ['promocion', 'Promoción'], ['error', 'Error de captura'], ['falta_stock', 'Falta de existencias (venta perdida)']]
const NOMBRE_CLASE = Object.fromEntries(CLASES)

// Ultimos 24 meses cerrados (AAAA-MM), hora de Ciudad de Mexico
function mesesCerrados(n = 24) {
  const [a, m] = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' }).split('-').map(Number)
  return Array.from({ length: n }, (_, i) => { const d = new Date(a, m - 2 - i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` })
}
const TIPOS = [['licitacion', 'Licitación'], ['full', 'Envío a Full'], ['gobierno', 'Programa de gobierno'], ['extraordinaria', 'Venta extraordinaria'], ['otro', 'Otro']]

// Evidencia de las fotos diarias de inventario (solo existen desde que corre la actualizacion diaria)
function Existencia({ e }) {
  if (!e || !e.dias_foto) return <span className="cl-muted" title="No hay fotos de inventario de ese mes">Sin dato</span>
  if (e.dias_sin_existencia > 0) return <span className="cl-badge cl-badge--error" title={`Disponible mínimo: ${num(e.minimo)}`}>Sin existencia {e.dias_sin_existencia} de {e.dias_foto} días</span>
  return <span className="cl-badge cl-badge--completado" title={`Disponible mínimo: ${num(e.minimo)}`}>Hubo existencia</span>
}

export function Atipicas() {
  const avisar = useToast()
  const [estado, setEstado] = useState('pendiente')
  const [dir, setDir] = useState('')
  const d = useDatos(() => api.atipicas(estado, dir), [estado, dir])
  const [rev, setRev] = useState(null)
  async function detectar() {
    try { const r = await api.atipicasDetectar(); avisar(r.nuevas ? `${r.altas} ventas muy altas y ${r.caidas} caídas nuevas.` : 'Sin novedades: nada nuevo que revisar.'); d.reintentar() } catch (e) { avisar(e.message, 'error') }
  }
  async function guardar() {
    const falta = rev.clase === 'falta_stock'
    try {
      const r = await api.atipicaRevisar(rev.a.id, { clasificacion: rev.clase, nota: rev.nota, ...(falta ? { cantidad: rev.cantidad } : {}) })
      avisar(r.venta_perdida ? `Revisión guardada. Se registró una venta perdida de ${num(r.venta_perdida.cantidad)} piezas.` : 'Revisión guardada.')
      setRev(null); d.reintentar()
    } catch (e) { avisar(e.message, 'error') }
  }
  const [caida, setCaida] = useState(null)
  const meses = mesesCerrados()
  async function sugerir(c) {
    setCaida({ ...c, sug: null })
    if (!c.sku.trim() || !c.canal || !c.periodo) return
    try {
      const sug = await api.caidaSugerida({ sku: c.sku.trim(), canal: c.canal, periodo: c.periodo })
      setCaida(x => x && x.sku === c.sku && x.canal === c.canal && x.periodo === c.periodo ? { ...x, sug, cantidad: x.tocada ? x.cantidad : String(Math.round(sug.sugerida)) } : x)
    } catch (e) { avisar(e.message, 'error') }
  }
  async function guardarCaida() {
    try {
      const r = await api.caidaSinStock({ sku: caida.sku.trim(), canal: caida.canal, periodo: caida.periodo, cantidad: Number(caida.cantidad), nota: caida.nota })
      avisar(`Venta perdida registrada: ${num(r.venta_perdida.cantidad)} piezas en ${mesCorto(r.venta_perdida.periodo)}. El forecast ya no leerá ese mes como caída.`)
      setCaida(null); d.reintentar()
    } catch (e) { avisar(e.message, 'error') }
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
    { k: 'direccion', t: 'Tipo', f: a => a.direccion === 'alta' ? 'Muy alta' : 'Caída' },
    ...(dir === 'alta' ? [] : [{ k: 'impacto', t: 'Dejó de venderse', num: true, f: a => a.impacto ? <span title="(Lo normal − lo vendido) × precio promedio de 12 meses">{pesos(a.impacto)}</span> : '-' },
    { k: 'existencia', t: 'Existencias ese mes', sinOrden: true, f: a => a.direccion !== 'baja' ? '-' : <Existencia e={a.existencia} /> }]),
    ...(dir === 'baja' ? [] : [{ k: 'notificada', t: 'Aviso previo (política 12)', f: a => a.direccion === 'baja' ? '-' : a.notificada ? <span className="cl-badge cl-badge--completado">Avisada</span> : <span className="cl-badge cl-badge--error">No avisada</span> }]),
    { k: 'quien', t: '', sinOrden: true, f: a => <button className="cl-btn cl-btn--ghost text-nowrap" onClick={() => verQuien(a)}>¿Quién compró?</button> },
    ...(estado === 'pendiente' && puede('planeacion') ? [{ k: 'acc', t: '', sinOrden: true, f: a => <button className="cl-btn" onClick={() => setRev({ a, clase: a.direccion === 'baja' ? (a.existencia?.dias_foto > 0 && !a.existencia.dias_sin_existencia ? 'tendencia' : 'falta_stock') : 'evento_unico', nota: '', cantidad: String(Math.max(0, Math.round((a.esperado || 0) - (a.cantidad || 0)))) })}>Revisar</button> }]
      : [{ k: 'clasificacion', t: 'Clasificación', f: a => NOMBRE_CLASE[a.clasificacion] || a.clasificacion }, { k: 'efecto', t: 'Efecto', f: a => a.efecto === 'topar' ? 'Se toma lo normal' : 'Se conserva' }, { k: 'nota', t: 'Nota' }]),
  ]
  return (
    <>
      <div className="cl-filters">
        <div className="cl-field"><label>Estado</label><select className="cl-input" value={estado} onChange={e => setEstado(e.target.value)}><option value="pendiente">Por revisar</option><option value="revisada">Revisadas</option></select></div>
        <div className="cl-field"><label>Tipo</label><select className="cl-input" value={dir} onChange={e => setDir(e.target.value)}><option value="">Todas</option><option value="alta">Ventas muy altas</option><option value="baja">Caídas</option></select></div>
        <span className="cl-spacer" />
        {puede('planeacion') && <button className="cl-btn" onClick={detectar}>Buscar ahora</button>}
        {puede('planeacion', 'captura') && <button className="cl-btn" onClick={() => setCaida({ sku: '', canal: '', periodo: meses[0], cantidad: '', nota: '', sug: null })}>Registrar caída por falta de existencias</button>}
      </div>
      <p className="vt-nota">Ventas muy altas: el mes se sale mucho arriba de lo normal del SKU en ese canal. Caídas: un producto que vende casi todos los meses vendió la mitad o menos de lo normal en alguno de los últimos 6 meses (sin contar meses flojos de temporada); van ordenadas por lo que dejó de venderse. Si la caída fue por falta de existencias, márcala así: se genera una venta perdida y el forecast no la lee como baja de demanda. Mientras no se revisen, el forecast usa los meses tal cual.</p>
      {d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : !d.datos ? <Cargando /> : <Tabla columnas={columnas} filas={d.datos} vacio="Nada por revisar." />}
      {quien && <Modal titulo={`Quién compró ${quien.a.sku} · ${quien.a.canal} · ${mesCorto(quien.a.periodo)}`} onCerrar={() => setQuien(null)} acciones={<button className="cl-btn" onClick={() => setQuien(null)}>Cerrar</button>}>
        {!quien.filas ? <Cargando /> : quien.filas.length === 0 ? <p>Sin detalle de clientes para ese mes.</p> : <>
          <p>Principales clientes del mes y su vendedor. Si uno solo concentra la venta, pregunta si fue algo único o si se repetirá.</p>
          <Tabla buscar={false} filas={quien.filas} columnas={[{ k: 'cliente', t: 'Cliente' }, { k: 'vendedor', t: 'Vendedor' }, { k: 'cantidad', t: 'Piezas', num: true, f: r => num(r.cantidad) }, { k: 'participacion', t: 'Del total del mes', num: true, f: r => `${Math.round(r.participacion * 100)} %` }, { k: 'monto', t: 'Monto', num: true, f: r => pesos(r.monto) }]} />
        </>}
      </Modal>}
      {rev && <Modal titulo={`${rev.a.sku} · ${rev.a.canal} · ${mesCorto(rev.a.periodo)}`} onCerrar={() => setRev(null)}
        acciones={<><button className="cl-btn" onClick={() => setRev(null)}>Cancelar</button><button className="cl-btn cl-btn--primary" disabled={rev.nota.trim().length < 5 || (rev.clase === 'falta_stock' && !(Number(rev.cantidad) > 0))} onClick={guardar}>Guardar revisión</button></>}>
        <p>Se vendieron <strong>{num(rev.a.cantidad)}</strong> cuando lo normal es <strong>{num(rev.a.esperado)}</strong>.</p>
        {rev.a.direccion === 'baja' && <p>Existencias ese mes: <Existencia e={rev.a.existencia} />{rev.a.existencia?.dias_foto > 0 && !rev.a.existencia.dias_sin_existencia ? ' Si hubo existencia todo el mes, revisa con el vendedor si la demanda bajó de verdad.' : ''}</p>}
        <div className="cl-field"><label htmlFor="rc">¿Qué fue?</label><select id="rc" className="cl-input" value={rev.clase} onChange={e => setRev({ ...rev, clase: e.target.value })}>{CLASES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
          <span className="cl-help">{rev.clase === 'falta_stock' ? 'Se genera una venta perdida por las piezas que no se vendieron; el forecast suma esa demanda al mes.' : ['evento_unico', 'error'].includes(rev.clase) ? 'El forecast tomará lo normal para ese mes (el dato original no se borra).' : 'El forecast conservará la venta tal cual.'}</span></div>
        {rev.clase === 'falta_stock' && <div className="cl-field"><label htmlFor="rcant">Piezas que no se vendieron</label><input id="rcant" type="number" min="0" className="cl-input" value={rev.cantidad} onChange={e => setRev({ ...rev, cantidad: e.target.value })} />
          <span className="cl-help">Sugerido: lo normal menos lo vendido ({num(rev.a.esperado)} − {num(rev.a.cantidad)}). Ajústalo si sabes la cifra real.</span></div>}
        <div className="cl-field"><label htmlFor="rnota">Por qué</label><textarea id="rnota" className="cl-input" value={rev.nota} onChange={e => setRev({ ...rev, nota: e.target.value })} /></div>
      </Modal>}
      {caida && <Modal titulo="Registrar caída por falta de existencias" onCerrar={() => setCaida(null)}
        acciones={<><button className="cl-btn" onClick={() => setCaida(null)}>Cancelar</button><button className="cl-btn cl-btn--primary" disabled={!caida.sku.trim() || !caida.canal || !(Number(caida.cantidad) > 0) || caida.nota.trim().length < 5} onClick={guardarCaida}>Registrar venta perdida</button></>}>
        <p>Úsalo cuando un mes no hubo venta, o fue baja, porque no había existencias. La venta real no se toca: se agrega una venta perdida para que el forecast vea la demanda que sí hubo.</p>
        <div className="cl-formgrid">
          <div className="cl-field"><label htmlFor="cs">SKU</label><input id="cs" className="cl-input" value={caida.sku} onChange={e => setCaida({ ...caida, sku: e.target.value.toUpperCase(), sug: null })} onBlur={() => sugerir(caida)} /></div>
          <SelCanal id="cc" valor={caida.canal} onChange={v => sugerir({ ...caida, canal: v })} todos={false} />
          <div className="cl-field"><label htmlFor="cm">Mes</label><select id="cm" className="cl-input" value={caida.periodo} onChange={e => sugerir({ ...caida, periodo: e.target.value })}>{meses.map(m => <option key={m} value={m}>{mesCorto(m)}</option>)}</select></div>
          <div className="cl-field"><label htmlFor="cq">Piezas que no se vendieron</label><input id="cq" type="number" min="1" className="cl-input" value={caida.cantidad} onChange={e => setCaida({ ...caida, cantidad: e.target.value, tocada: true })} /></div>
        </div>
        {caida.sug && <p className="vt-nota">Ese mes se vendieron <strong>{num(caida.sug.real)}</strong> y se esperaban <strong>{num(caida.sug.esperado)}</strong> ({caida.sug.base}). Sugerido: <strong>{num(caida.sug.sugerida)}</strong> piezas perdidas.</p>}
        <div className="cl-field"><label htmlFor="cn">Qué pasó</label><textarea id="cn" className="cl-input" value={caida.nota} onChange={e => setCaida({ ...caida, nota: e.target.value })} placeholder="Ej. sin existencia en CEDIS, la OC llegó tarde" /></div>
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
