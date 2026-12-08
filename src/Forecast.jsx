import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, puede } from './api.js'
import { useDatos, useRetardo, Cargando, Fallo, Vacio, Tabla, SelCanal, Modal, GraficaSerie, Pestanas, Encabezado, Termino, num, pct, mesCorto, fechaMx, useToast, descargarCsv } from './ui.jsx'

const METODOS = { promedio_movil: 'Promedio móvil', suavizado: 'Suavizado', tendencia: 'Tendencia', estacional: 'Estacional', repetir_anio: 'Mismo mes año anterior', intermitente: 'Demanda intermitente', historia_corta: 'Historia corta', sin_historia: 'Sin historia' }

function Detalle({ fila, periodos, onCerrar, onGuardado }) {
  const avisar = useToast()
  const s = useDatos(() => api.serie(fila.sku, fila.canal), [fila.sku, fila.canal])
  const [f, setF] = useState({ periodo: periodos[0], cantidad: '', motivo: '', referencia: '' })
  const [enviando, setEnviando] = useState(false)
  const actual = fila.meses[f.periodo]
  async function proponer() {
    setEnviando(true)
    try {
      await api.ajusteProponer({ sku: fila.sku, canal: fila.canal, ...f })
      avisar('Ajuste propuesto. Queda pendiente de aprobación.')
      onGuardado()
    } catch (e) { avisar(e.message, 'error') } finally { setEnviando(false) }
  }
  return (
    <Modal titulo={`${fila.sku} · ${fila.canal}`} onCerrar={onCerrar} ancho={780}
      acciones={<><button className="cl-btn" onClick={onCerrar}>Cerrar</button>
        {puede('planeacion', 'director', 'gerente') && <button className="cl-btn cl-btn--primary" disabled={enviando || f.cantidad === '' || f.motivo.trim().length < 5} onClick={proponer}>{enviando ? 'Enviando...' : 'Proponer ajuste'}</button>}</>}>
      <p className="cl-muted">Método: {METODOS[fila.metodo] || fila.metodo} · error en la prueba contra meses pasados: {fila.error_prueba == null ? 'sin prueba' : pct(fila.error_prueba)} · clase {fila.abc}{fila.xyz}</p>
      {s.error ? <Fallo error={s.error} /> : !s.datos ? <Cargando /> : <GraficaSerie historia={s.datos.historia} plan={s.datos.plan} />}
      {puede('planeacion', 'director', 'gerente') && (
        <div className="cl-formgrid" style={{ marginTop: 16 }}>
          <div className="cl-field"><label htmlFor="ap">Mes</label>
            <select id="ap" className="cl-input" value={f.periodo} onChange={e => setF({ ...f, periodo: e.target.value })}>{periodos.map(p => <option key={p} value={p}>{mesCorto(p)}</option>)}</select>
            <span className="cl-help">Plan actual: {actual ? num(actual.plan) : '-'} (forecast {actual ? num(actual.p50) : '-'})</span></div>
          <div className="cl-field"><label htmlFor="ac">Cantidad nueva del mes</label><input id="ac" type="number" min="0" className="cl-input" value={f.cantidad} onChange={e => setF({ ...f, cantidad: e.target.value })} /></div>
          <div className="cl-field" style={{ gridColumn: '1 / -1' }}><label htmlFor="am">Motivo (lo acordado en la reunión)</label><textarea id="am" className="cl-input" value={f.motivo} onChange={e => setF({ ...f, motivo: e.target.value })} /></div>
          <div className="cl-field"><label htmlFor="ar">Referencia (minuta, reunión)</label><input id="ar" className="cl-input" value={f.referencia} onChange={e => setF({ ...f, referencia: e.target.value })} /></div>
        </div>
      )}
    </Modal>
  )
}

function Plan() {
  const avisar = useToast()
  const [texto, setTexto] = useState('')
  const [canal, setCanal] = useState('')
  const [sel, setSel] = useState(null)
  const [calculando, setCalculando] = useState(false)
  const t = useRetardo(texto)
  const d = useDatos(() => api.plan({ texto: t, canal }), [t, canal])
  const { filas, periodos } = useMemo(() => {
    const por = {}, per = new Set()
    for (const x of d.datos?.filas || []) {
      per.add(x.periodo)
      const k = x.sku + '|' + x.canal
      por[k] = por[k] || { sku: x.sku, canal: x.canal, metodo: x.metodo, error_prueba: x.error_prueba, abc: x.abc, xyz: x.xyz, meses: {}, total: 0, pendientes: 0 }
      por[k].meses[x.periodo] = x
      por[k].total += x.plan || 0
      if (x.ajuste_pendiente != null) por[k].pendientes += 1
    }
    return { filas: Object.values(por), periodos: [...per].sort() }
  }, [d.datos])
  async function calcular() {
    setCalculando(true)
    try { const r = await api.correr(); avisar(`Forecast calculado: ${r.series} series.`); d.reintentar() } catch (e) { avisar(e.message, 'error') } finally { setCalculando(false) }
  }
  const columnas = [
    { k: 'sku', t: 'SKU' }, { k: 'canal', t: 'Canal' }, { k: 'clase', t: 'Clase', v: f => (f.abc || '') + (f.xyz || ''), f: f => (f.abc || '') + (f.xyz || '') },
    ...periodos.map(p => ({ k: p, t: mesCorto(p), num: true, v: f => f.meses[p]?.plan ?? 0,
      f: f => { const m = f.meses[p]; return m ? <span className={m.ajustado ? 'vt-ajustado' : ''} title={m.ajustado ? `Ajustado (forecast ${num(m.p50)})` : ''}>{num(m.plan)}</span> : '-' } })),
    { k: 'total', t: 'Total', num: true, f: f => num(f.total) },
    { k: 'pendientes', t: 'Ajustes pend.', num: true, f: f => f.pendientes ? <span className="cl-badge cl-badge--pendiente">{f.pendientes}</span> : '' },
  ]
  return (
    <>
      <div className="cl-filters">
        <div className="cl-field"><label htmlFor="ft">SKU</label><input id="ft" className="cl-input" value={texto} onChange={e => setTexto(e.target.value)} placeholder="Escribe parte del SKU" /></div>
        <SelCanal id="fc" valor={canal} onChange={setCanal} />
        <span className="cl-spacer" />
        <button className="cl-btn" disabled={!filas.length} onClick={() => descargarCsv('plan_demanda.csv', [{ t: 'SKU', k: 'sku' }, { t: 'Canal', k: 'canal' }, ...periodos.map(p => ({ t: p, v: f => f.meses[p]?.plan ?? '' }))], filas)}>Descargar CSV</button>
        {puede('planeacion') && <button className="cl-btn cl-btn--primary" disabled={calculando} onClick={calcular}>{calculando ? 'Calculando...' : 'Calcular forecast'}</button>}
      </div>
      {d.datos?.corrida && <p className="vt-nota">Forecast calculado el {fechaMx(d.datos.corrida.fecha)} con historia hasta {d.datos.corrida.ultimo_mes_cerrado}. En negritas, los meses con ajuste aprobado. Haz clic en una fila para ver la gráfica y proponer un ajuste.</p>}
      {d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : d.cargando && !d.datos ? <Cargando /> :
        !d.datos.corrida ? <Vacio titulo="Sin forecast" texto="Carga ventas (Odoo o archivos) y pulsa Calcular forecast." /> :
          <Tabla columnas={columnas} filas={filas} buscar={false} alClic={setSel} vacio="Sin resultados con estos filtros." />}
      {sel && <Detalle fila={sel} periodos={periodos} onCerrar={() => setSel(null)} onGuardado={() => { setSel(null); d.reintentar() }} />}
    </>
  )
}

function Ajustes() {
  const avisar = useToast()
  const [estado, setEstado] = useState('borrador')
  const d = useDatos(() => api.ajustes(estado), [estado])
  const [res, setRes] = useState(null)
  async function resolver(decision) {
    try { await api.ajusteResolver(res.a.id, decision, res.nota); avisar(decision === 'aprobado' ? 'Ajuste aprobado: ya cuenta en el plan.' : 'Ajuste rechazado.'); setRes(null); d.reintentar() } catch (e) { avisar(e.message, 'error') }
  }
  const columnas = [
    { k: 'sku', t: 'SKU' }, { k: 'canal', t: 'Canal' }, { k: 'periodo', t: 'Mes', f: a => mesCorto(a.periodo) },
    { k: 'cantidad_base', t: 'Antes', num: true, f: a => num(a.cantidad_base) }, { k: 'cantidad', t: 'Propuesto', num: true, f: a => num(a.cantidad) },
    { k: 'motivo', t: 'Motivo' }, { k: 'origen', t: 'Origen', f: a => a.origen === 'ia' ? <span className="cl-badge cl-badge--mix">Asistente</span> : 'Persona' },
    { k: 'creado_por', t: 'Propuso' }, { k: 'creado_en', t: 'Fecha', f: a => fechaMx(a.creado_en) },
    ...(estado === 'borrador' && puede('planeacion', 'director') ? [{ k: 'acc', t: '', sinOrden: true, f: a => <button className="cl-btn" onClick={() => setRes({ a, nota: '' })}>Resolver</button> }] : [{ k: 'resuelto_por', t: 'Resolvió' }]),
  ]
  return (
    <>
      <div className="cl-filters"><div className="cl-field"><label>Estado</label>
        <select className="cl-input" value={estado} onChange={e => setEstado(e.target.value)}><option value="borrador">Pendientes</option><option value="aprobado">Aprobados</option><option value="rechazado">Rechazados</option></select></div></div>
      {d.error ? <Fallo error={d.error} onReintentar={d.reintentar} /> : !d.datos ? <Cargando /> : <Tabla columnas={columnas} filas={d.datos} vacio="No hay ajustes en este estado." />}
      {res && <Modal titulo={`Ajuste ${res.a.sku} · ${res.a.canal} · ${mesCorto(res.a.periodo)}`} onCerrar={() => setRes(null)}
        acciones={<><button className="cl-btn" onClick={() => setRes(null)}>Cancelar</button><button className="cl-btn cl-btn--danger" onClick={() => resolver('rechazado')}>Rechazar</button><button className="cl-btn cl-btn--primary" onClick={() => resolver('aprobado')}>Aprobar</button></>}>
        <p>De <strong>{num(res.a.cantidad_base)}</strong> a <strong>{num(res.a.cantidad)}</strong>. Motivo: {res.a.motivo}</p>
        <div className="cl-field"><label htmlFor="rn">Nota (opcional)</label><input id="rn" className="cl-input" value={res.nota} onChange={e => setRes({ ...res, nota: e.target.value })} /></div>
      </Modal>}
    </>
  )
}

export default function Forecast() {
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') || 'plan'
  const setTab = (t) => setSp(t === 'plan' ? {} : { tab: t })
  return (
    <div>
      <Encabezado titulo="Forecast y plan de demanda" sub={<>El <Termino id="forecast">forecast</Termino> sale de la historia; el <Termino id="plan">plan</Termino> suma los ajustes comerciales aprobados. Cada celda es el plan del mes en piezas.</>} />
      <Pestanas valor={tab} onChange={setTab} opciones={[['plan', 'Plan por SKU y canal'], ['ajustes', 'Ajustes']]} />
      {tab === 'plan' ? <Plan /> : <Ajustes />}
    </div>
  )
}
