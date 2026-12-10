import { Encabezado, GLOSARIO } from './ui.jsx'

// Diagrama del flujo: de los datos a la compra
function Flujo() {
  const pasos = [
    { t: 'Datos', d: ['Odoo cada noche', 'SAP y Retail ONE', 'cada semana'] },
    { t: 'Historia limpia', d: ['Ventas + ventas perdidas', 'Atípicas revisadas', 'Canal de cada venta'] },
    { t: 'Forecast', d: ['Varios métodos por SKU', 'Gana el que menos falla', 'Rango p10 a p90'] },
    { t: 'Plan de demanda', d: ['Ajustes de gerentes', 'Aprueba Planeación', 'o el director'] },
    { t: 'Requerimiento', d: ['Demanda del periodo', '+ stock de seguridad', '- disponible y en camino'] },
    { t: 'Compras', d: ['Revisa y confirma', 'Compra en el ERP', '(última palabra)'] },
  ]
  const W = 1000, bw = 146, gap = (W - pasos.length * bw) / (pasos.length - 1)
  return (
    <svg className="vt-chart vt-diagrama" viewBox={`0 0 ${W} 210`} role="img" aria-label="Flujo de la planeación de la demanda">
      <defs><marker id="flecha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--ink-3)" /></marker></defs>
      {pasos.map((p, i) => {
        const x = i * (bw + gap)
        const clave = i === 3
        return (
          <g key={p.t}>
            <rect x={x} y={30} width={bw} height={132} rx="10" fill={clave ? 'var(--accent-soft)' : 'var(--surface)'} stroke={clave ? 'var(--accent)' : 'var(--border-strong)'} />
            <circle cx={x + 20} cy={30} r="13" fill="var(--primary)" />
            <text x={x + 20} y={35} textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--on-primary)">{i + 1}</text>
            <text x={x + bw / 2} y={68} textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--ink)">{p.t}</text>
            {p.d.map((l, j) => <text key={j} x={x + bw / 2} y={96 + j * 20} textAnchor="middle" fontSize="12" fill="var(--ink-2)">{l}</text>)}
            {i < pasos.length - 1 && <line x1={x + bw + 4} y1={96} x2={x + bw + gap - 4} y2={96} stroke="var(--ink-3)" strokeWidth="2" markerEnd="url(#flecha)" />}
          </g>
        )
      })}
      <path d={`M ${3 * (bw + gap) + bw / 2} 162 V 192 H ${1 * (bw + gap) + bw / 2} V 166`} fill="none" stroke="var(--ink-3)" strokeDasharray="5 4" markerEnd="url(#flecha)" />
      <text x={2 * (bw + gap) + bw / 2 + gap / 2} y={206} textAnchor="middle" fontSize="12" fill="var(--ink-3)">Eventos de la política 12 y minutas de las reuniones retroalimentan la historia y el plan</text>
    </svg>
  )
}

// Calendario mensual del proceso
function Calendario() {
  const tramos = [
    { de: 1, a: 9, t: 'Revisión con gerentes de canal', d: 'Desviaciones forecast contra real y ajustes con motivo', c: 'var(--serie-1)' },
    { de: 7, a: 8, t: 'Actualizar plan', d: 'Planeación integra ajustes', c: 'var(--serie-7)' },
    { de: 10, a: 10, t: 'Entrega a Compras', d: 'A más tardar el día 10, con copia a Dirección', c: 'var(--serie-2)' },
    { de: 11, a: 31, t: 'Compras revisa y confirma', d: 'Plan de compras en el ERP', c: 'var(--serie-3)' },
  ]
  const W = 1000, M = 20, X = (d) => M + ((d - 1) / 31) * (W - 2 * M)
  return (
    <svg className="vt-chart vt-diagrama" viewBox={`0 0 ${W} 250`} role="img" aria-label="Calendario mensual del proceso">
      <line x1={X(1)} x2={X(32)} y1={40} y2={40} stroke="var(--border-strong)" />
      {[1, 5, 10, 15, 20, 25, 31].map(d => <g key={d}><line x1={X(d)} x2={X(d)} y1={35} y2={45} stroke="var(--border-strong)" /><text x={X(d)} y={26} textAnchor="middle" fontSize="12" fill="var(--ink-3)">Día {d}</text></g>)}
      {tramos.map((t, i) => {
        const y = 62 + i * 46
        const x1 = X(t.de), x2 = Math.max(X(t.a + 1), x1 + 10)
        return (
          <g key={t.t}>
            <rect x={x1} y={y} width={x2 - x1} height="14" rx="4" fill={t.c} />
            <text x={x2 + 8 > W - 260 ? x1 - 8 : x2 + 8} y={y + 11} textAnchor={x2 + 8 > W - 260 ? 'end' : 'start'} fontSize="13" fontWeight="700" fill="var(--ink)">{t.t}</text>
            <text x={x2 + 8 > W - 260 ? x1 - 8 : x2 + 8} y={y + 29} textAnchor={x2 + 8 > W - 260 ? 'end' : 'start'} fontSize="12" fill="var(--ink-2)">{t.d}</text>
          </g>
        )
      })}
    </svg>
  )
}

function Requerimiento() {
  // Ejemplo del procedimiento: SS 10, disponible 5, forecast 90
  const W = 1000, H = 190, esc = 7.2, x0 = 60
  const barras = [
    { t: 'Demanda del periodo', v: 90, c: 'var(--serie-1)' },
    { t: 'Falta para stock de seguridad', v: 5, c: 'var(--serie-2)' },
  ]
  let x = x0
  return (
    <svg className="vt-chart vt-diagrama" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Ejemplo de requerimiento de compra: 90 por demanda más 5 urgentes, total 95">
      <text x={x0} y={24} fontSize="13" fill="var(--ink-2)">Ejemplo: stock de seguridad 10, disponible 5, forecast del periodo 90</text>
      {barras.map(b => {
        const w = b.v * esc, xi = x
        x += w + 2
        return <g key={b.t}><rect x={xi} y={44} width={w} height={36} rx="4" fill={b.c} />
          <text x={xi + w / 2} y={102} textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--ink)">{b.v}</text>
          <text x={xi + w / 2} y={120} textAnchor="middle" fontSize="12" fill="var(--ink-2)">{b.t}</text></g>
      })}
      <text x={x + 14} y={68} fontSize="20" fontWeight="700" fill="var(--ink)">= 95 a comprar</text>
      <text x={x0} y={160} fontSize="12" fill="var(--ink-3)">Total = demanda del periodo + stock de seguridad - disponible - en camino. La parte naranja se marca como urgente:</text>
      <text x={x0} y={178} fontSize="12" fill="var(--ink-3)">primero se busca traspaso entre almacenes o adelantar una orden en camino; si no hay, compra urgente.</text>
    </svg>
  )
}

export default function Guia() {
  return (
    <div className="vt-stack">
      <Encabezado titulo="Cómo funciona" sub="El proceso de planeación de la demanda de Grupo CLER, de los datos a la compra, y el significado de cada término que aparece en la plataforma." />
      <section className="cl-card vz-card"><h3 style={{ margin: 0 }}>De los datos a la compra</h3><Flujo /></section>
      <section className="cl-card vz-card"><h3 style={{ margin: 0 }}>Calendario de cada mes</h3>
        <p className="cl-muted" style={{ margin: 0 }}>Cada cuatrimestre (enero, mayo y septiembre) se presenta el presupuesto con un año hacia adelante.</p><Calendario /></section>
      <section className="cl-card vz-card"><h3 style={{ margin: 0 }}>Cómo se calcula la compra</h3><Requerimiento /></section>
      <section className="cl-card vz-card"><h3 style={{ margin: 0 }}>Cómo se elige el pronóstico</h3>
        <p>Para cada producto y canal, el sistema prueba varios métodos y se queda con el que mejor le habría atinado en el pasado: regresa en el tiempo hasta 4 veces, pronostica los 12 meses siguientes (lo que importa para comprar) y compara contra lo que pasó. Si dos empatan, gana el más sencillo.</p>
        <ul className="vt-lista">
          <li><strong>Promedio móvil y suavizado:</strong> para productos estables; el suavizado da más peso a los meses recientes.</li>
          <li><strong>Tendencia:</strong> para productos que van creciendo o cayendo; la tendencia se modera un poco hacia el futuro (a 12 meses conserva cerca de 87 % del cambio) para no proyectar crecimientos eternos.</li>
          <li><strong>Estacional:</strong> quita la temporada, proyecta la tendencia y vuelve a poner la temporada. <strong>Mismo mes del año anterior:</strong> repite el año pasado.</li>
          <li><strong>Tendencia + temporada (Holt-Winters):</strong> sigue al mismo tiempo si el producto crece y cómo se mueve en el año; tendencia y factores se actualizan cada mes.</li>
          <li><strong>Demanda intermitente:</strong> para refacciones que pasan meses sin venderse; estima cada cuánto se vende y cuánto.</li>
        </ul>
        <p>En el detalle de cada SKU (Forecast) está el <strong>año típico</strong> del producto y la cuenta <strong>tendencia × temporada</strong> mes por mes. Referencia: Canela, Alegre e Ibarra, <em>Quantitative Methods for Management</em> (2019), capítulos 10 a 13.</p>
      </section>
      <section className="cl-card vz-card"><h3 style={{ margin: 0 }}>Política de inventario sugerida</h3>
        <p>Cada SKU tiene su propio nivel de servicio. Si quedarse sin pieza cuesta mucho (margen alto) y guardarla cuesta poco, conviene un nivel alto; si es al revés, uno más bajo. Con ese nivel, el error real del forecast y la variación del tiempo de entrega se calculan el stock de seguridad, el mínimo y el máximo. Se compra hasta el máximo respetando MOQ y múltiplo.</p>
        <ul className="vt-lista">
          <li><strong>Quiebre:</strong> existencia en cero con demanda. <strong>Urge anticipar:</strong> hay OC, pero llega tarde. <strong>Crítico:</strong> ya se consumió el stock de seguridad. <strong>Ordenar:</strong> en punto de reorden. <strong>Sobreinventario:</strong> arriba del máximo + 20 %.</li>
          <li><strong>Rentabilidad:</strong> margen anual entre el costo de tenerlo guardado. Menos de 1× = guardarlo se come el margen.</li>
          <li>Los parámetros (costo de mantener, piso y techo de servicio, tolerancias) están en Administración &gt; Política de inventario. Basado en la hoja Inv_Compras v4.3.</li>
        </ul>
      </section>
      <section className="cl-card vz-card"><h3 style={{ margin: 0 }}>Qué hace cada quien</h3>
        <div className="cl-tablewrap"><table className="cl-table"><thead><tr><th>Rol</th><th>En la plataforma</th></tr></thead><tbody>
          <tr><td>Planeación de la demanda</td><td>Calcula el forecast, revisa atípicas, aprueba ajustes, entrega a Compras.</td></tr>
          <tr><td>Gerente de canal</td><td>Propone ajustes con motivo y avisa eventos extraordinarios (política 12). Solo ve sus canales.</td></tr>
          <tr><td>Director comercial</td><td>Valida y aprueba ajustes de sus canales.</td></tr>
          <tr><td>Compras</td><td>Consulta el requerimiento y decide la compra (última palabra).</td></tr>
          <tr><td>Captura</td><td>Sube los archivos semanales de SAP y Retail ONE y registra ventas perdidas; cierra cada semana.</td></tr>
        </tbody></table></div></section>
      <section className="cl-card vz-card"><h3 style={{ margin: 0 }}>Glosario</h3>
        <dl className="vt-glosario">{Object.values(GLOSARIO).map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl></section>
    </div>
  )
}
