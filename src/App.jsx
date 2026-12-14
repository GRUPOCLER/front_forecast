import { useState, lazy, Suspense } from 'react'
import { NavLink, Navigate, Route, Routes, Link } from 'react-router-dom'
import { login, getUser, cerrarSesion, puede } from './api.js'
import { ToastProvider, Cargando } from './ui.jsx'
import Asistente, { AsistenteFlotante } from './Asistente.jsx'
import { ActualizarDatos } from './Actualizar.jsx'
const Tablero = lazy(() => import('./Tablero.jsx'))
const Forecast = lazy(() => import('./Forecast.jsx'))
const Compras = lazy(() => import('./Compras.jsx'))
const Proyeccion = lazy(() => import('./Proyeccion.jsx'))
const Reportes = lazy(() => import('./Reportes.jsx'))
const Seguimiento = lazy(() => import('./Seguimiento.jsx'))
const Cargas = lazy(() => import('./Cargas.jsx'))
const Admin = lazy(() => import('./Admin.jsx'))
const Guia = lazy(() => import('./Guia.jsx'))

function Pie() {
  return <footer className="vt-pie"><span>CLER Forecast · Planeación de la demanda de Grupo CLER</span><span>Realizado por el área de Transformación Digital 2026</span></footer>
}

function Login({ alEntrar }) {
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  async function enviar(e) {
    e.preventDefault(); setError(''); setCargando(true)
    try { alEntrar(await login(usuario, password)) } catch (err) { setError(err.message) } finally { setCargando(false) }
  }
  return (
    <div className="cl-login">
      <div className="cl-login__card">
        <span className="cl-logo cl-logo--color cl-logo--grande" role="img" aria-label="Grupo CLER" />
        <h1>CLER Forecast</h1>
        <span className="cl-muted">Planeación de la demanda de Grupo CLER</span>
        <form onSubmit={enviar}>
          <div className="cl-field"><label htmlFor="u">Usuario o correo</label><input id="u" className="cl-input" value={usuario} onChange={e => setUsuario(e.target.value)} autoComplete="username" autoFocus /></div>
          <div className="cl-field"><label htmlFor="p">Contraseña</label><input id="p" className="cl-input" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" aria-invalid={!!error} /></div>
          {error && <span className="cl-error" role="alert">{error}</span>}
          <button className="cl-btn cl-btn--primary" disabled={cargando || !usuario || !password}>{cargando ? 'Entrando...' : 'Entrar'}</button>
        </form>
        <span className="cl-help">Realizado por el área de Transformación Digital 2026</span>
      </div>
    </div>
  )
}

export default function App() {
  const [user, setUser] = useState(getUser())
  if (!user) return <ToastProvider><Login alEntrar={setUser} /></ToastProvider>
  return (
    <ToastProvider>
      <header className="cl-topbar">
        <Link to="/tablero" className="cl-brand"><span className="cl-logo" role="img" aria-label="Grupo CLER" /> Forecast</Link>
        <nav className="cl-nav" aria-label="Principal">
          <NavLink to="/tablero">Tablero</NavLink>
          <NavLink to="/forecast">Forecast</NavLink>
          <NavLink to="/compras">Compras</NavLink>
          <NavLink to="/proyeccion">Stock proyectado</NavLink>
          <NavLink to="/reportes">Reportes</NavLink>
          <NavLink to="/seguimiento">Seguimiento</NavLink>
          <NavLink to="/cargas">Cargas</NavLink>
          <NavLink to="/asistente">Asistente</NavLink>
          {puede('planeacion') && <NavLink to="/admin">Administración</NavLink>}
          <NavLink to="/guia">Cómo funciona</NavLink>
        </nav>
        <ActualizarDatos compacto />
        <span className="cl-user d-none d-md-inline">{user.nombre} ({user.rol})</span>
        <button className="cl-btn" onClick={() => { cerrarSesion(); setUser(null) }}>Salir</button>
      </header>
      <main className="cl-page">
        <Suspense fallback={<Cargando />}>
        <Routes>
          <Route path="/tablero" element={<Tablero />} />
          <Route path="/forecast" element={<Forecast />} />
          <Route path="/compras" element={<Compras />} />
          <Route path="/proyeccion" element={<Proyeccion />} />
          <Route path="/reportes" element={<Reportes />} />
          <Route path="/seguimiento" element={<Seguimiento />} />
          <Route path="/eventos" element={<Navigate to="/seguimiento" replace />} />
          <Route path="/perdidas" element={<Navigate to="/seguimiento?tab=perdidas" replace />} />
          <Route path="/cargas" element={<Cargas />} />
          <Route path="/asistente" element={<Asistente />} />
          <Route path="/guia" element={<Guia />} />
          <Route path="/admin" element={puede('planeacion') ? <Admin /> : <Navigate to="/tablero" replace />} />
          <Route path="*" element={<Navigate to="/tablero" replace />} />
        </Routes>
        </Suspense>
        <Pie />
      </main>
      <AsistenteFlotante />
    </ToastProvider>
  )
}
