-- ============================================================================
-- PROYECTO: AgendaPro SaaS - Sistema de Gestión de Agendas, Citas y Pagos
-- ARCHIVO: db/seed.sql - CORREGIDO Paso 2
-- DATOS SEMILLA (Coherentes con AgendaPro-Prototipo-Frontend.html y Dashboard)
-- FECHA DEMO CONGELADA: 2026-11-16
-- Cambios Paso 2:
-- - Citas alineadas a 2026-11-16 (5 citas) + 2026-11-17 (1 cita dia siguiente)
--   Antes estaban en 2026-11-08 / 2026-11-09 y no coincidian con API_CONTRATO.md
-- - Waitlist alineada a 2026-11-16 / 17 / 18
-- - Bloqueo feriado movido a 2026-11-20 (antes 2026-11-11, ya pasado para la demo)
-- - pol-1 queda en 24, 30, 100, 2 como dice API_CONTRATO.md
-- ============================================================================

-- 1. POBLADO DE TABLA: users (Sin contraseñas en texto plano, hash bcrypt de prueba)
INSERT INTO users (id, nombre, email, telefono, password_hash, rol, no_show_count, activo, created_by, updated_by) VALUES
('usr-1', 'Daniel Administrador', 'daniel@agendapro.demo', '+51958112233', '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'ADMIN', 0, TRUE, 'system', 'system'),
('usr-2', 'Dra. Ana Torres', 'ana.torres@agendapro.demo', '+51954332211', '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'PROFESIONAL', 0, TRUE, 'system', 'system'),
('usr-3', 'Dr. Luis Herrera', 'luis.herrera@agendapro.demo', '+51959887766', '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'PROFESIONAL', 0, TRUE, 'system', 'system'),
('usr-4', 'María Torres', 'maria.torres@gmail.com', '+51987654321', '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'CLIENTE', 0, TRUE, 'system', 'system'),
('usr-5', 'Carlos Peña', 'carlos.pena@gmail.com', '+51976543210', '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'CLIENTE', 1, TRUE, 'system', 'system'),
('usr-6', 'Lucía Ramos', 'lucia.ramos@gmail.com', '+51965432109', '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'CLIENTE', 0, TRUE, 'system', 'system'),
('usr-7', 'Ana Díaz', 'ana.diaz@gmail.com', '+51954321098', '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'CLIENTE', 0, TRUE, 'system', 'system'),
('usr-8', 'José López', 'jose.lopez@gmail.com', '+51943210987', '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'CLIENTE', 3, TRUE, 'system', 'system'),
('usr-9', 'Pedro Salas', 'pedro.salas@gmail.com', '+51932109876', '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'CLIENTE', 0, TRUE, 'system', 'system');

-- 2. POBLADO DE TABLA: professionals
INSERT INTO professionals (id, user_id, especialidad, sede, intervalo_default_min, activo, created_by, updated_by) VALUES
('prof-1', 'usr-2', 'Medicina General y Estética', 'Sede Central - Arequipa', 30, TRUE, 'usr-1', 'usr-1'),
('prof-2', 'usr-3', 'Dermatología Clínica', 'Sede Central - Arequipa', 30, TRUE, 'usr-1', 'usr-1');

-- 3. POBLADO DE TABLA: policies (RF-18, RF-19: Anticipación 24h, Seña 30%, Umbral 2 no-shows -> 100%)
INSERT INTO policies (id, professional_id, anticipacion_horas, porcentaje_sena_default, porcentaje_sena_alto_riesgo, umbral_no_shows, activo, created_by, updated_by) VALUES
('pol-1', 'prof-1', 24, 30, 100, 2, TRUE, 'usr-2', 'usr-2');

-- 4. POBLADO DE TABLA: services (PT-2: 4 servicios del catálogo del prototipo)
INSERT INTO services (id, professional_id, nombre, descripcion, duracion_min, precio, porcentaje_sena, activo, created_by, updated_by) VALUES
('srv-1', 'prof-1', 'Corte + Color', 'Corte, color y peinado. Incluye lavado y asesoría.', 60, 120.00, 30, TRUE, 'usr-2', 'usr-2'),
('srv-2', 'prof-1', 'Consulta', 'Evaluación inicial y plan de tratamiento.', 30, 70.00, 50, TRUE, 'usr-2', 'usr-2'),
('srv-3', 'prof-1', 'Limpieza facial', 'Limpieza profunda, exfoliación e hidratación.', 45, 90.00, 30, TRUE, 'usr-2', 'usr-2'),
('srv-4', 'prof-1', 'Masaje relajante', 'No visible para clientes hasta activarlo.', 60, 110.00, 30, FALSE, 'usr-2', 'usr-2');

-- 5. POBLADO DE TABLA: schedules (PT-1: Jornada semanal y bloqueo por feriado)
INSERT INTO schedules (id, professional_id, dia_semana, fecha_bloqueo, hora_inicio, hora_fin, es_bloqueo, motivo_bloqueo, activo, created_by, updated_by) VALUES
('sch-1', 'prof-1', 1, NULL, '09:00:00', '18:00:00', FALSE, NULL, TRUE, 'usr-2', 'usr-2'),
('sch-2', 'prof-1', 6, NULL, '09:00:00', '13:00:00', FALSE, NULL, TRUE, 'usr-2', 'usr-2'),
('sch-3', 'prof-1', NULL, '2026-11-20', '00:00:00', '23:59:59', TRUE, 'Bloqueo feriado', TRUE, 'usr-2', 'usr-2');

-- 6. POBLADO DE TABLA: appointments (6 citas - 5 en 2026-11-16 + 1 dia siguiente)
-- CORREGIDO: antes 2026-11-08 / 2026-11-09, ahora 2026-11-16 / 2026-11-17 para coincidir con demo y db.json
INSERT INTO appointments (id, client_id, professional_id, service_id, fecha, hora_inicio, hora_fin, estado, monto_total, monto_sena, expiracion_pre_reserva, motivo_cancelacion, observaciones, created_by, updated_by) VALUES
('apt-1', 'usr-4', 'prof-1', 'srv-1', '2026-11-16', '09:00:00', '10:00:00', 'ATENDIDA', 120.00, 36.00, NULL, NULL, 'Servicio completado con satisfacción del cliente.', 'usr-4', 'usr-2'),
('apt-2', 'usr-5', 'prof-1', 'srv-2', '2026-11-16', '10:30:00', '11:00:00', 'CONFIRMADA', 70.00, 35.00, NULL, NULL, 'Pendiente de check-in. Cita de prueba PT-5.', 'usr-5', 'usr-1'),
('apt-3', 'usr-6', 'prof-1', 'srv-3', '2026-11-16', '11:30:00', '12:15:00', 'PENDIENTE_PAGO', 90.00, 27.00, CURRENT_TIMESTAMP + INTERVAL '10 minutes', NULL, 'Pre-reserva bloqueada por 10 min.', 'usr-6', 'usr-6'),
('apt-4', 'usr-7', 'prof-1', 'srv-1', '2026-11-16', '14:00:00', '15:00:00', 'CANCELADA', 120.00, 36.00, NULL, 'Cancelación voluntaria con menos de 24h. Retención aplicada y cupo liberado.', 'Se retuvo seña según RF-18.', 'usr-7', 'usr-1'),
('apt-5', 'usr-4', 'prof-1', 'srv-1', '2026-11-17', '10:00:00', '11:00:00', 'CONFIRMADA', 120.00, 36.00, NULL, NULL, 'Cita programada para mañana.', 'usr-4', 'usr-4'),
('apt-6', 'usr-8', 'prof-1', 'srv-2', '2026-11-16', '17:00:00', '17:30:00', 'NO_SHOW', 70.00, 35.00, NULL, NULL, 'Cliente no se presentó. Contador de no-show incrementado a 3.', 'usr-8', 'usr-2');

-- 7. POBLADO DE TABLA: payments (3 pagos: 2 aprobados, 1 pendiente de seña)
INSERT INTO payments (id, appointment_id, monto, estado, metodo_pago, referencia_pasarela, comprobante_codigo, fecha_pago, created_by, updated_by) VALUES
('pay-1', 'apt-1', 36.00, 'APROBADO', 'TARJETA_SANDBOX', 'tx_sandbox_8839', 'COMP-8839-2026', CURRENT_TIMESTAMP - INTERVAL '1 day', 'usr-4', 'system'),
('pay-2', 'apt-2', 35.00, 'APROBADO', 'TARJETA_SANDBOX', 'tx_sandbox_8840', 'COMP-8840-2026', CURRENT_TIMESTAMP - INTERVAL '2 hours', 'usr-5', 'system'),
('pay-3', 'apt-3', 27.00, 'PENDIENTE', 'TARJETA_SANDBOX', 'tx_sandbox_8841', NULL, NULL, 'usr-6', 'usr-6');

-- 8. POBLADO DE TABLA: waitlist (3 registros en espera: posiciones 1, 2, 3)
-- CORREGIDO: fechas a 2026-11-16 / 17 / 18 para la demo
INSERT INTO waitlist (id, client_id, professional_id, service_id, fecha_deseada, franja_horaria, posicion, estado, ventana_expiracion, created_by, updated_by) VALUES
('wtl-1', 'usr-7', 'prof-1', 'srv-1', '2026-11-16', 'TARDE', 1, 'OFERTADO', CURRENT_TIMESTAMP + INTERVAL '15 minutes', 'usr-7', 'system'),
('wtl-2', 'usr-8', 'prof-1', 'srv-1', '2026-11-17', 'TARDE', 2, 'EN_ESPERA', NULL, 'usr-8', 'usr-8'),
('wtl-3', 'usr-9', 'prof-1', 'srv-2', '2026-11-18', 'CUALQUIERA', 3, 'EN_ESPERA', NULL, 'usr-9', 'usr-9');

-- 9. POBLADO DE TABLA: audit_logs (2 eventos representativos RNF-08 sin datos bancarios ni contraseñas)
INSERT INTO audit_logs (id, user_id, accion, tabla_afectada, registro_id, valores_anteriores, valores_nuevos, ip_address, fecha_evento, created_by, updated_by) VALUES
('aud-1', 'usr-1', 'CREAR_CITA', 'appointments', 'apt-2', NULL, '{"id": "apt-2", "client_id": "usr-5", "service_id": "srv-2", "estado": "CONFIRMADA", "monto_total": 70.00, "monto_sena": 35.00}'::jsonb, '192.168.1.10', CURRENT_TIMESTAMP - INTERVAL '2 hours', 'usr-1', 'usr-1'),
('aud-2', 'usr-2', 'MODIFICAR_HORARIO', 'schedules', 'sch-1', '{"hora_fin": "17:00:00"}'::jsonb, '{"hora_fin": "18:00:00"}'::jsonb, '192.168.1.15', CURRENT_TIMESTAMP - INTERVAL '1 day', 'usr-2', 'usr-2');
