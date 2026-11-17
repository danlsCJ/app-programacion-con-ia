-- ============================================================================
-- PROYECTO: AgendaPro SaaS - Sistema de Gestión de Agendas, Citas y Pagos
-- ARCHIVO: db/schema.sql
-- MOTOR: PostgreSQL 14+ / AWS EC2 Ubuntu 22.04 LTS
-- CONVENCIÓN: snake_case, IDs TEXT (usr-1, srv-1, apt-1...), TIMESTAMPTZ
-- FECHA: Noviembre 2026
-- ============================================================================

-- NOTA: La base de datos 'agendapro' debe crearse por separado con:
--   sudo -u postgres psql -c "CREATE DATABASE agendapro;"
-- Este archivo solo crea las tablas dentro de la BD ya existente.

-- ============================================================================
-- LIMPIEZA PREVIA (DROPS EN CASCADA PARA EJECUCIÓN REPETIBLE)
-- ============================================================================
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS waitlist CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS appointments CASCADE;
DROP TABLE IF EXISTS schedules CASCADE;
DROP TABLE IF EXISTS services CASCADE;
DROP TABLE IF EXISTS policies CASCADE;
DROP TABLE IF EXISTS professionals CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- ============================================================================
-- 1. TABLA: users (Personas del sistema: Clientes, Profesionales, Administradores)
-- ============================================================================
CREATE TABLE users (
    id TEXT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    telefono VARCHAR(20) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(20) NOT NULL CHECK (rol IN ('ADMIN', 'PROFESIONAL', 'CLIENTE')),
    no_show_count INTEGER NOT NULL DEFAULT 0 CHECK (no_show_count >= 0),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    created_by TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_users_email_valido CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    CONSTRAINT chk_users_telefono_valido CHECK (telefono ~* '^\+?[0-9\s\-]{9,20}$')
);

-- ============================================================================
-- 2. TABLA: professionals (Perfil profesional vinculado 1:1 a users)
-- ============================================================================
CREATE TABLE professionals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    especialidad VARCHAR(100) NOT NULL,
    sede VARCHAR(100) NOT NULL DEFAULT 'Sede Central - Arequipa',
    intervalo_default_min INTEGER NOT NULL DEFAULT 30 CHECK (intervalo_default_min > 0),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    created_by TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 3. TABLA: policies (Reglas de cancelación, cobro dinámico y ausentismo PT-8)
-- ============================================================================
CREATE TABLE policies (
    id TEXT PRIMARY KEY,
    professional_id TEXT NOT NULL UNIQUE REFERENCES professionals(id) ON DELETE CASCADE,
    anticipacion_horas INTEGER NOT NULL DEFAULT 24 CHECK (anticipacion_horas >= 0),
    porcentaje_sena_default INTEGER NOT NULL DEFAULT 30 CHECK (porcentaje_sena_default BETWEEN 0 AND 100),
    porcentaje_sena_alto_riesgo INTEGER NOT NULL DEFAULT 100 CHECK (porcentaje_sena_alto_riesgo BETWEEN 0 AND 100),
    umbral_no_shows INTEGER NOT NULL DEFAULT 2 CHECK (umbral_no_shows >= 0),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    created_by TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 4. TABLA: services (Catálogo de prestaciones y tarifas PT-2)
-- ============================================================================
CREATE TABLE services (
    id TEXT PRIMARY KEY,
    professional_id TEXT NOT NULL REFERENCES professionals(id) ON DELETE CASCADE,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    duracion_min INTEGER NOT NULL CHECK (duracion_min > 0),
    precio NUMERIC(10,2) NOT NULL CHECK (precio >= 0),
    porcentaje_sena INTEGER NOT NULL CHECK (porcentaje_sena BETWEEN 0 AND 100),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    created_by TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 5. TABLA: schedules (Jornadas laborales y bloqueos excepcionales PT-1)
-- ============================================================================
CREATE TABLE schedules (
    id TEXT PRIMARY KEY,
    professional_id TEXT NOT NULL REFERENCES professionals(id) ON DELETE CASCADE,
    dia_semana INTEGER CHECK (dia_semana BETWEEN 1 AND 7), -- 1: Lunes, 7: Domingo
    fecha_bloqueo DATE, -- Fecha específica para bloqueos excepcionales / feriados
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    es_bloqueo BOOLEAN NOT NULL DEFAULT FALSE,
    motivo_bloqueo VARCHAR(200),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    created_by TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_schedules_horas CHECK (hora_inicio < hora_fin)
);

-- ============================================================================
-- 6. TABLA: appointments (Citas y reservaciones del sistema PT-3, PT-5, PT-6)
-- ============================================================================
CREATE TABLE appointments (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL REFERENCES users(id),
    professional_id TEXT NOT NULL REFERENCES professionals(id),
    service_id TEXT NOT NULL REFERENCES services(id),
    fecha DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    estado VARCHAR(25) NOT NULL CHECK (
        estado IN ('PENDIENTE_PAGO', 'CONFIRMADA', 'ATENDIDA', 'NO_SHOW', 'CANCELADA', 'REPROGRAMADA', 'EN_PROCESO')
    ),
    monto_total NUMERIC(10,2) NOT NULL CHECK (monto_total >= 0),
    monto_sena NUMERIC(10,2) NOT NULL CHECK (monto_sena >= 0),
    expiracion_pre_reserva TIMESTAMPTZ,
    motivo_cancelacion TEXT,
    observaciones TEXT,
    created_by TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_appointments_horas CHECK (hora_inicio < hora_fin),
    CONSTRAINT uq_appointments_slot UNIQUE (professional_id, fecha, hora_inicio)
);

-- ============================================================================
-- 7. TABLA: payments (Transacciones de pago y señas PT-4)
-- ============================================================================
CREATE TABLE payments (
    id TEXT PRIMARY KEY,
    appointment_id TEXT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    monto NUMERIC(10,2) NOT NULL CHECK (monto > 0),
    estado VARCHAR(20) NOT NULL CHECK (
        estado IN ('PENDIENTE', 'APROBADO', 'FALLIDO', 'REEMBOLSADO', 'RETENIDO')
    ),
    metodo_pago VARCHAR(50) NOT NULL,
    referencia_pasarela VARCHAR(100),
    comprobante_codigo VARCHAR(100),
    fecha_pago TIMESTAMPTZ,
    created_by TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 8. TABLA: waitlist (Cola de espera y overbooking controlado PT-7)
-- ============================================================================
CREATE TABLE waitlist (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    professional_id TEXT NOT NULL REFERENCES professionals(id) ON DELETE CASCADE,
    service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    fecha_deseada DATE NOT NULL,
    franja_horaria VARCHAR(50) NOT NULL,
    posicion INTEGER NOT NULL CHECK (posicion > 0),
    estado VARCHAR(20) NOT NULL CHECK (
        estado IN ('EN_ESPERA', 'OFERTADO', 'ACEPTADO', 'EXPIRADO', 'CANCELADO')
    ),
    ventana_expiracion TIMESTAMPTZ,
    created_by TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 9. TABLA: audit_logs (Bitácora inmutable de trazabilidad y auditoría RNF-08)
-- ============================================================================
CREATE TABLE audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    accion VARCHAR(50) NOT NULL,
    tabla_afectada VARCHAR(50) NOT NULL,
    registro_id TEXT NOT NULL,
    valores_anteriores JSONB,
    valores_nuevos JSONB,
    ip_address VARCHAR(45),
    fecha_evento TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- ÍNDICES RECOMENDADOS PARA OPTIMIZACIÓN Y RENDIMIENTO (RNF-01)
-- ============================================================================
-- Búsqueda de disponibilidad y control de concurrencia
CREATE INDEX idx_appointments_profesional_fecha ON appointments(professional_id, fecha);
-- Historial y consultas por cliente
CREATE INDEX idx_appointments_cliente ON appointments(client_id);
-- Búsqueda de transacciones de pago por cita
CREATE INDEX idx_payments_appointment ON payments(appointment_id);
-- Consultas de cola de espera por profesional y fecha deseada
CREATE INDEX idx_waitlist_profesional_fecha ON waitlist(professional_id, fecha_deseada);
-- Catálogo de servicios activos por profesional
CREATE INDEX idx_services_profesional ON services(professional_id);
-- Consultas de agenda y turnos de atención
CREATE INDEX idx_schedules_profesional ON schedules(professional_id);
-- Consultas de auditoría por usuario y fecha
CREATE INDEX idx_audit_logs_user_fecha ON audit_logs(user_id, fecha_evento);
