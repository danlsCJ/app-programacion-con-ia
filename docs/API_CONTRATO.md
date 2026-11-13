# API_CONTRATO.md - AgendaPro - Parche
Proyecto: AgendaPro SaaS - Gestion de Agendas, Citas y Pagos
Version: 1.1 - Parche (sincronizada con MODELO_DATOS.md v1.0)
Autor parche: Deyvis Daniel Huayna Cjuro - Integrante 3, sobre entrega de Leonardo (Integrante 2)
Fecha: Noviembre 2026 - Fecha demo: 2026-11-16

1. Convenciones
Base URL: http://localhost:3000
Levantar API: npx json-server mock-api/db.json --routes mock-api/routes.json --port 3000
Auth simulada: Cabeceras X-User-Id y X-User-Role. Roles: ADMIN, PROFESIONAL, CLIENTE.
Formato error (RNF-02): { "error": { "code": "SLOT_CONFLICT", "message": "Ese horario se cruza con una cita confirmada. Elige otro bloque." } }
Codigos: POST 201, GET/PUT/PATCH 200, 400, 401, 403, 404, 409, 422, 500.
Mensajes unicos:
409: Ese horario se cruza con una cita confirmada. Elige otro bloque.
403: No tienes permiso para hacer esta acción.
Conexion: No se pudo conectar con el servidor. Inténtalo de nuevo. + boton Reintentar en todos los bloques.
Simulacion: json-server no valida. Toda validacion 409/422 va en servicios antes del fetch. Ver Paso 2 v1.1.
2. Routes - routes.json
json-server no tiene /appointments/pre-reserve ni /appointments/today nativos.
mock-api/routes.json los mapea a /appointments:

{
  "/appointments/pre-reserve": "/appointments",
  "/appointments/today": "/appointments",
  "/api/*": "/$1"
}
3. Endpoints por formulario
Formulario	Metodo y ruta	Servicio	Que hace
Login	GET /users	auth.service.js getTestUsers()	Lista usuarios de prueba
Login	GET /users/:id	auth.service.js loginAs()	Guarda currentUser en localStorage
PT-1	GET /schedules	schedules.service.js getSchedules()	Lista jornadas
PT-1	POST /schedules	schedules.service.js createSchedule()	Crea jornada. 422 si inicio >= fin. 409 si choca con CONFIRMADA. 403 si CLIENTE
PT-2	GET /services	services.service.js getServices()	Lista servicios
PT-2	POST /services	services.service.js createService()	422 si sena fuera de 0-100, precio <0, duracion <=0
PT-2	PATCH /services/:id	services.service.js updateService()	Edita o desactiva
PT-3	GET /services, GET /professionals, GET /schedules	appointments.service.js	Wizard: carga opciones
PT-3	POST /appointments/pre-reserve	appointments.service.js createAppointment()	Crea PENDIENTE_PAGO + TTL 10 min. 409 si choca. 422 si correo invalido
PT-4	GET /appointments/:id	payments.service.js	Muestra cita a pagar
PT-4	POST /payments	payments.service.js createPayment()	Pago + webhook: si APROBADO, cita a CONFIRMADA
PT-5	GET /appointments?fecha=2026-11-16	appointments.service.js getAppointmentsToday()	Lista check-in de hoy
PT-5	PATCH /appointments/:id	appointments.service.js updateAppointment()	Check-in a ATENDIDA, No-Show a NO_SHOW
PT-6	GET /appointments	appointments.service.js getAppointments()	Llena select, ya no 3 fijas
PT-6	PATCH /appointments/:id	appointments.service.js updateAppointment()	Reprograma o cancela. 409 si nuevo horario ocupado. 422 si cancela sin motivo
PT-7	GET /waitlist	waitlist.service.js getWaitlist()	Lista cola
PT-7	POST /waitlist	waitlist.service.js createWaitlistEntry()	Inscribe. 422 si correo invalido
PT-7	PATCH /waitlist/:id	waitlist.service.js updateWaitlistEntry()	Solo para ofertar / aceptar cupo, no para crear
PT-8	GET /policies	policies.service.js getPolicies()	Carga 24, 30, 100, 2
PT-8	PATCH /policies/:id	policies.service.js updatePolicy()	422 si umbral <=0. 403 si CLIENTE
Dashboard	GET /appointments?fecha=2026-11-16	appointments.service.js getAppointmentsToday()	6 citas de hoy, no fijas
Auditoria (futuro)	GET /audit_logs	Solo ADMIN, solo lectura	No hay pantalla en prototipo
4. db.json - Fecha demo
Fecha demo congelada: 2026-11-16.

Prueba 1 usa 2026-11-16 10:00 (libre)
Prueba 2 usa 2026-11-16 11:00 (libre, luego duplicado para 409)
Citas seed en 2026-11-16: 09:00 ATENDIDA, 14:00 CONFIRMADA, 15:00 PENDIENTE_PAGO, 12:00 CANCELADA, 16:00 CONFIRMADA, 17:00 NO_SHOW
Resetear db.json entre pruebas para que Prueba 2 no falle por Prueba 1.
