import { useMemo, useState } from 'react'
import { api } from './api.js'
import { useDatos, Cargando, Fallo, Tabla, Segmentos, Termino, num, pesos, pesosCorto, mesCorto, fechaMx, descargarCsv, Rejilla } from './ui.jsx'
import { Grafica, BarrasH, TablaSimple, Lecturas } from './charts.jsx'

// Pedidos fuera de lo normal: quien compro y quien vendio, para acercarse y decidir si se repetira.
export default function ClientesAtipicos() {
  const [meses, setMeses] = useState('3')
  const d = useDatos(() => api.rClientesAtipicos(meses), [meses])
  const [vendedor, setVendedor] = useState('')
  const [cliente, setCliente] = useState('')
  const [canal, setCanal] = useState('')
  const pedidos = useMemo(() => (d.datos?.pedidos || []).filter(p => (!vendedor || p.vendedor === vendedor) && (!cliente || p.cliente === cliente) && (!canal || p.canal === canal)), [d.datos, vendedor, cliente, canal])
  const opciones = (campo) => [...new Set((d.datos?.pedidos || []).map(p => p[campo]))].sort()
  if (d.error) return <Fallo error={d.error} onReintentar={d.reintentar} />
  if (!d.datos) return <Cargando />
  const x = d.datos
  const top = (lista, campo) => lista.slice(0, 10).map(r => ({ nombre: r[campo], valor: r.monto_excedente, detalle: `${r.pedidos} pedido${r.pedidos !== 1 ? 's' : ''}` }))
  const columnas = [
    { k: 'fecha', t: 'Fecha', nw: true, f: p => fechaMx(p.fecha) }, { k: 'cliente', t: 'Cliente', nw: true }, { k: 'vendedor', t: 'Vendedor', nw: true }, { k: 'canal', t: 'Canal', nw: true },
    { k: 'documento', t: 'Pedido' }, { k: 'sku', t: 'SKU' }, { k: 'descripcion', t: 'Descripción', f: p => <span className="vt-celda-larga">{p.descripcion}</span> },
    { k: 'cantidad', t: 'Piezas', num: true, f: p => num(p.cantidad) },
    { k: 'pedido_tipico', t: 'Pedido típico', num: true, f: p => num(p.pedido_tipico) },
    { k: 'veces', t: 'Veces lo normal', num: true, f: p => p.veces != null ? `${num(p.veces, 1)}×` : '-' },
    { k: 'monto', t: 'Monto', num: true, f: p => pesos(p.monto) },
    { k: 'monto_excedente', t: 'Arriba de lo normal', num: true, f: p => <strong>{pesos(p.monto_excedente)}</strong> },
  ]
  return (
    <div className="vt-stack">
      <div className="cl-filters">
        <Segmentos etiqueta="Periodo" valor={meses} onChange={setMeses} opciones={[['1', 'Último mes'], ['3', '3 meses'], ['6', '6 meses'], ['12', '12 meses']]} />
        <div className="cl-field"><label htmlFor="cav">Vendedor</label><select id="cav" className="cl-input" value={vendedor} onChange={e => setVendedor(e.target.value)}><option value="">Todos</option>{opciones('vendedor').map(v => <option key={v}>{v}</option>)}</select></div>
        <div className="cl-field"><label htmlFor="cac">Cliente</label><select id="cac" className="cl-input" value={cliente} onChange={e => setCliente(e.target.value)}><option value="">Todos</option>{opciones('cliente').map(v => <option key={v}>{v}</option>)}</select></div>
        <div className="cl-field"><label htmlFor="cak">Canal</label><select id="cak" className="cl-input" value={canal} onChange={e => setCanal(e.target.value)}><option value="">Todos</option>{opciones('canal').map(v => <option key={v}>{v}</option>)}</select></div>
        <span className="cl-spacer" />
        <button className="cl-btn" disabled={!pedidos.length} onClick={() => descargarCsv('pedidos_atipicos.csv', columnas.map(c => ({ t: c.t, k: c.k })), pedidos)}>Descargar CSV</button>
      </div>
      <p className="vt-nota">Un pedido es atípico cuando la cantidad supera por mucho el pedido típico de ese producto (mediana de los últimos 24 meses; al menos {num(x.regla.veces_mediana, 0)} veces) y su monto pasa de {pesos(x.regla.monto_minimo)}. Sirve para preguntarle al vendedor y al cliente si la compra se repetirá. Es <Termino id="atipica">distinto</Termino> de la venta atípica del mes, que mira el total del SKU.</p>
      <div className="cl-kpis">
        <div className="cl-kpi"><div className="cl-kpi__label">Pedidos atípicos</div><div className="cl-kpi__value">{num(x.total_pedidos, 0)}</div><div className="cl-kpi__note">{mesCorto(x.desde)} a {mesCorto(x.hasta)}</div></div>
        <div className="cl-kpi"><div className="cl-kpi__label">Arriba de lo normal</div><div className="cl-kpi__value">{pesosCorto(x.pedidos.reduce((a, p) => a + p.monto_excedente, 0))}</div><div className="cl-kpi__note">monto extra contra un pedido típico</div></div>
        <div className="cl-kpi"><div className="cl-kpi__label">Clientes</div><div className="cl-kpi__value">{num(x.por_cliente.length, 0)}</div><div className="cl-kpi__note">{num(x.por_cliente.filter(c => c.cliente_nuevo).length, 0)} sin compras el año anterior</div></div>
        <div className="cl-kpi"><div className="cl-kpi__label">Vendedores</div><div className="cl-kpi__value">{num(x.por_vendedor.length, 0)}</div><div className="cl-kpi__note">con al menos un pedido atípico</div></div>
      </div>
      <Lecturas items={x.lecturas} />
      {x.total_pedidos > 0 && <Rejilla>
        <Grafica titulo="Clientes con más compra extraordinaria" subtitulo="Monto arriba de lo normal (10 principales)"
          tabla={<TablaSimple columnas={[{ k: 'cliente', t: 'Cliente' }, { k: 'pedidos', t: 'Pedidos', num: true }, { k: 'veces_habitual', t: 'Veces su compra habitual', num: true, f: r => r.cliente_nuevo ? 'Nuevo' : r.veces_habitual != null ? `${num(r.veces_habitual, 1)}×` : '-' }, { k: 'monto_excedente', t: 'Arriba de lo normal', num: true, f: r => pesos(r.monto_excedente) }, { k: 'vendedores', t: 'Vendedor', f: r => r.vendedores.join(', ') }]} filas={x.por_cliente} />}
          ayuda={<p>Cada barra es lo que el cliente compró por encima del pedido típico de cada producto. En la tabla, "veces su compra habitual" compara lo que compró en el periodo contra su promedio mensual del año anterior.</p>}>
          <BarrasH filas={top(x.por_cliente, 'cliente')} formato={pesos} />
        </Grafica>
        <Grafica titulo="Vendedores con más ventas atípicas" subtitulo="Monto arriba de lo normal (10 principales)"
          tabla={<TablaSimple columnas={[{ k: 'vendedor', t: 'Vendedor' }, { k: 'pedidos', t: 'Pedidos', num: true }, { k: 'clientes', t: 'Clientes', f: r => r.clientes.join(', ') }, { k: 'monto_excedente', t: 'Arriba de lo normal', num: true, f: r => pesos(r.monto_excedente) }]} filas={x.por_vendedor} />}
          ayuda={<p>Ayuda a saber con quién hablar: el vendedor sabe si fue un proyecto único, una licitación o un cliente que empezará a comprar más.</p>}>
          <BarrasH filas={top(x.por_vendedor, 'vendedor')} formato={pesos} color="var(--serie-2)" />
        </Grafica>
      </Rejilla>}
      <Tabla columnas={columnas} filas={pedidos} vacio="Sin pedidos atípicos con esos filtros." placeholder="Cliente, SKU, pedido..." />
    </div>
  )
}
