# Iteración 1 — Seguridad del Backend
**Proyecto:** AgendaPro SaaS · TS14 · Laboratorio 14
**Carpeta:** `backend_iter1/`
**Objetivo:** Implementación de la capa de seguridad, autenticación JWT, autorización RBAC y auditoría antes de los procesos de negocio.

---

## 1. Alcance de `backend_iter1`

Esta carpeta representa fielmente el entregable de la **Iteración 1**:
- ✅ Endpoint `POST /api/auth/login` con verificación de contraseña mediante `bcryptjs`.
- ✅ Emisión de JSON Web Tokens (JWT) firmados con `JWT_SECRET` y expiración estricta de 2 horas (`JWT_EXPIRES_IN=2h`).
- ✅ Endpoint `POST /api/auth/logout`.
- ✅ Middleware de autenticación `authenticateToken` con manejo de códigos HTTP 401 (`UNAUTHORIZED`, `INVALID_TOKEN`).
- ✅ Middleware de autorización RBAC `authorizeRoles` con código HTTP 403 (`FORBIDDEN`) y mensaje único del contrato.
- ✅ Servicio inmutable de auditoría `audit.service.js` con registro en la tabla `audit_logs`.
- ✅ Registro de auditoría en inicios de sesión exitosos (`LOGIN_EXITOSO`) y fallidos (`LOGIN_FALLIDO`).
- ✅ Pruebas de seguridad automatizadas con Supertest + Jest (`backend_iter1/tests/security.test.js`).
- ❌ **Sin procesos de negocio de citas ni pagos:** Se excluyen `appointments` y `payments` (pertenecientes a la Iteración 2).

---

## 2. Componentes de Seguridad Implementados

### 2.1 Endpoint de Login (`POST /api/auth/login`)
- **Ubicación:** `backend_iter1/src/routes/auth.routes.js`
- **Consulta segura:** Utiliza consulta SQL parametrizada (`$1`) para prevenir inyecciones SQL:
  ```javascript
  const result = await query(
    'SELECT id, nombre, email, password_hash, rol, no_show_count, activo FROM users WHERE email = $1',
    [email.trim().toLowerCase()]
  );
  ```
- **Validación criptográfica:** Compara la contraseña en texto plano contra el hash almacenado mediante:
  ```javascript
  const passwordMatch = await bcrypt.compare(password, user.password_hash);
  ```
- **Generación de JWT:** Payload limpio que contiene `{ id, nombre, email, rol }`, firmado con `process.env.JWT_SECRET`.
- **Cero exposición de secretos:** `password_hash` nunca se incluye en la respuesta JSON.
- **Mensaje genérico:** Si el usuario no existe o la contraseña no coincide, responde siempre con el mismo mensaje genérico para evitar enumeración de usuarios:
  `"Credenciales inválidas. Verifica tu correo y contraseña."`

---

### 2.2 Middleware de Autenticación (`authenticateToken`)
- **Ubicación:** `backend_iter1/src/middlewares/auth.js`
- **Comportamiento:**
  - Extrae el token del encabezado `Authorization: Bearer <token>`.
  - Si no se proporciona token, responde con **401 Unauthorized**:
    ```json
    { "error": { "code": "UNAUTHORIZED", "message": "Token de autenticación no proporcionado." } }
    ```
  - Si el token está alterado o expiró, responde con **401 Unauthorized**:
    ```json
    { "error": { "code": "INVALID_TOKEN", "message": "El token es inválido o ha expirado." } }
    ```
  - Si es válido, inyecta la identidad decodificada en `req.user`.

---

### 2.3 Middleware de Autorización RBAC (`authorizeRoles`)
- **Ubicación:** `backend_iter1/src/middlewares/rbac.js`
- **Matriz Canónica de Roles:** `ADMIN`, `PROFESIONAL`, `CLIENTE`.
- **Comportamiento:**
  - Si el rol del usuario autenticado no está en la lista de roles permitidos para la ruta, responde estrictamente con **403 Forbidden** y el mensaje exacto exigido por `AGENTS.md v1.3 §6`:
    ```json
    { "error": { "code": "FORBIDDEN", "message": "No tienes permiso para hacer esta accion." } }
    ```

---

### 2.4 Servicio de Auditoría Inmutable (`logAudit`)
- **Ubicación:** `backend_iter1/src/services/audit.service.js`
- **Tabla afectada:** `audit_logs`
- **Campos registrados:**
  - `id`: Identificador con prefijo `aud-` y UUID aleatorio.
  - `user_id`: Identificador del usuario que ejecuta la acción (o `system`).
  - `accion`: Nombre de la operación (`LOGIN_EXITOSO`, `LOGIN_FALLIDO`, etc.).
  - `tabla_afectada`: Nombre de la tabla (`users`).
  - `registro_id`: ID del registro afectado.
  - `valores_anteriores` / `valores_nuevos`: JSONB con metadatos.
  - `ip_address`: Dirección IP del cliente.
  - `fecha_evento`: Timestamp del sistema.
- **Regla estricta:** Nunca se almacenan contraseñas, hashes ni tokens JWT en los logs ni en la auditoría.

---

## 3. Datos Semilla y Credenciales de Prueba

* **Archivo SQL:** `database/seed.sql` contiene los 9 usuarios canónicos con el hash bcrypt oficial:
  `$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW`
* **Contraseña demo universal:** `secret`
* **Documentación oficial:** `docs/USUARIOS_PRUEBA.md`

| ID | Nombre | Email | Rol | no_show_count |
|---|---|---|---|---|
| `usr-1` | Daniel Administrador | `daniel@agendapro.demo` | `ADMIN` | 0 |
| `usr-2` | Dra. Ana Torres | `ana.torres@agendapro.demo` | `PROFESIONAL` | 0 |
| `usr-3` | Dr. Luis Herrera | `luis.herrera@agendapro.demo` | `PROFESIONAL` | 0 |
| `usr-4` | María Torres | `maria.torres@gmail.com` | `CLIENTE` | 0 |
| `usr-5` | Carlos Peña | `carlos.pena@gmail.com` | `CLIENTE` | 1 |
| `usr-6` | Lucía Ramos | `lucia.ramos@gmail.com` | `CLIENTE` | 0 |
| `usr-7` | Ana Díaz | `ana.diaz@gmail.com` | `CLIENTE` | 0 |
| `usr-8` | José López | `jose.lopez@gmail.com` | `CLIENTE` | 3 (Alto riesgo) |
| `usr-9` | Pedro Salas | `pedro.salas@gmail.com` | `CLIENTE` | 0 |

---

## 4. Ejecución de Pruebas de Seguridad en `backend_iter1`

Desde la terminal en `backend_iter1/`:
```bash
npm test -- security.test.js --verbose
```
Verifica automáticamente:
1. Rechazo sin token (`401 UNAUTHORIZED`).
2. Rechazo con token alterado (`401 INVALID_TOKEN`).
3. Mitigación de inyección SQL (`' OR '1'='1`).
4. Mitigación de scripts XSS.
5. Verificación de almacenamiento exclusivo de hashes en BD.
6. Registro de eventos de login en la tabla `audit_logs`.
