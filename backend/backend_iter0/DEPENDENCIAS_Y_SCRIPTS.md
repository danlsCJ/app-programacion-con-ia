# Dependencias y Scripts — Backend Iteración 0
**Proyecto:** AgendaPro SaaS · TS14 · Laboratorio 14
**Carpeta:** `backend_iter0/`
**Objetivo:** Estructura base del backend sin lógica de negocio (Iteración 0).

---

## 1. Comparativa: Original (Raíz) vs Iteración 0 (`backend_iter0/`)

### Archivo `package.json` original (en la raíz del proyecto):
```json
{
  "dependencies": {
    "json-server": "^0.17.4"
  }
}
```
* **Estado original:** Únicamente tenía el mock API (`json-server`), sin scripts de ejecución, sin framework backend y sin soporte de base de datos relacional.

---

### Archivo `backend_iter0/package.json` configurado:
```json
{
  "name": "agendapro-backend",
  "version": "1.0.0",
  "type": "module",
  "main": "src/server.js",
  "scripts": {
    "start": "node src/server.js",
    "dev": "nodemon src/server.js",
    "test": "node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand"
  },
  "dependencies": {
    "bcryptjs": "^2.4.3",
    "cors": "^2.8.5",
    "dotenv": "^16.4.5",
    "express": "^4.19.2",
    "jsonwebtoken": "^9.0.2",
    "pg": "^8.11.5"
  },
  "devDependencies": {
    "jest": "^29.7.0",
    "nodemon": "^3.1.0",
    "supertest": "^6.3.4"
  }
}
```

---

## 2. Detalle de Dependencias Agregadas

| Paquete | Versión | Tipo | Justificación en AGENTS.md |
|---|---|---|---|
| **`express`** | `^4.19.2` | Producción | Servidor HTTP principal según stack oficial (§2). Reemplaza json-server. |
| **`pg`** | `^8.11.5` | Producción | Driver nativo de PostgreSQL para control total de transacciones ACID y `SELECT FOR UPDATE` sin ORM pesado (§2). |
| **`dotenv`** | `^16.4.5` | Producción | Carga segura de variables de entorno desde `.env` sin quemar credenciales en código (§5.1). |
| **`cors`** | `^2.8.5` | Producción | Restricción estricta de dominios al origen definido en `CORS_ORIGIN` (`http://localhost:5500`), prohibiendo comodín `*` (§7). |
| **`bcryptjs`** | `^2.4.3` | Producción | Hashing y verificación de contraseñas de usuarios con algoritmo bcrypt (§2, §7). |
| **`jsonwebtoken`** | `^9.0.2` | Producción | Autenticación basada en tokens JWT con expiración estricta de 2 horas (`JWT_EXPIRES_IN=2h`) (§7). |
| **`nodemon`** | `^3.1.0` | Desarrollo | Recarga automática del servidor durante desarrollo. |
| **`jest`** | `^29.7.0` | Desarrollo | Framework de pruebas unitarias y de integración (§2, §15.3). |
| **`supertest`** | `^6.3.4` | Desarrollo | Cliente de pruebas HTTP para validar endpoints de Express contra contratos (§2). |

---

## 3. Detalle de Scripts Configurados

| Script | Comando | Uso y Propósito |
|---|---|---|
| **`npm start`** | `node src/server.js` | Ejecución en entorno de producción o pruebas estándar sin recarga. |
| **`npm run dev`** | `nodemon src/server.js` | Ejecución en desarrollo; monitorea cambios en `src/` y reinicia el servidor. |
| **`npm test`** | `node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand` | Ejecución de tests con Jest en modo ESModules nativo (`import`/`export`), ejecutando las suites en serie para evitar conflictos en base de datos. |

---

## 4. Configuración ESModules

Se agregó `"type": "module"` en `package.json` para permitir la sintaxis moderna de ECMAScript (`import ... from '...'`) en lugar de CommonJS (`require`), cumpliendo la directiva de AGENTS.md §5.2.

---

## 5. Alcance de `backend_iter0`

Esta carpeta representa fielmente la **Iteración 0**:
- ✅ Servidor base en Express (`src/app.js` y `src/server.js`).
- ✅ Conexión a base de datos (`src/config/db.js`).
- ✅ Endpoint de salud y diagnóstico (`GET /api/health` en `src/routes/health.routes.js`).
- ✅ Manejador de errores centralizado (`src/middlewares/errorHandler.js`).
- ✅ Middlewares de seguridad base (`auth.js` y `rbac.js`).
- ❌ **Sin lógica de negocio**: Se excluyeron las rutas y servicios transaccionales de citas y pagos (`appointments` y `payments`), que pertenecen a la Iteración 2.
