import { useState } from 'react'
import { api, puede } from './api.js'
import { useDatos, useRetardo, Cargando, Fallo, Tabla, Modal, Pestanas, Encabezado, SubirArchivo, ErroresCarga, useCanales, olvidarCanales, num, pesos, fechaMx, descargarBlob, useToast } from './ui.jsx'

const ROLES = { admin: 'Administrador', planeacion: 'Planeación', director: 'Director comercial', gerente: 'Gerente de canal', compras: 'Compras', captura: 'Captura (cargas y ventas perdidas)', consulta: 'Consulta' }

function Usuarios() {
  const avisar = useToast()
  const d = useDatos(() => api.usuarios(), [])
  const canales = useCanales()
  const [ed, setEd] = useState(null)
  async function guardar() {
    try { await api.usuarioGuardar(ed); avisar('Usuario guardado.'); setEd(null); d.reintentar() } catch (e) { avisar(e.message, 'error') }
  }
  const alternar = (c) => setEd({ ...ed, canales: ed.canales.includes(c) ? ed.canales.filter(x => x !== c) : [...ed.canales, c] })
  return d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : !d.datos ? <Cargando /> : (
    <>
      <div className="cl-filters"><span className="cl-spacer" /><button className="cl-btn cl-btn--primary" onClick={() => setEd({ usuario: '', nombre: '', email: '', rol: 'consulta', canales: [], activo: true, password: '', nuevo: true })}>Nuevo usuario</button></div>
      <Tabla filas={d.datos.usuarios} alClic={u => setEd({ ...u, password: '' })} columnas={[{ k: 'usuario', t: 'Usuario' }, { k: 'nombre', t: 'Nombre' }, { k: 'rol', t: 'Rol', f: u => ROLES[u.rol] || u.rol },
        { k: 'canales', t: 'Canales', v: u => u.canales.join(', ') || 'Todos' }, { k: 'activo', t: 'Estado', f: u => u.activo ? 'Activo' : 'Inactivo' }]} />
      {ed && <Modal titulo={ed.nuevo ? 'Nuevo usuario' : `Editar ${ed.usuario}`} onCerrar={() => setEd(null)} ancho={560}
        acciones={<><button className="cl-btn" onClick={() => setEd(null)}>Cancelar</button><button className="cl-btn cl-btn--primary" disabled={!ed.usuario} onClick={guardar}>Guardar</button></>}>
        <div className="cl-formgrid">
          <div className="cl-field"><label htmlFor="uu">Usuario</label><input id="uu" className="cl-input" value={ed.usuario} disabled={!ed.nuevo} onChange={e => setEd({ ...ed, usuario: e.target.value })} /></div>
          <div className="cl-field"><label htmlFor="un">Nombre</label><input id="un" className="cl-input" value={ed.nombre} onChange={e => setEd({ ...ed, nombre: e.target.value })} /></div>
          <div className="cl-field"><label htmlFor="ue">Correo</label><input id="ue" className="cl-input" value={ed.email} onChange={e => setEd({ ...ed, email: e.target.value })} /></div>
          <div className="cl-field"><label htmlFor="ur">Rol</label><select id="ur" className="cl-input" value={ed.rol} onChange={e => setEd({ ...ed, rol: e.target.value })}>{Object.entries(ROLES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
          <div className="cl-field"><label htmlFor="up">{ed.nuevo ? 'Contraseña' : 'Nueva contraseña (opcional)'}</label><input id="up" type="password" className="cl-input" value={ed.password} onChange={e => setEd({ ...ed, password: e.target.value })} /></div>
          <label className="vt-check"><input type="checkbox" checked={ed.activo} onChange={e => setEd({ ...ed, activo: e.target.checked })} />Activo</label>
        </div>
        <fieldset style={{ border: 0, padding: 0, marginTop: 12 }}><legend className="cl-muted">Canales que puede ver (ninguno marcado = todos)</legend>
          <div className="vt-row">{canales.map(c => <label key={c} className="vt-check"><input type="checkbox" checked={ed.canales.includes(c)} onChange={() => alternar(c)} />{c}</label>)}</div></fieldset>
      </Modal>}
    </>
  )
}

function Canales() {
  const avisar = useToast()
  const c = useDatos(() => api.canales(), [])
  const m = useDatos(() => api.mapeo(), [])
  const [ov, setOv] = useState(null)
  const [nuevo, setNuevo] = useState('')
  const [map, setMap] = useState({ tipo: 'equipo', valor: '', canal: '' })
  const sc = useDatos(() => api.sinCanal(), [])
  async function crearCanal() {
    try { await api.canalGuardar({ nombre: nuevo }); olvidarCanales(); setNuevo(''); c.reintentar(); avisar('Canal creado.') } catch (e) { avisar(e.message, 'error') }
  }
  async function guardarMapeo() {
    try { await api.mapeoGuardar(map); setMap({ ...map, valor: '' }); m.reintentar(); avisar('Regla guardada. Se aplica en la siguiente sincronización.') } catch (e) { avisar(e.message, 'error') }
  }
  async function borrar(id) { try { await api.mapeoBorrar(id); m.reintentar() } catch (e) { avisar(e.message, 'error') } }
  async function leerOdoo() { try { setOv(await api.odooValores()) } catch (e) { avisar(e.message, 'error') } }
  const opcionesValor = ov ? (map.tipo === 'equipo' ? ov.equipos : ov.etiquetas) : null
  return (
    <div className="vt-stack">
      <section className="cl-card">
        <h2 style={{ marginTop: 0 }}>Canales</h2>
        {c.datos && <p>{c.datos.map(x => <span key={x.id} className="cl-badge cl-badge--neutro" style={{ marginRight: 6 }}>{x.nombre}</span>)}</p>}
        <div className="vt-row"><div className="cl-field"><label htmlFor="nc">Nuevo canal</label><input id="nc" className="cl-input" value={nuevo} onChange={e => setNuevo(e.target.value)} /></div>
          <button className="cl-btn" disabled={!nuevo.trim()} onClick={crearCanal}>Agregar</button></div>
      </section>
      <section className="cl-card">
        <h2 style={{ marginTop: 0 }}>Cómo se reconoce el canal en Odoo</h2>
        <p className="cl-muted">Primero se busca el equipo de ventas del pedido; si no hay regla, la etiqueta del cliente. Lo que no coincida queda como SIN CANAL.</p>
        <div className="vt-row">
          <div className="cl-field"><label htmlFor="mt">Por</label><select id="mt" className="cl-input" value={map.tipo} onChange={e => setMap({ ...map, tipo: e.target.value, valor: '' })}><option value="equipo">Equipo de ventas</option><option value="etiqueta">Etiqueta del cliente</option></select></div>
          <div className="cl-field"><label htmlFor="mv">Valor en Odoo</label>
            {opcionesValor ? <select id="mv" className="cl-input" value={map.valor} onChange={e => setMap({ ...map, valor: e.target.value })}><option value="">Elige</option>{opcionesValor.map(v => <option key={v} value={v}>{v}</option>)}</select>
              : <input id="mv" className="cl-input" value={map.valor} onChange={e => setMap({ ...map, valor: e.target.value })} placeholder="Tal como aparece en Odoo" />}</div>
          <div className="cl-field"><label htmlFor="mc">Canal</label><select id="mc" className="cl-input" value={map.canal} onChange={e => setMap({ ...map, canal: e.target.value })}><option value="">Elige</option>{(c.datos || []).map(x => <option key={x.id} value={x.nombre}>{x.nombre}</option>)}</select></div>
          <button className="cl-btn cl-btn--primary" disabled={!map.valor || !map.canal} onClick={guardarMapeo}>Guardar regla</button>
          {!ov && <button className="cl-btn" onClick={leerOdoo}>Traer valores de Odoo</button>}
        </div>
        {m.datos && <Tabla buscar={false} filas={m.datos} columnas={[{ k: 'tipo', t: 'Por', f: x => x.tipo === 'equipo' ? 'Equipo de ventas' : 'Etiqueta del cliente' }, { k: 'valor', t: 'Valor en Odoo' }, { k: 'canal', t: 'Canal' },
          { k: 'acc', t: '', sinOrden: true, f: x => <button className="cl-btn cl-btn--ghost" onClick={() => borrar(x.id)}>Quitar</button> }]} vacio="Sin reglas todavía." />}
      </section>
      <section className="cl-card">
        <h2 style={{ marginTop: 0 }}>Clientes con ventas SIN CANAL</h2>
        {sc.datos && <Tabla filas={sc.datos} columnas={[{ k: 'cliente', t: 'Cliente' }, { k: 'lineas', t: 'Líneas', num: true }, { k: 'monto', t: 'Monto', num: true, f: x => pesos(x.monto) }]} vacio="Todas las ventas tienen canal." />}
      </section>
    </div>
  )
}

function Equivalencias() {
  const avisar = useToast()
  const d = useDatos(() => api.equivalencias(), [])
  const [err, setErr] = useState(null)
  const [sub, setSub] = useState(false)
  const [q, setQ] = useState('')
  const qq = useRetardo(q)
  const p = useDatos(() => api.productos(qq), [qq])
  const [lt, setLt] = useState(null)
  async function subir(a) {
    setSub(true); setErr(null)
    try { const r = await api.equivalenciasCargar(a); avisar(`${r.guardadas} equivalencias guardadas. ${r.aviso}`); d.reintentar() } catch (e) { setErr(e) } finally { setSub(false) }
  }
  const [errP, setErrP] = useState(null)
  const [subP, setSubP] = useState(false)
  async function guardarLt() {
    try { await api.productoEditar(lt.sku, { lead_time_meses: lt.lead_time_meses, moq: lt.moq, multiplo: lt.multiplo, criticidad: lt.criticidad }); setLt(null); p.reintentar(); avisar('Parámetros guardados.') } catch (e) { avisar(e.message, 'error') }
  }
  async function subirProd(a) {
    setSubP(true); setErrP(null)
    try { const r = await api.productosCargar(a); avisar(`${r.actualizados} productos actualizados.`); p.reintentar() } catch (e) { setErrP(e) } finally { setSubP(false) }
  }
  return (
    <div className="vt-stack">
      <section className="cl-card">
        <h2 style={{ marginTop: 0 }}>Equivalencias de SKU</h2>
        <p className="cl-muted">Dos usos: (1) códigos de SAP o Retail ONE que corresponden a un SKU de Odoo; (2) máquina con motor que se arma desde la máquina base (sistema ODOO, SKU de la versión → SKU base): su venta se suma a la base para no comprar dos veces la misma máquina.</p>
        <div className="vt-row"><button className="cl-btn" onClick={async () => descargarBlob('plantilla_equivalencias.xlsx', await api.equivalenciasPlantilla())}>Plantilla</button>
          <SubirArchivo etiqueta="Cargar equivalencias" onArchivo={subir} cargando={sub} /></div>
        <ErroresCarga error={err} />
        {d.datos && <Tabla filas={d.datos} columnas={[{ k: 'erp_origen', t: 'Sistema' }, { k: 'sku_origen', t: 'SKU en ese sistema' }, { k: 'sku', t: 'SKU común' }]} vacio="Sin equivalencias." />}
      </section>
      <section className="cl-card">
        <h2 style={{ marginTop: 0 }}>Parámetros por producto</h2>
        <p className="cl-muted">Tiempo de entrega, MOQ, múltiplo de empaque y factor de criticidad. Lo capturado aquí manda sobre lo que viene de Odoo (proveedor principal); si no hay nada, se usa el parámetro general.</p>
        <div className="vt-row"><button className="cl-btn" onClick={async () => descargarBlob('plantilla_parametros_producto.xlsx', await api.productosPlantilla())}>Plantilla</button>
          <SubirArchivo etiqueta="Cargar parámetros" onArchivo={subirProd} cargando={subP} /></div>
        <ErroresCarga error={errP} />
        <div className="cl-field" style={{ maxWidth: 320 }}><label htmlFor="bp">Buscar producto</label><input id="bp" className="cl-input" value={q} onChange={e => setQ(e.target.value)} /></div>
        {p.datos && <Tabla buscar={false} filas={p.datos} alClic={x => setLt({ ...x, lead_time_meses: x.lead_time_meses ?? '', moq: x.moq ?? '', multiplo: x.multiplo ?? '', criticidad: x.criticidad ?? '' })} columnas={[{ k: 'sku', t: 'SKU' }, { k: 'descripcion', t: 'Descripción' },
          { k: 'lead_time_meses', t: 'Entrega (meses)', num: true, f: x => x.lead_time_meses != null ? num(x.lead_time_meses, 1) : x.lead_time_odoo != null ? `${num(x.lead_time_odoo, 1)} (Odoo)` : 'General' },
          { k: 'moq', t: 'MOQ', num: true, f: x => x.moq != null ? num(x.moq, 0) : x.moq_odoo != null ? `${num(x.moq_odoo, 0)} (Odoo)` : '-' },
          { k: 'multiplo', t: 'Múltiplo', num: true, f: x => x.multiplo != null ? num(x.multiplo, 0) : 'General' },
          { k: 'criticidad', t: 'Criticidad', num: true, f: x => x.criticidad != null ? num(x.criticidad, 2) : '1.00' }]} />}
      </section>
      {lt && <Modal titulo={`Parámetros de ${lt.sku}`} onCerrar={() => setLt(null)} acciones={<><button className="cl-btn" onClick={() => setLt(null)}>Cancelar</button><button className="cl-btn cl-btn--primary" onClick={guardarLt}>Guardar</button></>}>
        <div className="cl-formgrid">
          <div className="cl-field"><label htmlFor="ltm">Tiempo de entrega (meses)</label><input id="ltm" type="number" min="0" step="0.5" className="cl-input" value={lt.lead_time_meses} onChange={e => setLt({ ...lt, lead_time_meses: e.target.value })} />
            <span className="cl-help">Vacío = {lt.lead_time_odoo != null ? `Odoo (${num(lt.lead_time_odoo, 1)})` : 'general'}</span></div>
          <div className="cl-field"><label htmlFor="lmq">MOQ (piezas)</label><input id="lmq" type="number" min="0" className="cl-input" value={lt.moq} onChange={e => setLt({ ...lt, moq: e.target.value })} />
            <span className="cl-help">Vacío = {lt.moq_odoo != null ? `Odoo (${num(lt.moq_odoo, 0)})` : 'sin mínimo'}</span></div>
          <div className="cl-field"><label htmlFor="lmu">Múltiplo de empaque</label><input id="lmu" type="number" min="0" className="cl-input" value={lt.multiplo} onChange={e => setLt({ ...lt, multiplo: e.target.value })} /></div>
          <div className="cl-field"><label htmlFor="lcr">Criticidad por cliente</label><input id="lcr" type="number" min="0.5" max="2" step="0.05" className="cl-input" value={lt.criticidad} onChange={e => setLt({ ...lt, criticidad: e.target.value })} />
            <span className="cl-help">1.00 normal · 1.10–1.15 cuentas clave · 1.20–1.30 depende de cuentas clave o hay contrato</span></div>
        </div>
      </Modal>}
    </div>
  )
}

function Politica() {
  const avisar = useToast()
  const d = useDatos(() => api.parametros(), [])
  const [val, setVal] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const edita = puede('planeacion')
  const actual = val || Object.fromEntries((d.datos || []).map(x => [x.clave, x.porcentaje ? String(+(x.valor * 100).toFixed(2)) : String(x.valor)]))
  async function guardar() {
    setGuardando(true)
    try {
      const body = Object.fromEntries(d.datos.map(x => [x.clave, x.porcentaje ? Number(actual[x.clave]) / 100 : Number(actual[x.clave])]))
      await api.parametrosGuardar(body); setVal(null); d.reintentar(); avisar('Parámetros guardados. La compra sugerida ya se recalculó.')
    } catch (e) { avisar(e.message, 'error') } finally { setGuardando(false) }
  }
  if (d.error) return <Fallo error={d.error} />
  if (!d.datos) return <Cargando />
  return (
    <section className="cl-card">
      <h2 style={{ marginTop: 0 }}>Política de inventario</h2>
      <p className="cl-muted">Parámetros globales de la compra sugerida (misma lógica que la hoja Inv_Compras v4.3). Cambiarlos recalcula el nivel de servicio, el stock de seguridad, el mínimo y el máximo de todos los SKU. No cambia nada en Odoo.</p>
      <div className="cl-formgrid">
        {d.datos.map(x => (
          <div className="cl-field" key={x.clave}>
            <label htmlFor={'pp-' + x.clave}>{x.descripcion.split('.')[0]}</label>
            <input id={'pp-' + x.clave} type="number" step="any" min="0" className="cl-input" disabled={!edita} value={actual[x.clave] ?? ''} onChange={e => setVal({ ...actual, [x.clave]: e.target.value })} />
            <span className="cl-help">{x.porcentaje ? '%' : x.unidad} · por omisión {x.porcentaje ? `${+(x.defecto * 100).toFixed(2)} %` : x.defecto}. {x.descripcion.split('.').slice(1).join('.').trim()}</span>
          </div>
        ))}
      </div>
      {edita && <div className="vt-row" style={{ marginTop: 12 }}>
        <button className="cl-btn" disabled={!val || guardando} onClick={() => setVal(null)}>Descartar cambios</button>
        <button className="cl-btn cl-btn--primary" disabled={!val || guardando} onClick={guardar}>{guardando ? 'Guardando...' : 'Guardar parámetros'}</button>
      </div>}
    </section>
  )
}

function Odoo() {
  const e = useDatos(() => api.odooEstado(), [])
  const [diag, setDiag] = useState(null)
  const [error, setError] = useState(null)
  return (
    <div className="vt-stack">
      <section className="cl-card">
        <h2 style={{ marginTop: 0 }}>Conexión</h2>
        {e.error ? <Fallo error={e.error} /> : !e.datos ? <Cargando /> : <p>
          {e.datos.login_ok ? <span className="cl-badge cl-badge--completado">Conectado</span> : <span className="cl-badge cl-badge--error">Sin conexión</span>}{' '}
          Versión {e.datos.version || '-'}{e.datos.faltan?.length ? `. Faltan variables: ${e.datos.faltan.join(', ')}` : ''}{e.datos.error ? `. ${e.datos.error}` : ''}</p>}
      </section>
      <section className="cl-card">
        <h2 style={{ marginTop: 0 }}>Diagnóstico de campos</h2>
        <p className="cl-muted">Confirma que los campos que lee la plataforma existen en esta versión de Odoo.</p>
        <button className="cl-btn" onClick={async () => { setError(null); try { setDiag(await api.odooDiagnostico()) } catch (x) { setError(x) } }}>Revisar</button>
        {error && <Fallo error={error} />}
        {diag && <Tabla buscar={false} filas={Object.entries(diag).map(([k, v]) => ({ modelo: k, ...v }))} columnas={[{ k: 'modelo', t: 'Modelo' },
          { k: 'ok', t: 'Estado', f: x => x.ok ? <span className="cl-badge cl-badge--completado">Bien</span> : <span className="cl-badge cl-badge--error">Revisar</span> },
          { k: 'faltan', t: 'Detalle', v: x => (x.faltan || []).join(', ') || x.error || '' }]} />}
      </section>
    </div>
  )
}

function UsoIA() {
  const e = useDatos(() => api.iaEstado(), [])
  const u = useDatos(() => api.iaUso(), [])
  return (
    <div className="vt-stack">
      {e.datos && <div className="cl-kpis">
        <div className="cl-kpi"><div className="cl-kpi__label">Modelo</div><div className="cl-kpi__value" style={{ fontSize: 18 }}>{e.datos.modelo}</div><div className="cl-kpi__note">{e.datos.configurado ? 'Activo' : 'Falta ANTHROPIC_API_KEY'}</div></div>
        <div className="cl-kpi"><div className="cl-kpi__label">Gastado este mes</div><div className="cl-kpi__value">{pesos(e.datos.gastado_mxn)}</div><div className="cl-kpi__note">de {pesos(e.datos.presupuesto_mxn)} (tipo de cambio {num(e.datos.tipo_cambio, 2)})</div></div>
      </div>}
      {u.datos && <Tabla buscar={false} filas={u.datos} columnas={[{ k: 'usuario', t: 'Usuario' }, { k: 'consultas', t: 'Consultas', num: true }, { k: 'costo_mxn', t: 'Costo', num: true, f: x => pesos(x.costo_mxn) }]} vacio="Sin uso este mes." />}
    </div>
  )
}

function Bitacora() {
  const d = useDatos(() => api.bitacora(), [])
  return d.error ? <Fallo error={d.error} /> : !d.datos ? <Cargando /> : <Tabla filas={d.datos} columnas={[{ k: 'fecha', t: 'Fecha', f: b => fechaMx(b.fecha) }, { k: 'usuario', t: 'Usuario' }, { k: 'accion', t: 'Acción' }, { k: 'detalle', t: 'Detalle' }]} />
}

export default function Admin() {
  const [tab, setTab] = useState('canales')
  const tabs = [['canales', 'Canales'], ['politica', 'Política de inventario'], ['equivalencias', 'SKU y parámetros'], ['odoo', 'Odoo'],
    ...(puede('admin') ? [['usuarios', 'Usuarios'], ['ia', 'Asistente'], ['bitacora', 'Bitácora']] : [])]
  return (
    <div>
      <Encabezado titulo="Administración" sub="Catálogos, reglas de canal, equivalencias de SKU, conexión con Odoo, usuarios y uso del asistente." />
      <Pestanas valor={tab} onChange={setTab} opciones={tabs} />
      {tab === 'canales' && <Canales />}
      {tab === 'politica' && <Politica />}
      {tab === 'equivalencias' && <Equivalencias />}
      {tab === 'odoo' && <Odoo />}
      {tab === 'usuarios' && <Usuarios />}
      {tab === 'ia' && <UsoIA />}
      {tab === 'bitacora' && <Bitacora />}
    </div>
  )
}
