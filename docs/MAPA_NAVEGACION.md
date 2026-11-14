MAPA_NAVEGACION.md — AgendaPro SaaS
Proyecto: AgendaPro — Sistema de Gestión de Agendas, Citas y Pagos
Fecha demo congelada: 2026-11-16
Frontend: http://localhost:54432 (npx serve) o http://localhost:5500
Backend: http://localhost:3000 (json-server)
Autor: Deyvis Daniel Huayna Cjuro — Integrante 3

Corrección Paso 5: Rutas en formato hash #/… tal como usa index.html (routeFromHash()). Sin rutas absolutas file:///.

1. Mapa de pantallas
Hash	Pantalla	PT	Rol que puede entrar	Qué hace
#/login	Login	—	Todos	Elige usuario de prueba, guarda currentUser en localStorage
#/dashboard	Dashboard	—	ADMIN, PROFESIONAL, CLIENTE	6 citas de hoy, KPIs, accesos a PT-3, PT-4, PT-5
#/pt1-horarios	Horarios	PT-1 RF-01	ADMIN, PROFESIONAL	Crea jornada / bloqueo. 409 si choca con CONFIRMADA. 403 si CLIENTE
#/pt2-servicios	Servicios	PT-2 RF-04, RF-05	ADMIN, PROFESIONAL	Crea / edita servicio. 422 si seña fuera 0-100, precio < 0, duración <= 0. No borra físico, desactiva
#/pt3-agendamiento	Agendar cita	PT-3 RF-06, RF-07	ADMIN, PROFESIONAL, CLIENTE	Wizard: elige servicio, profesional, fecha, hora. Crea PENDIENTE_PAGO + TTL 10 min. 409 si choca. Navega a #/pt4-pago
#/pt4-pago	Pago	PT-4 RF-08, RF-09	ADMIN, PROFESIONAL, CLIENTE	Muestra cita a pagar, crea POST /payments. Si APROBADO, cita pasa a CONFIRMADA. Botón se resetea para nueva cita
#/pt5-checkin	Check-in / No-Show	PT-5 RF-12, RF-13	ADMIN, PROFESIONAL	Lista citas de hoy 2026-11-16. Marcar Atendida → ATENDIDA. Marcar No-Show → modal → Confirmar → NO_SHOW. Se registra una sola vez, botones se deshabilitan. 2º clic = Esta cita ya fue registrada.
#/pt6-reprogramar	Reprogramar / Cancelar	PT-6 RF-14, RF-15	ADMIN, PROFESIONAL	Select con citas de la API, no 3 fijas. Reprogramar cambia fecha/hora. Cancelar exige motivo. 409 si nuevo horario ocupado. 422 si cancela sin motivo
#/pt7-lista-espera	Lista de espera	PT-7 RF-16, RF-17	ADMIN, PROFESIONAL, CLIENTE	POST /waitlist crea EN_ESPERA. Ofertar / Aceptar cupo con PATCH /waitlist/:id
#/pt8-politicas	Políticas	PT-8 RF-18, RF-19	ADMIN, PROFESIONAL	Muestra 24h, 30%, 100%, umbral 2. PATCH /policies/:id. 422 si umbral <= 0. 403 si CLIENTE
2. Flujo Prueba 1 — Cliente nuevo, todo feliz
Login (usr-1 ADMIN) → #/dashboard
  → #/pt3-agendamiento → 2026-11-16 10:00, Corte + Color, Carlos Peña
  → Crea PENDIENTE_PAGO → #/pt4-pago → Pagar seña → CONFIRMADA
  → #/pt5-checkin → Marcar Atendida → ATENDIDA (una sola vez)
3. Flujo Prueba 2 — Duplicado y No-Show
Login → #/pt3-agendamiento → 2026-11-16 11:00, Consulta, Lucía Ramos → CONFIRMADA
  → Intentar otra vez 2026-11-16 11:00 mismo profesional → 409 "Ese horario se cruza con una cita confirmada."
  → #/pt5-checkin → Carlos Peña 10:30 → Marcar No-Show → modal → Confirmar → NO_SHOW
  → Intentar otra vez → Botones deshabilitados / "Esta cita ya fue registrada."
4. Flujo PT-6 + PT-7 + PT-8
#/pt6-reprogramar → Elige apt-2 → Reprogramar a 2026-11-17 10:00 → REPROGRAMADA
#/pt6-reprogramar → Elige apt-3 → Cancelar con motivo "Cliente no puede" → CANCELADA
#/pt7-lista-espera → Anotar Ana Díaz 2026-11-16 Consulta → EN_ESPERA
#/pt8-politicas → Cambiar umbral a 2, seña 30% → Guardar → 200
5. Permisos RBAC
Acción	ADMIN	PROFESIONAL	CLIENTE
Ver Dashboard / PT-3 / PT-4 / PT-7	✅	✅	✅
Crear horario PT-1	✅	✅	❌ 403
Crear servicio PT-2	✅	✅	❌ 403
Crear cita PT-3	✅	✅	✅
Pagar PT-4	✅	✅	✅
Check-in / No-Show PT-5	✅	✅	❌ 403
Reprogramar / Cancelar PT-6	✅	✅	❌ 403
Crear espera PT-7	✅	✅	✅
Editar política PT-8	✅	✅	❌ 403
6. Conexión y reintento
Si localhost:3000 está caído, todos los formularios muestran: No se pudo conectar con el servidor. Inténtalo de nuevo. + botón Reintentar.
No usar 127.0.0.1, usar localhost para evitar ERR_NETWORK_ACCESS_DENIED.
Ambos servidores deben estar abiertos: json-server puerto 3000 y npx serve puerto 54432 / 5500.
