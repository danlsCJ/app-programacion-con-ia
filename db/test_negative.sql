-- ============================================================================
-- PROYECTO: AgendaPro SaaS
-- ARCHIVO: db/test_negative.sql
-- PRUEBAS NEGATIVAS DE INTEGRIDAD (Validación de Restricciones)
-- Cada consulta está diseñada deliberadamente para violar una regla de negocio.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- PRUEBA 1: Servicio con porcentaje_sena = 120
-- REQUISITO: RF-05
-- RESULTADO ESPERADO: ERROR: el nuevo registro para la relación «services» viola la restricción «check» «services_porcentaje_sena_check»
-- ----------------------------------------------------------------------------
INSERT INTO services (id, professional_id, nombre, duracion_min, precio, porcentaje_sena, activo, created_by, updated_by)
VALUES ('srv-err-1', 'prof-1', 'Servicio Inválido Seña', 30, 100.00, 120, TRUE, 'usr-1', 'usr-1');

-- ----------------------------------------------------------------------------
-- PRUEBA 2: Usuario con email duplicado
-- REQUISITO: RF-08 / RNF-06
-- RESULTADO ESPERADO: ERROR: llave duplicada viola restricción de unicidad «users_email_key»
-- ----------------------------------------------------------------------------
INSERT INTO users (id, nombre, email, telefono, password_hash, rol, no_show_count, activo, created_by, updated_by)
VALUES ('usr-err-2', 'Usuario Duplicado', 'daniel@agendapro.demo', '+51958112233', '$2b$12$test', 'CLIENTE', 0, TRUE, 'system', 'system');

-- ----------------------------------------------------------------------------
-- PRUEBA 3: Cita con professional_id que no existe
-- REQUISITO: Integridad referencial FK
-- RESULTADO ESPERADO: ERROR: inserción o actualización en la tabla «appointments» viola la llave foránea «appointments_professional_id_fkey»
-- ----------------------------------------------------------------------------
INSERT INTO appointments (id, client_id, professional_id, service_id, fecha, hora_inicio, hora_fin, estado, monto_total, monto_sena, created_by, updated_by)
VALUES ('apt-err-3', 'usr-4', 'prof-999-fantasma', 'srv-1', '2026-11-20', '10:00:00', '11:00:00', 'CONFIRMADA', 120.00, 36.00, 'usr-4', 'usr-4');

-- ----------------------------------------------------------------------------
-- PRUEBA 4: Horario con hora_inicio mayor que hora_fin
-- REQUISITO: RF-01
-- RESULTADO ESPERADO: ERROR: el nuevo registro para la relación «schedules» viola la restricción «check» «chk_schedules_horas»
-- ----------------------------------------------------------------------------
INSERT INTO schedules (id, professional_id, dia_semana, hora_inicio, hora_fin, es_bloqueo, activo, created_by, updated_by)
VALUES ('sch-err-4', 'prof-1', 2, '18:00:00', '09:00:00', FALSE, TRUE, 'usr-2', 'usr-2');

-- ----------------------------------------------------------------------------
-- PRUEBA 5: Servicio con precio nulo o negativo
-- REQUISITO: RF-04 / RF-05
-- RESULTADO ESPERADO: ERROR: el nuevo registro para la relación «services» viola la restricción «check» «services_precio_check»
-- ----------------------------------------------------------------------------
INSERT INTO services (id, professional_id, nombre, duracion_min, precio, porcentaje_sena, activo, created_by, updated_by)
VALUES ('srv-err-5', 'prof-1', 'Servicio Precio Negativo', 45, -50.00, 30, TRUE, 'usr-2', 'usr-2');
