AgendaPro SaaS — Sistema de Gestión de Agendas, Citas y Pagos
Proyecto Integrador — Laboratorio TS15
Versión: v1.0
Stack: Node.js (ESModules) + Express.js + PostgreSQL + JavaScript Vanilla

1. Descripción del Problema y Solución
Problemática
Los profesionales independientes y centros con múltiples especialistas enfrentan pérdidas económicas y desorden operativo debido a reservas manuales sin control de traslapes (double-booking), inasistencias de última hora (No-Show) sin penalización y falta de trazabilidad sobre quién modifica horarios o estados de citas.

Solución y Procesos Implementados
AgendaPro SaaS centraliza la reserva en línea y el cobro preventivo de señas mediante una arquitectura cliente-servidor segura:

Autenticación y Control de Acceso (RBAC + JWT): Inicio de sesión real con validación Bcrypt, tokens JWT con expiración de 2 horas y autorización por roles (ADMIN, PROFESIONAL, CLIENTE) verificada en el servidor (POST /api/auth/login).
Agendamiento de Citas (PT-3): Creación y consulta de reservas (GET /api/appointments, POST /api/appointments, PATCH /api/appointments/:id) con bloqueo temporal de pre-reserva de 10 minutos (PENDIENTE_PAGO) y validación transaccional anti-traslape (409 Conflict).
Procesamiento de Pagos y Señas (PT-4): Registro de pago de seña (POST /api/payments) que valida el monto exigido y actualiza la cita a CONFIRMADA dentro de la misma transacción ACID.
Check-in (PT-5): Marcado de citas como ATENDIDA o NO_SHOW desde PATCH /api/appointments/:id, con rechazo de doble check-in (422) y bloqueo RBAC para CLIENTE (403).
Horarios (PT-1) y Lista de Espera (PT-7): Servicios corregidos en TS15. PT-1 permite crear jornadas y bloqueos con validación 422 si hora_inicio >= hora_fin y conflicto 409. PT-7 permite inscribirse en cola, rechazo de duplicado 422 y oferta de cupo solo por rol autorizado.
Auditoría Inmutable (RNF-08): Registro automático en audit_logs de inicios de sesión (exitosos y fallidos) y operaciones críticas del sistema sin almacenar contraseñas ni tokens.
Interfaz Web Responsiva: Prototipo frontend conectado al backend real mediante Authorization: Bearer <token>, conservando el respaldo simulado (mock-api) solo para módulos complementarios. Los procesos transaccionales PT-3 y PT-4 no usan simulación.
Ver estado real por proceso en la sección 13. Pendientes. Lo que está como pendiente en la tabla de defectos no se presenta como implementado.

2. Tecnologías y Requisitos Previos
Node.js: v20 LTS o superior
PostgreSQL: v14 o superior
Git: v2.40 o superior
Editor recomendado: Visual Studio Code con las extensiones Live Server y REST Client
Opcional para despliegue: Máquina virtual AWS (Ubuntu) + pm2
3. Instalación y Ejecución Paso a Paso
3.1. Configuración de la Base de Datos (PostgreSQL)
Crear la base de datos agendapro en PostgreSQL:
psql -U postgres -c "CREATE DATABASE agendapro;"
Crear las tablas:
psql -U postgres -d agendapro -f database/schema.sql
Cargar los datos de prueba:
psql -U postgres -d agendapro -f database/seed.sql
Si vienes de una instalación anterior y quieres una prueba de humo desde cero, vuelve a crear la base con schema.sql y seed.sql antes de iniciar backend y frontend. Así detectas dependencias ocultas.

3.2. Variables de Entorno
Copia el archivo de ejemplo:
cp backend/.env.example backend/.env
Edita backend/.env con tus datos locales. Nunca subas este archivo a Git.
Variables que usa el proyecto:

Variable	Para qué sirve
DATABASE_URL	Conexión a PostgreSQL agendapro
JWT_SECRET	Firma de los tokens JWT
PORT	Puerto del backend, por defecto 3000
CORS_ORIGIN	Origen permitido del frontend, por ejemplo http://localhost:5500
El repositorio incluye .env.example solo como plantilla, sin valores reales.

3.3. Backend
cd backend
npm install
npm start
El backend queda en http://localhost:3000.

Verifica que esté vivo con:

curl http://localhost:3000/api/health
Debe responder status: OK y database: CONNECTED.

En AWS se levanta con:

pm2 start src/server.js --name backend
pm2 save
pm2 list
3.4. Frontend
cd frontend
# Opción 1 - con pm2, igual que en AWS:
pm2 serve . 5500 --name frontend

# Opción 2 - en local con Live Server en VS Code, puerto 5500
Abre en el navegador:
http://localhost:5500/AgendaPro-Prototipo-Frontend.html

En AWS:
http://52.22.73.154:5500/AgendaPro-Prototipo-Frontend.html

El frontend envía en cada petición al backend real:

Authorization: Bearer <token>
Si estás en la red de Tecsup y no carga, la red bloquea los puertos 3000 y 5500. Usa hotspot / datos del celular para la demo en AWS.

3.5. Pruebas
cd backend
npm test
Las pruebas verifican, entre otros casos:

Login correcto y login fallido
Creación de cita y anti-traslape 409
Pago de seña que pasa la cita a CONFIRMADA
Check-in exitoso 200, rechazo de doble check-in 422 y bloqueo RBAC 403
Horarios: creación 201, conflicto 409, validación 422
Lista de espera: GET 200, POST 201, duplicado 422, oferta de cupo y 403 si un CLIENTE intenta ofertar un registro ajeno
Seguridad: ningún endpoint devuelve password_hash ni datos internos
3.6. Verificación Rápida — Prueba de Humo
Recrea la BD con schema.sql y seed.sql.
Inicia backend y frontend con los comandos de AGENTS.md.
Inicia sesión con cada rol y ejecuta PT-3 + PT-4.
Revisa la consola del navegador y la del backend: no deben aparecer errores en el flujo principal.
4. Usuarios de Prueba por Rol
Por seguridad no se publican contraseñas reales en este README. Usa las credenciales de demostración entregadas en clase / del entorno de prueba.

Rol	Usuario	Uso en la demo
CLIENTE	maria.torres@gmail.com	Reserva srv-1 10:30, paga seña S/ 36.00
ADMINISTRADOR	daniel@agendapro.demo	Revisa reservas y auditoría
PROFESIONAL	prof-1	Consulta citas asignadas y lista de espera
Flujo de demo de la Actividad 4:
María reserva srv-1 10:30 S/ 120.00 → paga seña 30% S/ 36.00 → estado CONFIRMADA → intento de traslape responde 409 → acción sin permiso responde 403 → Daniel revisa auditoría.

5. Arquitectura y Estructura del Proyecto
AgendaPro/
├── backend/               Node.js + Express, ESModules
│   ├── src/
│   │   ├── app.js         Monta rutas y manejador 404
│   │   ├── server.js      Arranque en puerto 3000
│   │   ├── routes/        auth, appointments, payments, schedules, waitlist
│   │   └── services/      Lógica transaccional
│   └── package.json
├── frontend/              HTML, CSS, JS Vanilla
│   └── AgendaPro-Prototipo-Frontend.html
├── database/
│   ├── schema.sql
│   └── seed.sql
├── docs/
│   ├── AGENTS.md
│   ├── API_CONTRATO.md
│   ├── INFORME_VALIDACION.md
│   └── Documentos de etapas 1 a 5
├── mock-api/              Respaldo simulado solo para módulos complementarios
├── .gitignore
└── README.md
Flujo: Frontend (5500) → Backend Express (3000) → PostgreSQL (agendapro) + audit_logs.
El contrato de API está en docs/API_CONTRATO.md. Si un endpoint no está ahí, no se considera implementado.

6. Endpoints Principales
Método	Endpoint	Rol	Qué hace
POST	/api/auth/login	Todos	Login con Bcrypt, devuelve JWT 2h
GET	/api/appointments	Autenticado	Lista citas según rol
POST	/api/appointments	CLIENTE	Crea reserva, valida traslape 409
PATCH	/api/appointments/:id	ADMIN, PROFESIONAL	Check-in, cambio de estado, 422 si doble check-in
POST	/api/payments	CLIENTE	Registra seña, pasa a CONFIRMADA en la misma transacción
GET	/api/schedules	ADMIN, PROFESIONAL	Consulta horarios
POST	/api/schedules	ADMIN, PROFESIONAL	Crea jornada / bloqueo, 201, 409 o 422
GET	/api/waitlist	Autenticado	Consulta cola por profesional
POST	/api/waitlist	CLIENTE	Se anota en cola, 201, duplicado 422
PATCH	/api/waitlist/:id	ADMIN, PROFESIONAL	Oferta cupo
GET	/api/health	Público	OK + CONNECTED
Todos los endpoints transaccionales exigen Authorization: Bearer <token> y verifican rol en el servidor.

7. Reglas de Negocio y Estados de la Cita
Reglas validadas por el backend
Anti-traslape: no se puede crear una cita en un horario ya ocupado para el mismo profesional. Responde 409 Conflict.
Pre-reserva: al crear la cita queda en PENDIENTE_PAGO con bloqueo temporal de 10 minutos.
Seña: el pago debe ser el monto exigido. En la demo es 30% — S/ 36.00 de S/ 120.00. Solo cuando se valida, la cita pasa a CONFIRMADA en la misma transacción.
Check-in único: una cita no se puede marcar dos veces como atendida. El segundo intento responde 422.
RBAC: un CLIENTE no puede hacer acciones de ADMIN o PROFESIONAL, ni ofertar un registro de lista de espera ajeno. Responde 403.
Horarios: no se puede crear una jornada con hora_inicio >= hora_fin (422) ni duplicada (409).
Estados
PENDIENTE_PAGO → CONFIRMADA → ATENDIDA / NO_SHOW
CANCELADA — no se puede pagar una cita cancelada, responde 422.

8. Seguridad
Contraseñas con hash Bcrypt, nunca en texto plano.
JWT con expiración de 2 horas.
Autorización por rol en cada endpoint transaccional, no solo ocultando botones en el frontend.
Ninguna respuesta incluye password_hash ni datos internos del servidor.
Auditoría en audit_logs de logins exitosos y fallidos y de operaciones críticas.
.env y node_modules/ están en .gitignore y no se suben al repositorio.
No hay contraseñas, claves ni tokens escritos en el código.
9. Pruebas y Validación
Pruebas automatizadas con npm test en backend/.
Tablas de pruebas funcionales y de seguridad del laboratorio anterior, actualizadas.
Registro de defectos con severidad, corrección y estado.
Informe de validación en docs/INFORME_VALIDACION.md con tabla: requisito, implementado (sí / parcial / no), evidencia y observación, más porcentaje de requisitos cumplidos y acciones pendientes.
El equipo verificó personalmente al menos tres requisitos que el informe marca como implementados y corrigió el informe si encontró diferencias.

10. Uso de la IA en el Proyecto
¿En qué tareas la IA fue más útil y en cuáles cometió más errores?
Fue más útil generando el esqueleto de rutas, servicios y pruebas siguiendo AGENTS.md, y redactando la documentación a partir de documentos existentes. Cometió más errores al olvidar montar rutas en app.js, al dejar pantallas conectadas a simulación y al dar por implementado un requisito sin evidencia.

¿Qué documentos o reglas de AGENTS.md mejoraron más el código generado?
El contrato de API en docs/API_CONTRATO.md y la regla de no simular procesos transaccionales — todo debe pasar por el backend real. También la regla de registrar cada defecto antes de corregirlo y corregir primero por severidad.

¿Qué defecto importante detectó el equipo en el código generado por la IA?
PT-1 Horarios, PT-5 Check-in y PT-7 Lista de Espera daban 404 porque no existía el módulo de rutas o no estaba montado en app.js. El frontend pedía GET /api/waitlist o POST /api/waitlist y Express caía en el manejador 404. Se corrigió agregando el servicio transaccional, la ruta protegida con authenticateToken + authorizeRoles y montándola bajo /api.

¿Qué haría distinto en un próximo proyecto desarrollado con IA?
Verificar cada requisito contra docs/INFORME_VALIDACION.md con prueba en vivo antes de darlo por terminado, no aceptar código sin correr npm test y la prueba de humo desde cero, y pedir a la IA que marque como “sin evidencia” lo que no pueda comprobar, en vez de inventarlo.

11. Despliegue en AWS
Entrar a la máquina virtual de AWS (Ubuntu).
Actualizar el código:
git pull origin main
Instalar dependencias del backend si cambiaron:
cd backend && npm install
Levantar backend y frontend con pm2:
pm2 start src/server.js --name backend
pm2 serve ../frontend 5500 --name frontend
pm2 save
pm2 list
Verificar:
curl http://localhost:3000/api/health
Abrir http://52.22.73.154:5500/AgendaPro-Prototipo-Frontend.html y probar login con cada rol.
Para ahorrar crédito del laboratorio, al terminar detener la instancia y guardar el estado con pm2 save.

12. Versionamiento con Git
git config --global user.name "Nombre Apellido"     # solo la primera vez
git config --global user.email "correo@ejemplo.com"

git init
git add .
git status                  # verificar que .env NO aparezca
git commit -m "feat: versión final del proyecto integrador"
git tag v1.0
git log --oneline
Si después de este commit se corrige otro defecto, hacer un nuevo commit con mensaje descriptivo, por ejemplo fix: valida la fecha de la reserva, y otro para documentación:

git commit -am "docs: documentación final"
Opcional: crear repositorio privado en GitHub, compartirlo con el docente y subir con git branch -M main, git remote add origin <URL> y git push -u origin main --tags.

13. Estado Actual y Pendientes — TS15
Corregidos en TS15
ID	Defecto	Estado
DEF-1	PT-5 Check-in no permitía ATENDIDA / NO_SHOW	Corregido, verifica 200, 422 doble check-in y 403
DEF-2	PT-1 Horarios daba 404	Corregido, verifica 201, 409, 422 y 403
DEF-3	PT-7 Lista de Espera daba 404	Corregido, verifica 200, 201, 422 y 403
Pendientes documentados — no se presentan como implementados
ID	Defecto	Severidad
DEF-4	PT-2 Servicios: no carga lista dinámica desde PostgreSQL	Media
DEF-5	PT-8 Políticas: no se pueden leer ni configurar porcentajes de seña dinámica ni umbrales de no-show	Media
DEF-6	Carga inicial: la consola se inunda de excepciones antes de iniciar sesión	Media
Por eso en la demostración de la Actividad 4 no se muestran PT-1, PT-2 ni PT-6 Reprogramar como flujo principal. El flujo de demo es solo PT-3 + PT-4 + auditoría, que sí está verificado.

14. Documentación
AGENTS.md está actualizado con las reglas acordadas durante el desarrollo.
docs/ contiene los documentos de las etapas 1 a 5, incluido INFORME_VALIDACION.md.
docs/API_CONTRATO.md define los endpoints implementados.
Esta guía README.md permite a otra persona instalar y ejecutar la aplicación sin ayuda del equipo.
Entregables finales del Proyecto Integrador
Repositorio con backend, frontend, database, docs, AGENTS.md y README.md, etiqueta v1.0.
AGENTS.md y README.md.
Carpeta docs con documentos de etapas 1 a 5, incluido INFORME_VALIDACION.md.
Pruebas automatizadas, tablas de pruebas y registro de defectos.
Presentación con demostración en vivo de la aplicación.