// Cliente del backend de forecast (FastAPI en Railway).
const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

let _token = localStorage.getItem('fc_token') || ''
let _user = JSON.parse(localStorage.getItem('fc_user') || 'null')

export const getUser = () => _user
// admin siempre puede; los demas segun su rol
export const puede = (...roles) => !!_user && (_user.rol === 'admin' || roles.includes(_user.rol))

export function cerrarSesion() {
  _token = ''; _user = null
  try { _cache.clear() } catch { /* aun no definida */ }
  localStorage.removeItem('fc_token'); localStorage.removeItem('fc_user')
}

export class ErrorApi extends Error {
  constructor(status, detalle) {
    const d = detalle && typeof detalle === 'object' ? detalle : { mensaje: String(detalle || 'Error') }
    super(d.mensaje || 'Error')
    this.status = status
    this.lista = d.errores || []
  }
}

// Cache corta de lecturas: volver a una pantalla ya vista es inmediato. Cualquier cambio (POST, PATCH, DELETE) la vacia.
const _cache = new Map()
const CACHE_MS = 60000
export const vaciarCache = () => _cache.clear()

async function pedir(ruta, opts = {}) {
  const lectura = !opts.method || opts.method === 'GET'
  if (lectura && !opts.blob && !opts.fresco) {
    const c = _cache.get(ruta)
    if (c && Date.now() - c.t < CACHE_MS) return c.v
  }
  const v = await _pedir(ruta, opts)
  if (lectura && !opts.blob) _cache.set(ruta, { t: Date.now(), v })
  else if (!lectura) _cache.clear()
  return v
}

async function _pedir(ruta, opts = {}) {
  const headers = { ...(opts.headers || {}) }
  if (_token) headers.Authorization = 'Bearer ' + _token
  const esForm = opts.body instanceof FormData
  if (opts.body && !esForm) headers['Content-Type'] = 'application/json'
  let r
  try {
    r = await fetch(API_URL + ruta, { ...opts, headers, body: opts.body && !esForm ? JSON.stringify(opts.body) : opts.body })
  } catch {
    throw new ErrorApi(0, 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.')
  }
  if (r.status === 401 && _token) { cerrarSesion(); window.location.reload() }
  if (!r.ok) {
    let d; try { d = (await r.json()).detail } catch { d = r.statusText }
    if (!d) d = `El servidor respondió ${r.status} sin detalle. Revisa que VITE_API_URL apunte al backend.`
    throw new ErrorApi(r.status, d)
  }
  return opts.blob ? r.blob() : r.json()
}

export async function login(usuario, password) {
  const d = await pedir('/api/auth/login', { method: 'POST', body: { usuario, password } })
  _token = d.token; _user = { usuario: d.usuario, nombre: d.nombre, rol: d.rol, canales: d.canales }
  localStorage.setItem('fc_token', _token); localStorage.setItem('fc_user', JSON.stringify(_user))
  return _user
}

const q = (o) => {
  const s = Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== false && v !== null).map(([k, v]) => `${k}=${encodeURIComponent(v === true ? 'true' : v)}`).join('&')
  return s ? '?' + s : ''
}
const archivo = (a, extra = {}) => { const f = new FormData(); f.append('archivo', a); Object.entries(extra).forEach(([k, v]) => f.append(k, v)); return f }

export const api = {
  tablero: () => pedir('/api/tablero'),
  rResumen: () => pedir('/api/reportes/resumen'),
  rPrecision: () => pedir('/api/reportes/precision'),
  rCumplimiento: (fin, meses, corte) => pedir(`/api/reportes/cumplimiento?fin=${fin || ''}&meses=${meses || 1}&corte=${corte || 'inicio'}`),
  rCumplimientoDetalle: (canal, fin, meses, corte) => pedir(`/api/reportes/cumplimiento/detalle?canal=${encodeURIComponent(canal)}&fin=${fin || ''}&meses=${meses || 1}&corte=${corte || 'inicio'}`),
  rInventario: () => pedir('/api/reportes/inventario'),
  rPerdidas: (meses) => pedir('/api/reportes/perdidas' + q({ meses })),
  rAbcProductos: (celda) => pedir('/api/reportes/abc-xyz/productos' + q({ celda })),
  caidaSugerida: (p) => pedir('/api/eventos/caida-sugerida' + q(p)),
  caidaSinStock: (b) => pedir('/api/eventos/caida-sin-stock', { method: 'POST', body: b }),
  rAbcXyz: () => pedir('/api/reportes/abc-xyz'),
  rMargen: (canal) => pedir('/api/reportes/margen' + q({ canal })),
  // forecast
  correr: () => pedir('/api/forecast/correr', { method: 'POST' }),
  corridas: () => pedir('/api/forecast/corridas'),
  marcarOficial: (id) => pedir(`/api/forecast/corridas/${id}/oficial`, { method: 'POST' }),
  plan: (p) => pedir('/api/forecast/plan' + q(p)),
  series: (p) => pedir('/api/forecast/series' + q(p)),
  general: () => pedir('/api/forecast/general'),
  serie: (sku, canal) => pedir('/api/forecast/serie' + q({ sku, canal })),
  compras: (p) => pedir('/api/forecast/compras' + q(p)),
  clerbotComenta: (b) => pedir('/api/ia/comentar', { method: 'POST', body: b }),
  sugerirProyeccion: (b) => pedir('/api/ia/sugerir-proyeccion', { method: 'POST', body: b }),
  proyeccion: (p) => pedir('/api/forecast/proyeccion' + q(p)),
  proyeccionResumen: (p) => pedir('/api/forecast/proyeccion/resumen' + q(p)),
  // ajustes
  ajustes: (estado) => pedir('/api/ajustes' + q({ estado })),
  ajusteProponer: (b) => pedir('/api/ajustes', { method: 'POST', body: b }),
  ajusteResolver: (id, decision, nota) => pedir(`/api/ajustes/${id}/resolver`, { method: 'POST', body: { decision, nota } }),
  // eventos y atipicas
  eventos: (estado) => pedir('/api/eventos' + q({ estado })),
  eventoCrear: (b) => pedir('/api/eventos', { method: 'POST', body: b }),
  eventoCerrar: (id) => pedir(`/api/eventos/${id}/cerrar`, { method: 'POST' }),
  atipicas: (estado, direccion) => pedir('/api/eventos/atipicas' + q({ estado, direccion })),
  atipicaClientes: (id) => pedir(`/api/eventos/atipicas/${id}/clientes`),
  rClientesAtipicos: (meses) => pedir('/api/reportes/clientes-atipicos' + q({ meses })),
  atipicasDetectar: () => pedir('/api/eventos/atipicas/detectar', { method: 'POST' }),
  atipicaRevisar: (id, b) => pedir(`/api/eventos/atipicas/${id}/revisar`, { method: 'POST', body: b }),
  // ventas perdidas
  perdidas: (p) => pedir('/api/perdidas' + q(p)),
  perdidaCrear: (b) => pedir('/api/perdidas', { method: 'POST', body: b }),
  perdidaEstado: (id, estado) => pedir(`/api/perdidas/${id}`, { method: 'PATCH', body: { estado } }),
  perdidasPlantilla: () => pedir('/api/perdidas/plantilla', { blob: true }),
  perdidasCargar: (a) => pedir('/api/perdidas/cargar', { method: 'POST', body: archivo(a) }),
  semanas: () => pedir('/api/perdidas/semanas'),
  semanaCerrar: (s) => pedir(`/api/perdidas/semanas/${s}/cerrar`, { method: 'POST' }),
  // cargas
  plantillaCarga: () => pedir('/api/cargas/plantilla', { blob: true }),
  subirCarga: (a, erp, corte, canal_defecto) => pedir('/api/cargas/archivo', { method: 'POST', body: archivo(a, { erp, corte, canal_defecto }) }),
  syncOdoo: (meses) => pedir('/api/cargas/odoo' + q({ meses }), { method: 'POST' }),
  historial: () => pedir('/api/cargas/historial'),
  frescura: () => pedir('/api/cargas/frescura'),
  actualizacion: () => pedir('/api/cargas/actualizacion', { fresco: true }),
  actualizar: (forecast = false) => pedir('/api/cargas/actualizar', { method: 'POST', body: { forecast } }),
  // ia
  iaEstado: () => pedir('/api/ia/estado'),
  iaChat: (mensajes, contexto) => pedir('/api/ia/chat', { method: 'POST', body: { mensajes, contexto } }),
  iaUso: () => pedir('/api/ia/uso'),
  // admin
  canales: () => pedir('/api/admin/canales'),
  canalGuardar: (b) => pedir('/api/admin/canales', { method: 'POST', body: b }),
  odooEstado: () => pedir('/api/admin/odoo/estado'),
  odooDiagnostico: () => pedir('/api/admin/odoo/diagnostico'),
  canalesMapa: () => pedir('/api/admin/canales/mapa'),
  canalOrden: (manda) => pedir('/api/admin/canales/orden', { method: 'PUT', body: { manda } }),
  canalRegla: (b) => pedir('/api/admin/canales/regla', { method: 'PUT', body: b }),
  equivalencias: () => pedir('/api/admin/equivalencias'),
  equivalenciasPlantilla: () => pedir('/api/admin/equivalencias/plantilla', { blob: true }),
  equivalenciasCargar: (a) => pedir('/api/admin/equivalencias/cargar', { method: 'POST', body: archivo(a) }),
  productos: (texto) => pedir('/api/admin/productos' + q({ q: texto })),
  parametros: () => pedir('/api/admin/parametros'),
  parametrosGuardar: (b) => pedir('/api/admin/parametros', { method: 'PUT', body: b }),
  productosPlantilla: () => pedir('/api/admin/productos/plantilla', { blob: true }),
  productosCargar: (a) => pedir('/api/admin/productos/cargar', { method: 'POST', body: archivo(a) }),
  productoEditar: (sku, b) => pedir(`/api/admin/productos/${encodeURIComponent(sku)}`, { method: 'PATCH', body: b }),
  usuarios: () => pedir('/api/auth/usuarios'),
  usuarioGuardar: (b) => pedir('/api/auth/usuarios', { method: 'POST', body: b }),
  cambiarClave: (actual, nueva) => pedir('/api/auth/clave', { method: 'POST', body: { actual, nueva } }),
  bitacora: () => pedir('/api/admin/bitacora'),
}
