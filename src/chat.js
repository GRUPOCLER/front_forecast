// Conversacion del asistente compartida entre el panel flotante y la pantalla completa.
// Estado de modulo + suscriptores (useSyncExternalStore); se guarda en sessionStorage.
import { useSyncExternalStore } from 'react'
import { api } from './api.js'

const CLAVE = 'fc.chat'
let estado = { mensajes: leer(), pensando: false, abierto: false, borrador: '', contexto: {} }
const subs = new Set()
function leer() { try { return JSON.parse(sessionStorage.getItem(CLAVE)) || [] } catch { return [] } }
function poner(cambios) {
  estado = { ...estado, ...cambios }
  if ('mensajes' in cambios) { try { sessionStorage.setItem(CLAVE, JSON.stringify(estado.mensajes.slice(-30))) } catch { /* modo privado */ } }
  subs.forEach(f => f())
}
export function useChat() {
  return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => estado)
}
export const abrirAsistente = (pregunta) => poner({ abierto: true, ...(pregunta ? { borrador: pregunta } : {}) })
export const cerrarAsistente = () => poner({ abierto: false })
export const fijarBorrador = (borrador) => poner({ borrador })
export const nuevaConversacion = () => poner({ mensajes: [] })
// Lo que el usuario esta viendo (SKU abierto, filtros). La pantalla se agrega sola desde la ruta.
export const fijarContexto = (c) => poner({ contexto: c || {} })

export async function enviarPregunta(texto, pantalla) {
  const pregunta = (texto ?? '').trim()
  if (!pregunta || estado.pensando) return
  const nueva = [...estado.mensajes, { rol: 'usuario', texto: pregunta }]
  poner({ mensajes: nueva, borrador: '', pensando: true })
  try {
    const r = await api.iaChat(nueva, { ...pantalla, ...estado.contexto })
    poner({ mensajes: [...nueva, { rol: 'asistente', texto: r.texto, acciones: r.acciones }] })
  } catch (e) {
    poner({ mensajes: [...nueva, { rol: 'asistente', texto: 'No se pudo responder: ' + e.message, error: true }] })
  } finally { poner({ pensando: false }) }
}
