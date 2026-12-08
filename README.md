# CLER Forecast - frontend

React + Vite con el estándar visual CLER UI (`src/cler-ui.css`). Consume el backend `back_forecast`.

## Railway
- Servicio estático desde este repo. Build: `npm run build`. Start: `npm run preview` (ya permite dominios `.up.railway.app`).
- Variable `VITE_API_URL` = URL pública del backend, sin diagonal final y sin `/api`. Se lee al compilar: si cambia, volver a desplegar.

## Pantallas
Tablero · Forecast (plan por SKU y canal, ajustes) · Compras (requerimiento con stock de seguridad y simulación) ·
Atípicas y eventos (política 12) · Ventas perdidas (captura y cierre semanal) · Cargas (Odoo, SAP, Retail ONE) ·
Asistente (Claude, solo forecast) · Administración.

## Local
```
cp .env.example .env   # y edita VITE_API_URL
npm install
npm run dev
```
