import { useSearchParams } from 'react-router-dom'
import { Pestanas, Encabezado, Termino } from './ui.jsx'
import { Atipicas, EventosLista } from './Eventos.jsx'
import { Registros, Semanas } from './Perdidas.jsx'
import ClientesAtipicos from './ClientesAtipicos.jsx'

export default function Seguimiento() {
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') || 'atipicas'
  return (
    <div>
      <Encabezado titulo="Seguimiento" sub={<>Lo que no está en la historia normal: <Termino id="atipica">ventas atípicas</Termino>, eventos avisados por los canales (política 12) y <Termino id="perdida">ventas perdidas</Termino>.</>} />
      <Pestanas valor={tab} onChange={t => setSp(t === 'atipicas' ? {} : { tab: t })} opciones={[['atipicas', 'Ventas atípicas'], ['clientes', 'Clientes y vendedores'], ['eventos', 'Eventos avisados'], ['perdidas', 'Ventas perdidas'], ['semanas', 'Cierre semanal']]} />
      {tab === 'atipicas' && <Atipicas />}
      {tab === 'clientes' && <ClientesAtipicos />}
      {tab === 'eventos' && <EventosLista />}
      {tab === 'perdidas' && <Registros />}
      {tab === 'semanas' && <Semanas />}
    </div>
  )
}
