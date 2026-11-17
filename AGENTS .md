# AGENTS.md - AgendaPro SaaS - Version 1.3 final

Version: 1.3 final.
Base: AGENTS.md v1.2 fusionada mas AGENTS.md v1.0 linea base TS13 mas analisis completo de todos los archivos del proyecto y guia TS14.
Si un documento, un comentario en codigo o un dato en `db.json` contradice este archivo, gana este archivo.
No inventes datos, usuarios, horarios, precios, politicas ni endpoints. Usa solo los que estan aqui.
Si necesitas cambiar un campo congelado, primero actualiza este archivo y luego el codigo, nunca al reves.
Fecha demo congelada: 2026-11-16 para los datos semilla.
Fecha de hoy en pantallas y dashboard: fecha real del sistema, nunca 2026-11-16 hardcodeado.

## 1. Descripcion

AgendaPro SaaS es una plataforma web liviana de gestion de agendas, citas y pagos para profesionales independientes y centros con multiples especialistas. Automatiza reservas en linea, cobro de senas dinamicas, bloqueo temporal de pre-reservas de 10 minutos, lista de espera con ventana de 15 minutos y control de ausentismo.
Usuarios principales: Administradores y Recepcion, que comparten el rol `ADMIN`, Profesionales con rol `PROFESIONAL` y Clientes Finales con rol `CLIENTE`.
Regla cerrada: Recepcion no es un cuarto rol. Es `ADMIN` con otro nombre en pantalla. Nunca crear un rol `RECEPCIONISTA`, porque rompe el CHECK de `schema.sql` que solo permite `ADMIN`, `PROFESIONAL` y `CLIENTE`.
Proceso principal a demostrar en TS14: PT-3 Agendamiento de Citas mas PT-4 Procesamiento de Pago y Sena. Es el proceso transaccional mas importante. Los demas procesos se completan con el mismo metodo, uno a la vez.
Proyecto: AgendaPro, sistema de gestion de agendas, citas y pagos.
Contexto: Laboratorio TS14 de Programacion con IA y Proyecto Integrador.

## 2. Stack

Stack decidido y congelado. No cambiar sin actualizar este archivo y sin aprobacion del equipo.

- Backend: Node.js LTS v20 o superior con Express.js, JavaScript con ESModules. Se descarta FastAPI y NestJS. La mencion de FastAPI en INFRAESTRUCTURA.md y en la v1.0 queda cerrada por decision del equipo de backend.
- Base de datos: PostgreSQL 14 o superior. Driver nativo `pg`, sin ORM pesado, para control total de transacciones ACID y `SELECT FOR UPDATE`.
- Seguridad: `bcryptjs` para hash de contrasenas, `jsonwebtoken` para JWT sin estado, `cors` y `dotenv` para variables de entorno.
- Pruebas: Jest mas Supertest para pruebas automatizadas, mas extension REST Client con archivo `backend/tests/api.http` para pruebas manuales.
- Frontend: HTML5, CSS3 y JavaScript Vanilla con ES6 Modules, ejecutado en Live Server. Sin frameworks pesados. Mantener identidad visual de DISENO-FRONTEND.md: paleta `#0F2A3D`, `#14B8A6`, `#F59E0B`, tipografia Inter.
- Mock: `json-server` version `0.17.4`. No se usa v1 hasta actualizar `package.json`. Mock oficial con RBAC: `node server.js`. Ver seccion 5 Comandos.
- Infraestructura: AWS EC2 t3.small mas Nginx mas PostgreSQL mas Redis. Redis para colas de expiracion con TTL de 10 minutos para pre-reserva y 15 minutos para lista de espera, con BullMQ o equivalente para el worker que libera slots y ofertas expiradas.

## 3. Estructura

Estructura final segun TS14 Actividad 1.1, con las correcciones de nombres que exige la rubrica.

```text
AgendaPro/
  AGENTS.md
  server.js
  clear_db.py
  package.json
  package-lock.json
  .gitignore
  docs/
    ANALISIS_PROYECTO.md
    REQUISITOS_FUNCIONALES.md
    REQUISITOS_NO_FUNCIONALES.md
    DISENO-FRONTEND.md
    INFRAESTRUCTURA.md
    MODELO_DATOS.md
    API_CONTRATO.md
    MAPA_NAVEGACION.md
    USUARIOS_PRUEBA.md
  database/
    schema.sql
    seed.sql
    test_negative.sql
  backend/
    .env
    .env.example
    package.json
    src/
      config/
        db.js
      middlewares/
        auth.js
        rbac.js
        errorHandler.js
      routes/
        auth.routes.js
        users.routes.js
        professionals.routes.js
        policies.routes.js
        services.routes.js
        schedules.routes.js
        appointments.routes.js
        payments.routes.js
        waitlist.routes.js
        audit.routes.js
      controllers/
      services/
        appointments.service.js
        payments.service.js
        policies.service.js
        waitlist.service.js
        audit.service.js
      app.js
    tests/
      appointments.test.js
      security.test.js
      api.http
  frontend/
    AgendaPro-Prototipo-Frontend.html
    js/
      config.js
      main.js
      services/
        auth.service.js
        appointments.service.js
        payments.service.js
        services.service.js
        schedules.service.js
        policies.service.js
        waitlist.service.js
  mock-api/
    db.json
    routes.json
  evidencias/
```

Decisiones de estructura, ver seccion 16:
- Carpeta SQL: `database/`, no `db/`. TS14 exige `database/`. Los documentos viejos que decian `db/` quedan migrados. Si un comentario dice `db/schema.sql`, leer `database/schema.sql`.
- Entrada frontend: `frontend/AgendaPro-Prototipo-Frontend.html`, no `frontend/index.html`. La v1.2 se equivoco en ese nombre.
- Pruebas HTTP: canonico `backend/tests/api.http`. El archivo `pruebas.http` en raiz es legado y debe moverse a `backend/tests/api.http`. No mantener dos suites.
- `docs/USUARIOS_PRUEBA.md` es obligatorio por TS14. Debe existir con credenciales de prueba y hashes validos. No afirmar que ya existe si no esta creado.
- La logica de negocio vive en `backend/src/services/`, no en controladores y no en frontend.
- Los controladores solo hacen request y response.
- Los middlewares hacen JWT, RBAC y manejo centralizado de errores.
- `mock-api/db.json` es derivado del seed canonico. Nunca se edita a mano para que la demo pase. Se regenera desde `seed.sql`. Si `db.json` y `seed.sql` difieren, `seed.sql` gana.

## 4. Documentos de referencia

Documentos que son fuente de verdad, en este orden:
1. Este AGENTS.md, version 1.3 final.
2. `docs/API_CONTRATO.md` para endpoints, codigos y payloads, con las correcciones de la seccion 11.
3. `docs/MODELO_DATOS.md` para modelo relacional, con las correcciones de la seccion 13.
4. `docs/REQUISITOS_FUNCIONALES.md` para RF-01 a RF-19 y criterios de verificacion.
5. `docs/REQUISITOS_NO_FUNCIONALES.md` para RNF-01 a RNF-08 y matriz de autorizacion.
6. `docs/MAPA_NAVEGACION.md` para rutas por hash y navegacion por rol, con la correccion de REPROGRAMADA.
7. `docs/DISENO-FRONTEND.md` para identidad visual.
8. `docs/INFRAESTRUCTURA.md` para stack e infra, con la decision cerrada de Node mas Express.
9. `docs/ANALISIS_PROYECTO.md` solo para contexto del problema y actores. No es especificacion. No inventar reglas desde este documento.
10. Guia TS14 para procedimiento, tablas CP y DEF, y 7 pruebas de seguridad. Donde TS14 usa ejemplos genericos como `operador@ejemplo.com`, `POST /reservas`, `cliente_id: 1`, `fecha: 2026-12-01`, esos ejemplos no son canonicos de AgendaPro. Usar solo los datos de la seccion 10 de este archivo.

Correcciones obligatorias a los documentos de referencia:
- `MODELO_DATOS.md`: no decir que `schema.sql` incluye `CREATE DATABASE`, no decir que `sch-1` es Lunes a Viernes, no presentar la matriz CRUD como implementada, recuperar o eliminar los PNGs `diagrama_er_9tablas.png`, `matriz_crud.png`, `tabla_1_users.png` y otros si no estan en el repo.
- `API_CONTRATO.md` seccion 4: corregir la lista de citas que no existen en el seed, corregir que son 5 citas el 2026-11-16 no 6, aclarar que los errores 401, 403, 409 y 422 son del backend real no del mock.
- `MAPA_NAVEGACION.md`: corregir que reprogramar deja REPROGRAMADA. Hoy el codigo nunca usa REPROGRAMADA. O se implementa, o se corrige el mapa.

## 5. Comandos

Comandos oficiales. No crear un segundo comando de arranque ni una segunda base URL.

### 5.1 Variables de entorno

Archivo `backend/.env.example`, plantilla que si va a Git:
```
PORT=3000
DATABASE_URL=postgres://postgres:postgres@localhost:5432/agendapro
JWT_SECRET=cambiar_en_env_real_nunca_commitear
JWT_EXPIRES_IN=2h
CORS_ORIGIN=http://localhost:5500
FRONTEND_URL=http://localhost:5500
```
Archivo `backend/.env` real, nunca va a Git. Contiene los valores reales. Nunca commitear `JWT_SECRET` real.
Decision: puerto 3000 para AgendaPro, no 4000. El 4000 de TS14 es ejemplo generico. `JWT_EXPIRES_IN` 2h segun TS14, no 8h de la v1.2. `DATABASE_URL` con base `agendapro`, no `proyecto_db` generico de TS14. `CORS_ORIGIN` exactamente igual al origen del frontend, sin `*`.

### 5.2 Backend real

```
npm install
npm run dev
npm test
npm audit
```
Entrada: `backend/src/app.js`. Usar ESModules con `import`, no `require`. El ejemplo de TS14 Actividad 4 con `require('../src/app')` es CommonJS y no corre con `type: module` sin adaptarlo.
Endpoint de salud obligatorio, Iteracion 0: `GET /api/health`, responde estado del servidor y de la conexion a la base de datos.

### 5.3 Mock

Mock oficial: `node server.js`, escucha en `http://localhost:3000`, con middleware RBAC para `/audit_logs`.
Alternativa solo si `server.js` no esta disponible:
```
npx json-server mock-api/db.json --routes mock-api/routes.json --port 3000
```
Base URL mock: `http://localhost:3000`.
Frontend: `http://localhost:5500` con Live Server, o `http://localhost:54432` con `npx serve frontend`.
Regla cerrada: usar `localhost`, no `127.0.0.1`. La propuesta de `127.0.0.1:5500` queda descartada, porque `MAPA_NAVEGACION.md` advierte `ERR_NETWORK_ACCESS_DENIED` con `127.0.0.1`. El `CORS_ORIGIN=http://127.0.0.1:5500` de TS14 es ejemplo generico, no regla de AgendaPro.
Reseteo entre pruebas:
```
python clear_db.py
```
Antes de cada Prueba 1 o Prueba 2, restaurar `db.json` desde el seed canonico. Las pruebas son excluyentes. Si en Prueba 1 marcas `apt-2` como ATENDIDA, en Prueba 2 ya no puedes marcarla como NO_SHOW.

### 5.4 Pruebas HTTP

Abrir `backend/tests/api.http` con la extension REST Client de VS Code. La peticion con nombre `login` guarda el token, que se reutiliza en las siguientes con `Authorization: Bearer {{login.response.body.$.token}}`.

## 6. Convenciones

- Idioma: codigo y comentarios en ingles tecnico para identificadores, mensajes de usuario en espanol.
- Nombres: tablas en minuscula plural, columnas en `snake_case`, archivos de servicios con sufijo `.service.js`, rutas con sufijo `.routes.js`.
- IDs: todos TEXT con formato prefijado. `usr-`, `prof-`, `pol-`, `srv-`, `sch-`, `apt-`, `pay-`, `wtl-`, `aud-`. Prohibido IDs numericos en `payments` y prohibido IDs aleatorios en `appointments`.
- Fechas: `fecha` en formato `YYYY-MM-DD`, horas en `HH:MM` 24 horas. `dia_semana` 1 a 7, Domingo es 7, nunca 0.
- Formato de error unico, RNF-02, ver seccion 7. Usar `error.code`, no `error.codigo`. El `codigo` del ejemplo de TS14 es generico, no canonico.
```json
{ "error": { "code": "SLOT_CONFLICT", "message": "Ese horario se cruza con una cita confirmada. Elige otro bloque." } }
```
- Mensajes unicos, no se cambian sin actualizar este archivo:
  - 409: `Ese horario se cruza con una cita confirmada. Elige otro bloque.`
  - 403: `No tienes permiso para hacer esta accion.`
  - Conexion: `No se pudo conectar con el servidor. Intentalo de nuevo.` mas boton Reintentar en todos los bloques.
  - Login fallido: mensaje generico, sin indicar si fallo el correo o la contrasena.
- Codigos: POST 201, GET y PATCH 200, 400 validacion generica, 401 sin autenticacion, 403 sin permiso, 404 no encontrado, 409 conflicto de horario, 422 validacion de negocio, 500 error de servidor.
- `json-server` no valida nada. Toda validacion 409 y 422 que hoy vive en los servicios del frontend debe migrar al backend real.
- Manejo de errores centralizado en `backend/src/middlewares/errorHandler.js`. Prohibido devolver errores con formatos distintos por controlador.
- Todos los `fetch` usan `cache: no-store`.

## 7. Reglas de seguridad

- Autenticacion con JWT en backend real, con `jsonwebtoken` y `bcryptjs`. Prohibido confiar en headers `X-User-Id` y `X-User-Role` que el navegador puede falsificar. Hoy todo el RBAC depende de esos headers, es solo cosmetico. La v1.0 que los legitimaba como convencion queda descartada.
- El login actual solo compara email y rol, no verifica password. En backend real, verificar password con bcrypt contra `password_hash` y devolver JWT con expiracion 2h. Implementar en `backend/src/middlewares/auth.js` y `backend/src/middlewares/rbac.js`.
- Nunca exponer `password_hash` por API. Eliminar `GET /users` en backend real. Reemplazar por `POST /api/auth/login`.
- Nunca confiar en el `userId` o `userRole` que manda el frontend como parametros con valores por defecto como `usr-1` o `usr-4`. El backend debe tomar el usuario del token.
- Un PROFESIONAL solo puede crear y editar servicios, horarios y politicas de su propio `professional_id`. Hoy un PROFESIONAL puede crear para cualquier profesional.
- Un CLIENTE solo puede ver y modificar sus propias citas. Hoy no hay verificacion de propiedad.
- Nunca construir HTML con `innerHTML` usando datos sin escapar. Hoy `main.js` usa `innerHTML` con `nombre`, `fecha` y `estado` sin escapar. Usar `textContent` o escapar. Prueba XSS de TS14: registrar `<script>alert(1)</script>` debe mostrarse como texto, no ejecutarse.
- Nunca dejar que el frontend decida el estado final de un pago. El backend valida monto, cita y expiracion.
- CORS: solo permitir `CORS_ORIGIN` de `.env`, que es `http://localhost:5500`. Nunca `*` en produccion. Si aparece `blocked by CORS policy`, verificar que `CORS_ORIGIN` sea exactamente el origen del frontend.
- Consultas parametrizadas o ORM, nunca concatenar datos del usuario en una consulta. Prueba de inyeccion de TS14: ingresar `' OR '1'='1` en el correo del inicio de sesion debe dar acceso rechazado, sin errores de SQL en la respuesta.
- Nunca registrar contrasenas ni tokens en auditoria ni en logs.
- Nunca guardar password en texto plano. En DBeaver, `password_hash` debe mostrar solo hashes, ningun texto plano.
- Secrets en variables de entorno, nunca escritos en codigo.

### 7.1 Matriz RBAC canonica

| Accion | ADMIN | PROFESIONAL | CLIENTE |
| --- | --- | --- | --- |
| Ver Dashboard, PT-3, PT-4, PT-7 | Si | Si | Si |
| Crear horario PT-1 | Si | Si | No, 403 |
| Crear servicio PT-2 | Si | Si | No, 403 |
| Crear cita PT-3 | Si | Si | Si |
| Pagar PT-4 | Si | Si | Si |
| Check-in y No-Show PT-5 | Si | Si | No, 403 |
| Reprogramar y cancelar PT-6 | Si | Si | No, 403 |
| Crear espera PT-7 | Si | Si | Si |
| Editar politica PT-8 | Si | Si | No, 403 |
| Ver audit_logs | Si | No | No |

## 8. Reglas de trabajo

Reglas para agentes de IA y para el equipo, segun TS14 Actividad 2.1 y 1.2.

- Un proceso a la vez. Presentar un plan antes de generar. No pedir `haz todo el backend` en un solo prompt.
- Ciclo por incremento: 1 Planificar, 2 Generar, 3 Ejecutar, 4 Probar incluidos casos de error, 5 Revisar leyendo el codigo y pidiendo explicacion de lo que no se entienda.
- Antes de cada incremento, hacer copia de `backend` como `backend_iter1`, `backend_iter2`, etc. Si la IA dana algo que funcionaba, volver a esa copia. Para un solo archivo, usar Timeline de VS Code.
- No modificar el contrato ni el modelo sin aprobacion del equipo. Si el contrato y el modelo no coinciden, detenerse y preguntar.
- Leer este AGENTS.md antes de tocar codigo.
- Usar solo datos canonicos de la seccion 10.
- Mantener el formato de error unico de la seccion 6.
- Escribir codigo que funcione con la semilla canonica, no con datos de una prueba manual.
- Si encuentras una contradiccion, actualizar primero AGENTS.md y luego el codigo.
- Agregar prueba negativa o de flujo por cada regla nueva que agregues.
- Dejar registro de auditoria por cada mutacion critica.
- Usar el stack de la seccion 2. No cambiar a otro framework sin actualizar este archivo.
- No inventar usuarios, servicios, horarios, politicas ni endpoints.
- No cambiar un campo congelado sin actualizar AGENTS.md.
- No editar `db.json` a mano para que la demo pase.
- No hardcodear IDs, fechas, precios ni nombres de demo en el codigo.
- No usar `innerHTML` con datos sin escapar.
- No confiar en `X-User-Role` como seguridad.
- No crear un segundo comando de arranque ni una segunda base URL.
- No dejar texto basura como `fgsdg` en motivos de cancelacion.
- No afirmar que algo esta implementado si solo esta en un documento de diseno. La matriz CRUD de MODELO_DATOS.md describe lo deseado, no lo implementado. Verificar en codigo.
- No commitear `backend/.env` real ni `JWT_SECRET` real.
- No guardar la contrasena en el navegador. Guardar solo el token durante la sesion.
- Si el backend responde 401, cerrar sesion y redirigir al inicio de sesion. Si responde 403, mostrar mensaje de acceso denegado.
- Al integrar, no modificar pantallas de otros procesos. Mantener identidad visual de DISENO-FRONTEND.md.

## 9. Definicion de terminado TS14

- Actividad 1: proyecto organizado segun seccion 3, AGENTS.md con las 9 secciones de TS14 verificado y corregido, `backend/.env.example` sin valores reales y `docs/USUARIOS_PRUEBA.md` creado.
- Actividad 2: backend real en Node.js y Express con Postgres, con estructura base, `GET /api/health`, inicio de sesion con JWT, RBAC en servidor, auditoria, transaccion anti double-booking con `EXCLUDE` o `SELECT FOR UPDATE`, proceso principal PT-3 mas PT-4 implementado, y `GET /users` eliminado. Archivo `backend/tests/api.http` con peticiones de prueba.
- Actividad 3: frontend con inicio de sesion y proceso principal conectados al backend real, con `Authorization: Bearer <token>` en todas las peticiones al backend, con URL base real en `config.js` y URL de mock conservada en otra constante para procesos aun no implementados, con cierre de sesion.
- Actividad 4: tabla CP con cada RF del proceso principal, resultado de pruebas automatizadas con `npm test`, tabla de 7 pruebas de seguridad con resultado registrado, y tabla DEF de defectos con correccion y estado.
- Cierre: lista de verificacion de TS14 completa: proyecto organizado, AGENTS con 9 secciones, `.env.example` y `USUARIOS_PRUEBA.md`, `GET /api/health` y proceso principal funcionan, frontend conectado, 7 pruebas de seguridad registradas, defectos registrados.

## 10. Datos canonicos. La unica verdad

### 10.1 Usuarios semilla

Password de demo para todos los usuarios semilla: `secret`.
Hash bcrypt canonico: `$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW`
Este hash es solo para demo. Nunca se usa en produccion. Nunca se guarda password en texto plano. Nunca se expone `password_hash` por API. El endpoint `GET /users` actual lo expone, eso es un bug de seguridad y debe eliminarse en el backend real.
Credenciales de prueba completas van en `docs/USUARIOS_PRUEBA.md` segun TS14 Actividad 2.3, con hashes validos y sin exponer `password_hash` por API.

| ID | Nombre | Email canonico | Rol | no_show_count |
| --- | --- | --- | --- | --- |
| usr-1 | Daniel Administrador | daniel@agendapro.demo | ADMIN | 0 |
| usr-2 | Dra. Ana Torres | ana.torres@agendapro.demo | PROFESIONAL | 0 |
| usr-3 | Dr. Luis Herrera | luis.herrera@agendapro.demo | PROFESIONAL | 0 |
| usr-4 | Maria Torres | maria.torres@gmail.com | CLIENTE | 0 |
| usr-5 | Carlos Pena | carlos.pena@gmail.com | CLIENTE | 1 |
| usr-6 | Lucia Ramos | lucia.ramos@gmail.com | CLIENTE | 0 |
| usr-7 | Ana Diaz | ana.diaz@gmail.com | CLIENTE | 0 |
| usr-8 | Jose Lopez | jose.lopez@gmail.com | CLIENTE | 3 |
| usr-9 | Pedro Salas | pedro.salas@gmail.com | CLIENTE | 0 |

Decisiones cerradas:
- Emails de clientes son `@gmail.com`, como en `seed.sql`. Los emails `@cliente.demo` de `db.json` quedan jubilados. El boton `fillDemo` en `main.js` debe buscar `maria.torres@gmail.com`, no `maria.torres@cliente.demo`.
- Usuario de alto riesgo es Jose Lopez, `usr-8`, con 3 no-shows. Pedro Salas vuelve a 0. El valor 3 en Pedro en `db.json` es drift.
- Los `no_show_count` son el estado inicial de la demo. En el backend real, el contador debe incrementarse en la misma transaccion que marca NO_SHOW. Hoy el frontend solo cambia `estado` y nunca actualiza el contador. Eso es un bug.

### 10.2 Profesionales

| ID | user_id | Especialidad | Sede | Intervalo |
| --- | --- | --- | --- | --- |
| prof-1 | usr-2 | Medicina General y Estetica | Sede Central - Arequipa | 30 min |
| prof-2 | usr-3 | Dermatologia Clinica | Sede Central - Arequipa | 30 min |

Regla: 1 usuario profesional tiene 1 perfil profesional. 1 profesional tiene 1 politica activa.

### 10.3 Politica canonica

Solo existe `pol-1` para `prof-1`:
- `anticipacion_horas`: 24
- `porcentaje_sena_default`: 30
- `porcentaje_sena_alto_riesgo`: 100
- `umbral_no_shows`: 2

Los valores 5 y 26 que aparecen en `db.json` son drift de una prueba y estan prohibidos. Si la politica dice 24 horas, PT-6 calcula retencion con 24 horas, no con otro valor.
Regla de cobro dinamico: si `no_show_count >= umbral_no_shows`, la sena es `porcentaje_sena_alto_riesgo`. Si no, es `porcentaje_sena_default`. Hoy PT-3 no consulta la politica, solo usa el porcentaje del servicio. Eso es un bug. El calculo de sena debe usar politica mas historial del cliente.

### 10.4 Servicios canonicos

| ID | Profesional | Nombre | Duracion | Precio | Sena | Activo |
| --- | --- | --- | --- | --- | --- | --- |
| srv-1 | prof-1 | Corte + Color | 60 min | S/ 120.00 | 30% | Si |
| srv-2 | prof-1 | Consulta | 30 min | S/ 70.00 | 50% | Si |
| srv-3 | prof-1 | Limpieza facial | 45 min | S/ 90.00 | 30% | Si |
| srv-4 | prof-1 | Masaje relajante | 60 min | S/ 110.00 | 30% | No |

Reglas: nunca usar valores fijos `srv-1`, `120`, `36` en el frontend. Leer el servicio real y calcular `monto_sena = precio * porcentaje_sena / 100`. Nunca mostrar un servicio con `activo = false` como disponible para reservar. El mapa manual `mapaServ` en `main.js` que traduce nombres a IDs queda prohibido. Los IDs vienen de la API.

### 10.5 Jornadas canonicas

| ID | Profesional | dia_semana | fecha_bloqueo | Horario | Es bloqueo |
| --- | --- | --- | --- | --- | --- |
| sch-1 | prof-1 | 1 Lunes | null | 09:00 a 18:00 | No |
| sch-2 | prof-1 | 6 Sabado | null | 09:00 a 13:00 | No |
| sch-3 | prof-1 | null | 2026-11-20 | 00:00 a 23:59 | Si, feriado |

Correccion al MODELO_DATOS.md: `sch-1` es solo Lunes, no Lunes a Viernes. Lunes a Viernes son 5 filas, `sch-1` a `sch-5`, una por dia. Cuando el usuario elige Lunes a Viernes en PT-1, el frontend crea 5 jornadas, no reutiliza `sch-1`.
Regla: `dia_semana` va de 1 a 7, Domingo es 7, nunca 0. `hora_inicio` siempre menor que `hora_fin`.

### 10.6 Citas canonicas

| ID | Cliente | Profesional | Servicio | Fecha | Hora | Estado | Total | Sena |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| apt-1 | usr-4 | prof-1 | srv-1 | 2026-11-16 | 09:00 a 10:00 | ATENDIDA | 120.00 | 36.00 |
| apt-2 | usr-5 | prof-1 | srv-2 | 2026-11-16 | 10:30 a 11:00 | CONFIRMADA | 70.00 | 35.00 |
| apt-3 | usr-6 | prof-1 | srv-3 | 2026-11-16 | 11:30 a 12:15 | PENDIENTE_PAGO | 90.00 | 27.00 |
| apt-4 | usr-7 | prof-1 | srv-1 | 2026-11-16 | 14:00 a 15:00 | CANCELADA | 120.00 | 36.00 |
| apt-5 | usr-4 | prof-1 | srv-1 | 2026-11-17 | 10:00 a 11:00 | CONFIRMADA | 120.00 | 36.00 |
| apt-6 | usr-8 | prof-1 | srv-2 | 2026-11-16 | 17:00 a 17:30 | NO_SHOW | 70.00 | 35.00 |

Reglas:
- En 2026-11-16 hay 5 citas, no 6. `apt-5` es del dia siguiente. La afirmacion de 6 citas de hoy en API_CONTRATO.md es incorrecta.
- `apt-2` es la cita de PT-5. PT-5 debe funcionar con cualquier cita de hoy, no solo con `apt-2` hardcodeado.
- `apt-3` es la pre-reserva con TTL de 10 minutos. Si expira sin pago, el slot se libera. Hoy nadie libera el slot. Eso es un bug y requiere worker o job en backend con Redis.
- `apt-4` tiene motivo de cancelacion y retencion aplicada. Nunca dejar `motivo_cancelacion` con texto basura como `fgsdg`.
- Nunca crear citas con `email` vacio ni `nombre` vacio. El frontend actual lo permite, es un bug de validacion.
- Los IDs de citas son TEXT con formato `apt-`. Nunca usar IDs numericos autoincrementales como `1` o `2` para pagos, ni IDs aleatorios como `Xy42KRQ` para citas.

### 10.7 Pagos canonicos

| ID | Cita | Monto | Estado | Metodo | Comprobante |
| --- | --- | --- | --- | --- | --- |
| pay-1 | apt-1 | 36.00 | APROBADO | TARJETA_SANDBOX | COMP-8839-2026 |
| pay-2 | apt-2 | 35.00 | APROBADO | TARJETA_SANDBOX | COMP-8840-2026 |
| pay-3 | apt-3 | 27.00 | PENDIENTE | TARJETA_SANDBOX | null |

Reglas: el monto del pago debe ser igual a `monto_sena` de la cita. No se puede pagar una cita CANCELADA, ATENDIDA ni NO_SHOW. No se puede crear un segundo pago APROBADO para la misma cita. El cambio de PENDIENTE_PAGO a CONFIRMADA debe ocurrir en la misma transaccion que el pago, no en dos llamadas separadas.

### 10.8 Lista de espera canonica

| ID | Cliente | Servicio | Fecha deseada | Franja | Posicion | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| wtl-1 | usr-7 | srv-1 | 2026-11-16 | TARDE | 1 | OFERTADO |
| wtl-2 | usr-8 | srv-1 | 2026-11-17 | TARDE | 2 | EN_ESPERA |
| wtl-3 | usr-9 | srv-2 | 2026-11-18 | CUALQUIERA | 3 | EN_ESPERA |

Reglas: `franja_horaria` es obligatoria en Postgres. El frontend debe enviarla, hoy no la envia. `wtl-1` tiene ventana de 15 minutos. Si expira sin aceptar, pasa a EXPIRADO y se oferta al siguiente. Hoy el frontend solo inscribe, no oferta ni expira. Eso es un bug.

### 10.9 Auditoria

Solo existen `aud-1` CREAR_CITA sobre `apt-2` y `aud-2` MODIFICAR_HORARIO sobre `sch-1`.
Reglas: `audit_logs` es inmutable. Nunca se actualiza ni se elimina. Nunca guarda passwords, hashes, ni datos bancarios. Toda mutacion critica debe dejar un registro con `user_id`, `accion`, `tabla_afectada`, `registro_id`, `valores_anteriores`, `valores_nuevos`, `ip_address` y `fecha_evento`. Hoy solo hay 2 registros y las citas y pagos nuevos no dejan huella. Eso es un bug. Registrar en auditoria los inicios de sesion exitosos y fallidos.

## 11. Contrato API

### 11.1 Endpoints

| Formulario | Metodo y ruta backend real | Servicio frontend | Que hace |
| --- | --- | --- | --- |
| Salud | GET /api/health | Ninguno, verificacion | Estado del servidor y de la conexion a la BD |
| Login | POST /api/auth/login | auth.service.js | Verifica password con bcrypt y devuelve JWT. Reemplaza a GET /users. |
| Login | POST /api/auth/logout | auth.service.js | Invalida sesion en cliente. |
| PT-1 | GET /api/schedules | schedules.service.js | Lista jornadas |
| PT-1 | POST /api/schedules | schedules.service.js | Crea jornada. 422 si inicio mayor o igual que fin. 409 si choca. 403 si CLIENTE |
| PT-2 | GET /api/services | services.service.js | Lista servicios |
| PT-2 | POST /api/services | services.service.js | Crea servicio. 422 si sena fuera de 0 a 100, precio menor que 0, duracion menor o igual que 0 |
| PT-2 | PATCH /api/services/:id | services.service.js | Edita o desactiva. Nunca borra fisico |
| PT-3 | GET /api/services, GET /api/professionals, GET /api/schedules | appointments.service.js | Wizard, carga opciones reales |
| PT-3 | POST /api/appointments | appointments.service.js | Crea PENDIENTE_PAGO con TTL 10 min. 409 si choca. 422 si correo invalido. La ruta `/appointments/pre-reserve` es un alias del mock, no es el endpoint canonico. |
| PT-4 | GET /api/appointments/:id | payments.service.js | Muestra cita a pagar |
| PT-4 | POST /api/payments | payments.service.js | Pago mas transicion a CONFIRMADA en la misma transaccion |
| PT-5 | GET /api/appointments?fecha=hoy | appointments.service.js | Lista check-in de hoy |
| PT-5 | PATCH /api/appointments/:id | appointments.service.js | Check-in a ATENDIDA, No-Show a NO_SHOW. Una sola vez |
| PT-6 | GET /api/appointments | appointments.service.js | Llena select con citas de la API, nunca 3 fijas |
| PT-6 | PATCH /api/appointments/:id | appointments.service.js | Reprograma o cancela. 409 si nuevo horario ocupado. 422 si cancela sin motivo |
| PT-7 | GET /api/waitlist | waitlist.service.js | Lista cola |
| PT-7 | POST /api/waitlist | waitlist.service.js | Inscribe. 422 si correo invalido. Debe enviar `franja_horaria` |
| PT-7 | PATCH /api/waitlist/:id | waitlist.service.js | Ofertar o aceptar cupo, no crear |
| PT-8 | GET /api/policies | policies.service.js | Carga 24, 30, 100, 2 |
| PT-8 | PATCH /api/policies/:id | policies.service.js | 422 si umbral menor o igual que 0. 403 si CLIENTE |
| Dashboard | GET /api/appointments?fecha=hoy | appointments.service.js | Citas de hoy con fecha real, no fija |
| Auditoria | GET /api/audit-logs | Solo ADMIN, solo lectura | No hay pantalla en prototipo |

Base URL backend real: `http://localhost:3000`, con prefijo `/api` en rutas, por ejemplo `POST /api/appointments`. El mock usa rutas sin prefijo por compatibilidad con `json-server`, pero el backend real usa `/api`.

## 12. Reglas de negocio. Invariantes

Estas reglas no se negocian en codigo sin actualizar este archivo. Corresponden a RF-01 a RF-19.

- RF-01 Horarios: `hora_inicio` menor que `hora_fin`. `dia_semana` 1 a 7. Domingo es 7.
- RF-02 Traslape de jornadas: una jornada no puede traslaparse con otra jornada del mismo profesional en el mismo dia.
- RF-03 Bloqueos: `es_bloqueo = true` con `fecha_bloqueo` bloquea el dia completo para ese profesional.
- RF-04 y RF-05 Servicios: `precio` mayor o igual que 0. `duracion_min` mayor que 0. `porcentaje_sena` entre 0 y 100. Nombre obligatorio. Nunca borrado fisico, solo `activo = false`.
- RF-06 y RF-07 Agendamiento: una cita ocupa el intervalo `[hora_inicio, hora_fin)`. Dos citas del mismo profesional en la misma fecha no pueden traslaparse si estan en PENDIENTE_PAGO o CONFIRMADA. Al crear, estado inicial es PENDIENTE_PAGO con `expiracion_pre_reserva = ahora + 10 minutos`. Si no se paga en 10 minutos, el slot se libera.
- RF-08 Pre-reserva: el slot queda bloqueado 10 minutos. Si expira, se libera y se oferta a lista de espera si hay cola.
- RF-09 y RF-10 Pagos: el monto debe ser igual a `monto_sena`. Un solo pago APROBADO por cita. Al aprobar, la cita pasa a CONFIRMADA en la misma transaccion. Nunca se confia en que el frontend mande `estado: APROBADO`.
- RF-11 Confirmacion: al confirmar, se genera comprobante y se registra en auditoria. Sin comprobante no hay confirmacion.
- RF-12 y RF-13 Check-in: ATENDIDA y NO_SHOW son terminales. Una cita ya marcada no se puede volver a marcar. Al marcar NO_SHOW, incrementar `no_show_count` del cliente en la misma transaccion y dejar registro de auditoria.
- RF-14 y RF-15 Reprogramar y cancelar: reprogramar cambia fecha y hora y recalcula `hora_fin` con la duracion real del servicio, nunca con 60 minutos fijos. Cancelar exige `motivo_cancelacion`. Cancelar con menos de `anticipacion_horas` retiene la sena segun la politica. Cancelar libera el horario.
- RF-16 y RF-17 Lista de espera: no duplicados por cliente mas servicio mas fecha deseada. La posicion es FIFO. Al liberarse un cupo, se oferta al primero y se abre ventana de 15 minutos. Si expira, se oferta al siguiente.
- RF-18 y RF-19 Politicas: `umbral_no_shows` mayor que 0. `anticipacion_horas` mayor o igual que 0. Senas entre 0 y 100. `porcentaje_sena_alto_riesgo` mayor o igual que `porcentaje_sena_default`. Si el cliente supera el umbral, aplica sena de alto riesgo.
- RNF-01 Rendimiento: indices en `appointments(professional_id, fecha)`, `payments(appointment_id)`, `waitlist(professional_id, fecha_deseada)`, `services(professional_id)`, `schedules(professional_id)`, `audit_logs(user_id, fecha_evento)`.
- RNF-02 Errores: formato unico de error, mensajes unicos de la seccion 6.
- RNF-03 Concurrencia: la regla anti double-booking se cumple en base de datos y en transaccion, no en frontend.
- RNF-06 Integridad: email unico, telefono con formato, password con hash bcrypt, nunca texto plano.
- RNF-07 RBAC: ver matriz en seccion 7.1.
- RNF-08 Auditoria: bitacora inmutable, sin datos sensibles.

## 13. Base de datos. Estado y correcciones obligatorias

### 13.1 Lo que ya esta bien en `schema.sql`

9 tablas, 3FN, CHECKs de formato y rango, FKs, indices, `TIMESTAMPTZ`, campos de auditoria universales `created_by`, `updated_by`, `created_at`, `updated_at` en todas las tablas.

### 13.2 Correcciones obligatorias antes de presentar TS14 Actividad 2

1. Anti double-booking por traslape, no solo por hora de inicio. El `UNIQUE (professional_id, fecha, hora_inicio)` actual NO impide que 09:00 a 10:00 y 09:30 a 10:30 coexistan. Es insuficiente. Regla canonica: usar `EXCLUDE USING gist` con rango de tiempo para citas en estados PENDIENTE_PAGO y CONFIRMADA, mas transaccion en backend con `SELECT FOR UPDATE` y verificacion de traslape. El chequeo de frontend es solo UX, nunca es garantia. Formula de traslape que debe usar el backend: `a_inicio < b_fin Y b_inicio < a_fin`, con horas normalizadas a HH:MM. En codigo backend, patron obligatorio: abrir transaccion, bloquear filas del profesional y fecha con `SELECT FOR UPDATE`, verificar traslape, insertar, hacer commit. Sin transaccion, dos clics simultaneos pueden pasar el chequeo y crear doble reserva.
2. Agregar `franja_horaria` al payload de lista de espera en frontend, o hacerla nullable con default en schema. No se puede dejar `NOT NULL` en schema y no enviarla en frontend.
3. Eliminar campos `email` y `nombre` del payload de citas, o agregarlos como columnas en `appointments`. Hoy el frontend los manda y el schema no los tiene.
4. Agregar CHECK: si `estado = CANCELADA`, `motivo_cancelacion` es obligatorio y no vacio.
5. Agregar CHECK: `porcentaje_sena_alto_riesgo >= porcentaje_sena_default`.
6. Agregar CHECK en `schedules`: debe tener `dia_semana` o `fecha_bloqueo`, no ambos ni ninguno.
7. Agregar triggers o logica en backend para: actualizar `updated_at`, escribir en `audit_logs`, incrementar `no_show_count` al marcar NO_SHOW, liberar pre-reservas expiradas.
8. Normalizar IDs: todos TEXT con formato prefijado. Prohibido IDs numericos en `payments` y prohibido IDs aleatorios en `appointments`.
9. Corregir `policies.umbral_no_shows`: CHECK en schema es mayor o igual que 0, validacion en `policies.service.js` es mayor que 0. La regla canonica es mayor que 0. Unificar.
10. No usar `DROP TABLE CASCADE` en produccion. Solo se permite en entorno de laboratorio con reseteo explicito.

### 13.3 Estados validos

- Citas: PENDIENTE_PAGO, CONFIRMADA, ATENDIDA, NO_SHOW, CANCELADA, REPROGRAMADA, EN_PROCESO.
- Pagos: PENDIENTE, APROBADO, FALLIDO, REEMBOLSADO, RETENIDO.
- Lista de espera: EN_ESPERA, OFERTADO, ACEPTADO, EXPIRADO, CANCELADO.
- Roles: ADMIN, PROFESIONAL, CLIENTE.

Nota: hoy el frontend nunca usa REPROGRAMADA ni EN_PROCESO. Si MAPA_NAVEGACION.md dice que reprogramar deja REPROGRAMADA, el codigo debe implementarlo o el mapa debe corregirse. No se puede dejar la contradiccion.

## 14. Frontend. Reglas

- `main.js` es orquestador, no es lugar de reglas de negocio. Las reglas viven en `backend/src/services/` y, en transicion, en `frontend/js/services/`.
- Prohibido hardcodear: `apt-2`, `prof-1`, `2026-11-16`, `srv-1`, `120`, `36`, `60` minutos fijos, `Carlos Pena`, `data-estado = 2`, `Manicure` a `srv-4`.
- PT-5 debe funcionar con cualquier cita de hoy. Prohibido forzar `fetch /appointments/apt-2` como fallback. Prohibido sobreescribir `window.marcarCheckin` y `window.abrirModal` y clonar botones del modal como mecanismo permanente. Esa fue una correccion de emergencia para el prototipo, no es arquitectura.
- PT-3 debe pintar slots con traslape real usando la duracion real del servicio. Prohibido slots hardcodeados a mano en `AgendaPro-Prototipo-Frontend.html`.
- PT-3 debe calcular `hora_fin = hora_inicio + duracion_min` del servicio elegido.
- PT-6 debe recalcular `hora_fin` con la duracion real del servicio, no con 60 minutos fijos.
- PT-7 debe enviar `franja_horaria` y usar IDs de servicios desde la API, no mapas manuales de nombres.
- PT-8 debe cargar la politica real y mostrar 24, 30, 100, 2. Prohibido mostrar valores de `db.json` con drift.
- Todos los `fetch` usan `cache: no-store`. Todos los formularios usan captura para ganarle al prototipo, hasta que el prototipo se elimine.
- Todos los errores muestran el mensaje real. Prohibido convertir todo error en `No se pudo conectar`. Solo es error de conexion si es `fetch` o `NetworkError`.
- Un solo `API_BASE_URL` en `config.js`. Prohibido duplicar la URL en `main.js`. En backend real, `config.js` tiene dos constantes: `API_BASE_URL` real con `/api` y `MOCK_API_URL` para procesos aun no implementados, segun TS14 Actividad 3.
- Al integrar, agregar token en todas las peticiones al backend desde la capa de servicios. Conservar identidad visual.
- No modificar pantallas de otros procesos al integrar el proceso principal.

## 15. Pruebas. Lo que debe pasar para TS14 Actividad 4

### 15.1 Pruebas negativas de integridad, `test_negative.sql`

Deben fallar con error de base de datos, y deben correr en transaccion con `ROLLBACK` para no dejar basura:
1. Servicio con `porcentaje_sena = 120`, debe fallar CHECK.
2. Usuario con email duplicado `daniel@agendapro.demo`, debe fallar UNIQUE.
3. Cita con `professional_id = prof-999-fantasma`, debe fallar FK.
4. Horario con `hora_inicio` mayor que `hora_fin`, debe fallar CHECK.
5. Servicio con `precio = -50`, debe fallar CHECK.
6. Nueva prueba obligatoria: cita 09:00 a 10:00 y cita 09:30 a 10:30 mismo profesional y misma fecha, segunda debe fallar 409 por traslape, aunque `hora_inicio` sea distinto. Esta prueba evidencia el hueco del UNIQUE actual.

### 15.2 Pruebas funcionales del proceso principal, tabla CP segun TS14

Cada criterio de verificacion de REQUISITOS_FUNCIONALES.md se convierte en al menos un caso. Formato TS14: ID, RF, Caso, Datos, Resultado esperado, Obtenido, Estado. No se acepta `funciona` sin evidencia.

| ID | RF | Caso | Datos | Resultado esperado |
| --- | --- | --- | --- | --- |
| CP-01 | RF-06, RF-07 | Registrar una reserva valida | Cliente Maria Torres, Corte + Color, 2026-11-16, 10:00 | Reserva creada 201, PENDIENTE_PAGO con TTL 10 min |
| CP-02 | RF-07 | Reservar un horario ocupado | Mismo horario de CP-01, mismo profesional | Rechazo 409 con mensaje unico |
| CP-03 | RF-06 | Registrar con datos incompletos | Sin fecha | Mensaje de validacion 400 |
| CP-04 | RF-09 | Pagar sena valida | Cita de CP-01, monto igual a monto_sena | Pago APROBADO, cita CONFIRMADA en la misma transaccion |
| CP-05 | RF-09 | Pagar con monto incorrecto | Monto distinto a monto_sena | Rechazo 422 |
| CP-06 | RF-12 | Check-in valido | Cita CONFIRMADA de hoy | ATENDIDA, una sola vez |
| CP-07 | RF-13 | Marcar No-Show | Cita CONFIRMADA de hoy | NO_SHOW, no_show_count incrementado |

Prueba 1, cliente nuevo todo feliz: Login como `usr-1` ADMIN, ir a `#/pt3-agendamiento`, crear cita 2026-11-16 10:00, Corte + Color, PENDIENTE_PAGO, ir a `#/pt4-pago`, pagar sena, CONFIRMADA, ir a `#/pt5-checkin`, marcar Atendida, ATENDIDA una sola vez.
Prueba 2, duplicado y No-Show: Login, ir a `#/pt3-agendamiento`, crear cita 2026-11-16 11:00, Consulta, CONFIRMADA, intentar otra vez mismo horario, debe dar 409 con mensaje unico, ir a `#/pt5-checkin`, marcar No-Show en la cita correspondiente, modal, Confirmar, NO_SHOW, intentar otra vez, debe dar `Esta cita ya fue registrada` y botones deshabilitados.
Regla: Prueba 1 y Prueba 2 son excluyentes sin reseteo. Resetear con `python clear_db.py` entre pruebas.

### 15.3 Pruebas automatizadas, Jest mas Supertest

Ubicacion: `backend/tests/`.
Archivos minimos:
- `appointments.test.js`: crear cita, duplicado por traslape, expiracion de pre-reserva, pago con monto incorrecto, segundo pago APROBADO.
- `security.test.js`: los 7 casos de la seccion 15.4.
- `api.http`: mismas pruebas en formato REST Client para demostracion manual, con variables de `{{baseUrl}}` y `{{token}}`.
Comando: `npm test`. Ejemplo TS14 adaptado a AgendaPro y a ESModules con `import`, no `require`:
```js
test('RF-07: rechaza una reserva en un horario ocupado', async () => {
  const res = await request(app).post('/api/appointments').set('Authorization', `Bearer ${tokenAdmin}`).send({ cliente_id: 'usr-4', professional_id: 'prof-1', servicio_id: 'srv-1', fecha: '2026-11-16', hora_inicio: '09:00', hora_fin: '10:00' });
  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe('SLOT_CONFLICT');
});
```
Nota: usar `error.code`, no `error.codigo`. El ejemplo de TS14 con `codigo` y `RESERVA_CONFLICTO` es generico.

### 15.4 Pruebas de seguridad, 7 casos exactos de TS14

En backend real deben cumplirse los 7, con resultado registrado en tabla con columnas N, Prueba, Como se realiza, Resultado esperado, Obtenido:

1. Acceso sin token: peticion a endpoint protegido sin `Authorization`. Esperado 401.
2. Rol no autorizado: con token de rol sin permiso, consultar endpoint de otro rol. Esperado 403.
3. Token alterado: modificar un caracter del token y repetir peticion. Esperado 401.
4. Inyeccion SQL: ingresar `' OR '1'='1` en el correo del inicio de sesion. Esperado acceso rechazado, sin errores de SQL en la respuesta.
5. XSS: registrar `<script>alert(1)</script>` en un campo de texto del proceso principal. Esperado se muestra como texto, no se ejecuta.
6. Contrasenas: consultar `password_hash` en DBeaver. Esperado solo hashes, ningun texto plano.
7. Auditoria: revisar tabla de auditoria despues de las pruebas. Esperado operaciones e intentos fallidos registrados.

Hoy los 7 fallan con el mock, porque no hay JWT y el RBAC es por header falsificable. La v1.2 usaba 7 casos adaptados que omitian inyeccion SQL y verificacion de hashes. Esos 2 quedan restituidos en esta v1.3.

### 15.5 Registro y depuracion de defectos, tabla DEF segun TS14

Cada falla se registra antes de corregirla, con formato: Lee AGENTS.md. El caso [ID] falla. Resultado esperado, resultado obtenido, pasos para reproducirlo. Identifica causa, explica y propone correccion minima. No modifiques otras funcionalidades. Despues de corregir, ejecuta todas las pruebas.
Tabla DEF con columnas: ID, Caso, Descripcion del defecto, Severidad, Causa, Correccion, Corregido.
Los PNGs de evidencia mencionados en MODELO_DATOS.md deben estar en el repo o eliminarse de la lista. Cada caso CP debe tener evidencia: entrada, resultado esperado, resultado real, captura o log.

## 16. Decisiones cerradas. No reabrir sin actualizar este archivo

- Semilla canonica es `seed.sql`, no `db.json`.
- Emails canonicos: `@gmail.com` para clientes, `@agendapro.demo` para admin y profesionales.
- Password demo: `secret`.
- Alto riesgo: Jose Lopez `usr-8`.
- Politica: 24, 30, 100, 2.
- `sch-1` es solo Lunes. Lunes a Viernes son 5 filas.
- Version `json-server`: `0.17.4` con `--routes`. No se afirma v1 hasta actualizar `package.json`.
- Endpoint canonico de creacion de cita: `POST /api/appointments` en backend real, `POST /appointments` en mock. `/appointments/pre-reserve` es alias del mock.
- Anti double-booking: `UNIQUE` de `hora_inicio` no es suficiente. Regla es traslape con `EXCLUDE` mas transaccion con `SELECT FOR UPDATE`.
- RBAC: se cumple en backend con JWT, no con header falsificable.
- Fecha demo: 2026-11-16 para datos semilla, fecha real del sistema para dashboard y pantallas de hoy.
- Stack: Node.js LTS v20 mas Express, `pg` sin ORM, `bcryptjs`, `jsonwebtoken`, `cors`, `dotenv`, Jest mas Supertest mas `api.http`. Se descartan FastAPI y NestJS.
- Carpeta SQL: `database/`, no `db/`. Decision de esta v1.3 por TS14. Migracion desde `db/` a `database/`.
- Frontend URL: `http://localhost:5500`, no `127.0.0.1:5500`. `CORS_ORIGIN` exactamente igual.
- Recepcion: alias de ADMIN, no cuarto rol.
- Estructura backend: `backend/src/config`, `middlewares`, `routes`, `controllers`, `services`, `app.js`, mas `backend/tests/`.
- Puerto backend: 3000 para AgendaPro. El 4000 de TS14 es ejemplo generico, no canonico de AgendaPro.
- Base de datos: `agendapro`. El `proyecto_db` de TS14 es ejemplo generico.
- JWT: `JWT_EXPIRES_IN=2h` segun TS14, no 8h de la v1.2.
- Error: `error.code`, no `error.codigo`.
- Proceso principal: PT-3 mas PT-4.
- Mock oficial: `node server.js` con RBAC para auditoria. Alternativa `npx json-server` solo si `server.js` no esta disponible.
- Pruebas HTTP: canonico `backend/tests/api.http`. `pruebas.http` en raiz es legado y debe moverse.
- Pruebas de seguridad: las 7 exactas de TS14, ver seccion 15.4.
- Entrada frontend: `frontend/AgendaPro-Prototipo-Frontend.html`, no `frontend/index.html`.

## 17. Deuda conocida que queda pendiente

1. Mover validacion, RBAC y transiciones de estado del frontend al backend.
2. Implementar worker con Redis y BullMQ que libere pre-reservas expiradas y ofertas de espera expiradas.
3. Implementar incremento de `no_show_count` y auditoria automatica.
4. Implementar calculo de sena con politica mas historial, retencion por cancelacion tardia, y oferta de lista de espera.
5. Corregir PT-5 para que sea generico, sin `apt-2` hardcodeado.
6. Unificar `API_BASE_URL` y eliminar constante duplicada en `main.js`. Conservar `MOCK_API_URL` para procesos aun no implementados.
7. Corregir `API_CONTRATO.md` seccion 4, que lista citas que no existen en el seed, y corregir `MODELO_DATOS.md` que dice que `schema.sql` incluye `CREATE DATABASE` y que `sch-1` es Lunes a Viernes.
8. Recuperar o eliminar los PNGs de evidencia mencionados en MODELO_DATOS.md.
9. Crear `backend/.env.example` real, `docs/USUARIOS_PRUEBA.md` y `backend/tests/api.http` con las pruebas manuales.
10. Migrar referencias de `db/` a `database/` y de `frontend/index.html` a `frontend/AgendaPro-Prototipo-Frontend.html` en todos los documentos.
11. Verificar si `server.js` existe y es el mock oficial. Si no existe, crearlo o dejar `npx json-server` como unico mock y actualizar esta seccion.
