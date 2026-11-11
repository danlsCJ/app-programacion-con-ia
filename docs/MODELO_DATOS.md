# Documento de Arquitectura de Datos — Modelo Conceptual y Lógico AgendaPro

**Proyecto:** AgendaPro SaaS — Sistema de Gestión de Agendas, Citas y Pagos  
**Modalidad de Desarrollo:** Vibe Coding — Proyecto Final (TS13)  
**Rol:** Arquitecto de Datos Especializado en Modelado de Bases de Datos (Integrante 1)  
**Fecha:** Noviembre 2026  
**Versión:** 1.0 (Línea Base Congelada)  

---

## 1. Contexto y Decisiones Técnicas Congeladas

El presente documento establece el diseño formal del **modelo de datos conceptual, lógico y físico** de la plataforma **AgendaPro**, derivado de los documentos `ANALISIS_PROYECTO.md`, `REQUISITOS_FUNCIONALES.md`, `REQUISITOS_NO_FUNCIONALES.md`, `DISENO-FRONTEND.md` e `INFRAESTRUCTURA.md`.

Este diseño soporta con exactitud los **8 procesos transaccionales (PT-1 a PT-8)** y las **10 pantallas del sistema**, garantizando la congruencia requerida para el trabajo en paralelo con el Integrante 2 (`mock-api/db.json` y contrato de API) y el Integrante 3 (Frontend conectado).

### 1.1 Decisiones Técnicas Invariables (Congeladas)

* **Motor de Base de Datos:** **PostgreSQL 14+** desplegado sobre Ubuntu 22.04 LTS (AWS EC2 t3.small), según `INFRAESTRUCTURA.md`.
* **Zonas Horarias:** Uso obligatorio de **`TIMESTAMPTZ`** para marcas temporales y auditoría.
* **Nomenclatura:** **`snake_case`** estricto en minúsculas para tablas, columnas, restricciones e índices.
* **Claves Primarias (PK):** Columna `id` de tipo **`TEXT`** con identificador prefijado (`usr-1`, `prof-1`, `srv-1`, `sch-1`, `apt-1`, `pay-1`, `wtl-1`, `pol-1`, `aud-1`) para interoperabilidad directa con `db.json`.
* **Campos de Auditoría Universales:** Todas las tablas incorporan:
  * `created_by TEXT NOT NULL`
  * `updated_by TEXT NOT NULL`
  * `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  * `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
* **Seguridad y Privacidad (RNF-08 / RNF-06):** Prohibido el almacenamiento de contraseñas en texto plano (hashing vía Bcrypt) y datos bancarios sensibles en los registros de auditoría.
* **Estados de Cita Homologados:** `PENDIENTE_PAGO`, `CONFIRMADA`, `ATENDIDA`, `NO_SHOW`, `CANCELADA`, `REPROGRAMADA`, `EN_PROCESO`.
* **Estados de Pago Homologados:** `PENDIENTE`, `APROBADO`, `FALLIDO`, `REEMBOLSADO`, `RETENIDO`.
* **Estados de Lista de Espera:** `EN_ESPERA`, `OFERTADO`, `ACEPTADO`, `EXPIRADO`, `CANCELADO`.
* **Roles RBAC (RNF-07):** `ADMIN`, `PROFESIONAL`, `CLIENTE`.

---

## 2. Paso 1.1: Identificación de Entidades, Atributos y Relaciones

El sistema se estructura en **9 tablas relacionales normalizadas en Tercera Forma Normal (3FN)**, eliminando redundancias y garantizando integridad referencial:

| N.º | Tabla | Descripción del Dominio | Relación Clave y Cardinalidad |
| :---: | :--- | :--- | :--- |
| 1 | **`users`** | Cuentas de acceso, perfiles de identidad y datos de contacto de clientes, profesionales y administradores. | 1 usuario puede tener muchas citas como cliente (`1:N`) o perfil profesional (`1:1`). |
| 2 | **`professionals`** | Perfil operativo del especialista (especialidad, sede e intervalo base de atención). | `users 1:1 professionals`. 1 profesional ofrece muchos servicios, horarios y citas (`1:N`). |
| 3 | **`policies`** | Parámetros de cobro dinámico, umbrales de ausentismo y cancelación anticipada (PT-8). | `professionals 1:1 policies`. Cada profesional define su política activa. |
| 4 | **`services`** | Catálogo de prestaciones con duración, tarifas base y porcentaje de seña (PT-2). | `professionals 1:N services`. 1 servicio se asocia a múltiples citas. |
| 5 | **`schedules`** | Configuración de disponibilidad semanal y bloqueos excepcionales (PT-1). | `professionals 1:N schedules`. Define la oferta de turnos del especialista. |
| 6 | **`appointments`** | Registro de reservas y ciclo de vida de la cita (PT-3, PT-5, PT-6). | `users 1:N appointments`, `professionals 1:N appointments`, `services 1:N appointments`. |
| 7 | **`payments`** | Movimientos de seña, cobros aprobados, retenciones y reembolsos (PT-4). | `appointments 1:N payments` (1 cita tiene sus transacciones de pago vinculadas). |
| 8 | **`waitlist`** | Cola FIFO de clientes en espera para fechas agotadas y overbooking controlado (PT-7). | `users 1:N waitlist`, `professionals 1:N waitlist`, `services 1:N waitlist`. |
| 9 | **`audit_logs`** | Bitácora transaccional inmutable para trazabilidad de eventos críticos (RNF-08). | `users 1:N audit_logs` (un usuario o proceso background produce eventos). |

### 2.1 Diagrama Entidad-Relación (Sintaxis Mermaid)

```mermaid
erDiagram
    users ||--o| professionals : "perfil profesional (1:1)"
    professionals ||--|| policies : "fija politica propia (1:1)"
    professionals ||--o{ services : "catalogo de prestaciones (1:N)"
    professionals ||--o{ schedules : "disponibilidad y bloqueos (1:N)"
    professionals ||--o{ appointments : "atiende turno (1:N)"
    users ||--o{ appointments : "reserva como cliente (1:N)"
    services ||--o{ appointments : "se presta en (1:N)"
    appointments ||--o{ payments : "genera transaccion de pago (1:N)"
    users ||--o{ waitlist : "se anota en cola (1:N)"
    professionals ||--o{ waitlist : "gestiona cola de espera (1:N)"
    services ||--o{ waitlist : "solicita servicio agotado (1:N)"
    users ||--o{ audit_logs : "produce evento auditable (1:N)"

    users {
        TEXT id PK
        VARCHAR nombre
        VARCHAR email UK
        VARCHAR telefono
        VARCHAR password_hash
        VARCHAR rol
        INTEGER no_show_count
        BOOLEAN activo
        TEXT created_by
        TEXT updated_by
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    professionals {
        TEXT id PK
        TEXT user_id FK
        VARCHAR especialidad
        VARCHAR sede
        INTEGER intervalo_default_min
        BOOLEAN activo
        TEXT created_by
        TEXT updated_by
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    policies {
        TEXT id PK
        TEXT professional_id FK
        INTEGER anticipacion_horas
        INTEGER porcentaje_sena_default
        INTEGER porcentaje_sena_alto_riesgo
        INTEGER umbral_no_shows
        BOOLEAN activo
        TEXT created_by
        TEXT updated_by
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    services {
        TEXT id PK
        TEXT professional_id FK
        VARCHAR nombre
        TEXT descripcion
        INTEGER duracion_min
        NUMERIC precio
        INTEGER porcentaje_sena
        BOOLEAN activo
        TEXT created_by
        TEXT updated_by
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    schedules {
        TEXT id PK
        TEXT professional_id FK
        INTEGER dia_semana
        DATE fecha_bloqueo
        TIME hora_inicio
        TIME hora_fin
        BOOLEAN es_bloqueo
        VARCHAR motivo_bloqueo
        BOOLEAN activo
        TEXT created_by
        TEXT updated_by
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    appointments {
        TEXT id PK
        TEXT client_id FK
        TEXT professional_id FK
        TEXT service_id FK
        DATE fecha
        TIME hora_inicio
        TIME hora_fin
        VARCHAR estado
        NUMERIC monto_total
        NUMERIC monto_sena
        TIMESTAMPTZ expiracion_pre_reserva
        TEXT motivo_cancelacion
        TEXT observaciones
        TEXT created_by
        TEXT updated_by
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    payments {
        TEXT id PK
        TEXT appointment_id FK
        NUMERIC monto
        VARCHAR estado
        VARCHAR metodo_pago
        VARCHAR referencia_pasarela
        VARCHAR comprobante_codigo
        TIMESTAMPTZ fecha_pago
        TEXT created_by
        TEXT updated_by
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    waitlist {
        TEXT id PK
        TEXT client_id FK
        TEXT professional_id FK
        TEXT service_id FK
        DATE fecha_deseada
        VARCHAR franja_horaria
        INTEGER posicion
        VARCHAR estado
        TIMESTAMPTZ ventana_expiracion
        TEXT created_by
        TEXT updated_by
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    audit_logs {
        TEXT id PK
        TEXT user_id FK
        VARCHAR accion
        VARCHAR tabla_afectada
        TEXT registro_id
        JSONB valores_anteriores
        JSONB valores_nuevos
        VARCHAR ip_address
        TIMESTAMPTZ fecha_evento
        TEXT created_by
        TEXT updated_by
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }
```

* **Diagrama exportado en alta resolución:** [`diagrama_er_9tablas.png`](file:///d:/Clases/app/app-programacion-con-ia-main/docs/diagrama_er_9tablas.png) (1916 × 3538 px).

---

## 3. Paso 1.2: Diccionario de Datos y Restricciones Formales (Fichas Técnicas Oficiales)

A continuación se presentan las fichas técnicas normalizadas de las **9 tablas**, organizadas estrictamente según el formato oficial (`Campo - {tabla}` | `Tipo sugerido` | `Restriccion`), con los tipos PostgreSQL definitivos, claves, reglas de negocio y restricciones obligatorias:

### 3.1 Tabla `users`
*Evidencia visual en PNG:* [`tabla_1_users.png`](file:///d:/Clases/app/app-programacion-con-ia-main/evidencias/tabla_1_users.png)

| Campo - users | Tipo sugerido | Restriccion |
| :--- | :--- | :--- |
| **id** | `TEXT` | PK |
| **nombre** | `VARCHAR(100)` | NOT NULL |
| **email** | `VARCHAR(150)` | NOT NULL, UNIQUE, CHECK formato correo |
| **telefono** | `VARCHAR(20)` | NOT NULL, CHECK formato telefono |
| **password_hash** | `VARCHAR(255)` | NOT NULL (Bcrypt / Argon2) |
| **rol** | `VARCHAR(20)` | NOT NULL, CHECK IN ('ADMIN', 'PROFESIONAL', 'CLIENTE') |
| **no_show_count** | `INTEGER` | NOT NULL, default 0, CHECK >= 0 |
| **activo** | `BOOLEAN` | NOT NULL, default TRUE |
| **created_by, updated_by** | `TEXT` | Auditoria |
| **created_at, updated_at** | `TIMESTAMPTZ` | Auditoria, default NOW() |

---

### 3.2 Tabla `professionals`
*Evidencia visual en PNG:* [`tabla_2_professionals.png`](file:///d:/Clases/app/app-programacion-con-ia-main/evidencias/tabla_2_professionals.png)

| Campo - professionals | Tipo sugerido | Restriccion |
| :--- | :--- | :--- |
| **id** | `TEXT` | PK |
| **user_id** | `TEXT` | FK a users.id, NOT NULL, UNIQUE |
| **especialidad** | `VARCHAR(100)` | NOT NULL |
| **sede** | `VARCHAR(100)` | NOT NULL, default 'Sede Central - Arequipa' |
| **intervalo_default_min** | `INTEGER` | NOT NULL, default 30, CHECK > 0 |
| **activo** | `BOOLEAN` | NOT NULL, default TRUE |
| **created_by, updated_by** | `TEXT` | Auditoria |
| **created_at, updated_at** | `TIMESTAMPTZ` | Auditoria, default NOW() |

---

### 3.3 Tabla `policies`
*Evidencia visual en PNG:* [`tabla_3_policies.png`](file:///d:/Clases/app/app-programacion-con-ia-main/evidencias/tabla_3_policies.png)

| Campo - policies | Tipo sugerido | Restriccion |
| :--- | :--- | :--- |
| **id** | `TEXT` | PK |
| **professional_id** | `TEXT` | FK a professionals.id, NOT NULL, UNIQUE |
| **anticipacion_horas** | `INTEGER` | NOT NULL, default 24, CHECK >= 0 |
| **porcentaje_sena_default** | `INTEGER` | NOT NULL, default 30, CHECK entre 0 y 100 |
| **porcentaje_sena_alto_riesgo** | `INTEGER` | NOT NULL, default 100, CHECK entre 0 y 100 |
| **umbral_no_shows** | `INTEGER` | NOT NULL, default 2, CHECK >= 0 |
| **activo** | `BOOLEAN` | NOT NULL, default TRUE |
| **created_by, updated_by** | `TEXT` | Auditoria |
| **created_at, updated_at** | `TIMESTAMPTZ` | Auditoria, default NOW() |

---

### 3.4 Tabla `services`
*Evidencia visual en PNG:* [`tabla_4_services.png`](file:///d:/Clases/app/app-programacion-con-ia-main/evidencias/tabla_4_services.png)

| Campo - services | Tipo sugerido | Restriccion |
| :--- | :--- | :--- |
| **id** | `TEXT` | PK |
| **professional_id** | `TEXT` | FK a professionals.id, NOT NULL |
| **nombre** | `VARCHAR(100)` | NOT NULL |
| **descripcion** | `TEXT` | Opcional |
| **duracion_min** | `INTEGER` | NOT NULL, CHECK > 0 |
| **precio** | `NUMERIC(10,2)` | NOT NULL, CHECK >= 0 |
| **porcentaje_sena** | `INTEGER` | NOT NULL, CHECK entre 0 y 100 |
| **activo** | `BOOLEAN` | NOT NULL, default TRUE |
| **created_by, updated_by** | `TEXT` | Auditoria |
| **created_at, updated_at** | `TIMESTAMPTZ` | Auditoria, default NOW() |

*Índice:* `idx_services_profesional` sobre `services(professional_id)`.

---

### 3.5 Tabla `schedules`
*Evidencia visual en PNG:* [`tabla_5_schedules.png`](file:///d:/Clases/app/app-programacion-con-ia-main/evidencias/tabla_5_schedules.png)

| Campo - schedules | Tipo sugerido | Restriccion |
| :--- | :--- | :--- |
| **id** | `TEXT` | PK |
| **professional_id** | `TEXT` | FK a professionals.id, NOT NULL |
| **dia_semana** | `INTEGER` | Opcional, CHECK entre 1 y 7 |
| **fecha_bloqueo** | `DATE` | Opcional (para feriados o vacaciones) |
| **hora_inicio** | `TIME` | NOT NULL, CHECK hora_inicio < hora_fin |
| **hora_fin** | `TIME` | NOT NULL |
| **es_bloqueo** | `BOOLEAN` | NOT NULL, default FALSE |
| **motivo_bloqueo** | `VARCHAR(200)` | Opcional |
| **activo** | `BOOLEAN` | NOT NULL, default TRUE |
| **created_by, updated_by** | `TEXT` | Auditoria |
| **created_at, updated_at** | `TIMESTAMPTZ` | Auditoria, default NOW() |

*Restricción de tabla:* `CONSTRAINT chk_schedules_horas CHECK (hora_inicio < hora_fin)`.  
*Índice:* `idx_schedules_profesional` sobre `schedules(professional_id)`.

---

### 3.6 Tabla `appointments`
*Evidencia visual en PNG:* [`tabla_6_appointments.png`](file:///d:/Clases/app/app-programacion-con-ia-main/evidencias/tabla_6_appointments.png)

| Campo - appointments | Tipo sugerido | Restriccion |
| :--- | :--- | :--- |
| **id** | `TEXT` | PK |
| **client_id** | `TEXT` | FK a users.id, NOT NULL |
| **professional_id** | `TEXT` | FK a professionals.id, NOT NULL |
| **service_id** | `TEXT` | FK a services.id, NOT NULL |
| **fecha** | `DATE` | NOT NULL |
| **hora_inicio** | `TIME` | NOT NULL, UNIQUE(professional_id, fecha, hora_inicio) |
| **hora_fin** | `TIME` | NOT NULL, CHECK hora_inicio < hora_fin |
| **estado** | `VARCHAR(25)` | NOT NULL, CHECK IN ('PENDIENTE_PAGO', 'CONFIRMADA', 'ATENDIDA', 'NO_SHOW', 'CANCELADA', 'REPROGRAMADA', 'EN_PROCESO') |
| **monto_total** | `NUMERIC(10,2)` | NOT NULL, CHECK >= 0 |
| **monto_sena** | `NUMERIC(10,2)` | NOT NULL, CHECK >= 0 |
| **expiracion_pre_reserva** | `TIMESTAMPTZ` | Opcional (bloqueo temporal 10 min) |
| **motivo_cancelacion** | `TEXT` | Opcional |
| **observaciones** | `TEXT` | Opcional |
| **created_by, updated_by** | `TEXT` | Auditoria |
| **created_at, updated_at** | `TIMESTAMPTZ` | Auditoria, default NOW() |

*Restricciones de tabla:*  
* `CONSTRAINT uq_appointments_slot UNIQUE (professional_id, fecha, hora_inicio)` (**Regla Principal TS13 - Prevención de Double-Booking / Error 409**).  
* `CONSTRAINT chk_appointments_horas CHECK (hora_inicio < hora_fin)`.  

*Índices:*  
* `idx_appointments_profesional_fecha` sobre `appointments(professional_id, fecha)`.  
* `idx_appointments_cliente` sobre `appointments(client_id)`.  

---

### 3.7 Tabla `payments`
*Evidencia visual en PNG:* [`tabla_7_payments.png`](file:///d:/Clases/app/app-programacion-con-ia-main/evidencias/tabla_7_payments.png)

| Campo - payments | Tipo sugerido | Restriccion |
| :--- | :--- | :--- |
| **id** | `TEXT` | PK |
| **appointment_id** | `TEXT` | FK a appointments.id, NOT NULL |
| **monto** | `NUMERIC(10,2)` | NOT NULL, CHECK > 0 |
| **estado** | `VARCHAR(20)` | NOT NULL, CHECK IN ('PENDIENTE', 'APROBADO', 'FALLIDO', 'REEMBOLSADO', 'RETENIDO') |
| **metodo_pago** | `VARCHAR(50)` | NOT NULL |
| **referencia_pasarela** | `VARCHAR(100)` | Opcional |
| **comprobante_codigo** | `VARCHAR(100)` | Opcional |
| **fecha_pago** | `TIMESTAMPTZ` | Opcional |
| **created_by, updated_by** | `TEXT` | Auditoria |
| **created_at, updated_at** | `TIMESTAMPTZ` | Auditoria, default NOW() |

*Índice:* `idx_payments_appointment` sobre `payments(appointment_id)`.

---

### 3.8 Tabla `waitlist`
*Evidencia visual en PNG:* [`tabla_8_waitlist.png`](file:///d:/Clases/app/app-programacion-con-ia-main/evidencias/tabla_8_waitlist.png)

| Campo - waitlist | Tipo sugerido | Restriccion |
| :--- | :--- | :--- |
| **id** | `TEXT` | PK |
| **client_id** | `TEXT` | FK a users.id, NOT NULL |
| **professional_id** | `TEXT` | FK a professionals.id, NOT NULL |
| **service_id** | `TEXT` | FK a services.id, NOT NULL |
| **fecha_deseada** | `DATE` | NOT NULL |
| **franja_horaria** | `VARCHAR(50)` | NOT NULL |
| **posicion** | `INTEGER` | NOT NULL, CHECK > 0 |
| **estado** | `VARCHAR(20)` | NOT NULL, CHECK IN ('EN_ESPERA', 'OFERTADO', 'ACEPTADO', 'EXPIRADO', 'CANCELADO') |
| **ventana_expiracion** | `TIMESTAMPTZ` | Opcional (ventana 15 min al ofertar) |
| **created_by, updated_by** | `TEXT` | Auditoria |
| **created_at, updated_at** | `TIMESTAMPTZ` | Auditoria, default NOW() |

*Índice:* `idx_waitlist_profesional_fecha` sobre `waitlist(professional_id, fecha_deseada)`.

---

### 3.9 Tabla `audit_logs`
*Evidencia visual en PNG:* [`tabla_9_audit_logs.png`](file:///d:/Clases/app/app-programacion-con-ia-main/evidencias/tabla_9_audit_logs.png)

| Campo - audit_logs | Tipo sugerido | Restriccion |
| :--- | :--- | :--- |
| **id** | `TEXT` | PK |
| **user_id** | `TEXT` | FK a users.id, Opcional (ON DELETE SET NULL) |
| **accion** | `VARCHAR(50)` | NOT NULL |
| **tabla_afectada** | `VARCHAR(50)` | NOT NULL |
| **registro_id** | `TEXT` | NOT NULL |
| **valores_anteriores** | `JSONB` | Opcional (sin datos sensibles RNF-08) |
| **valores_nuevos** | `JSONB` | Opcional (sin datos sensibles RNF-08) |
| **ip_address** | `VARCHAR(45)` | Opcional |
| **fecha_evento** | `TIMESTAMPTZ` | NOT NULL, default NOW() |
| **created_by, updated_by** | `TEXT` | Auditoria |
| **created_at, updated_at** | `TIMESTAMPTZ` | Auditoria, default NOW() |

*Índice:* `idx_audit_logs_user_fecha` sobre `audit_logs(user_id, fecha_evento)`.

---

## 4. Paso 1.3: Matriz CRUD por Formulario y Pantalla

Esta matriz establece el contrato directo entre las vistas de usuario y las tablas de base de datos, sirviendo de base para que el Integrante 2 construya los endpoints REST y el Integrante 3 conecte los formularios:

*Evidencia visual en PNG:* [`matriz_crud.png`](file:///d:/Clases/app/app-programacion-con-ia-main/evidencias/matriz_crud.png) (1046 × 355 px)

| Pantalla / Proceso | Formulario o Módulo | Crear (C) | Leer (R) | Actualizar (U) | Eliminar (D) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Login** | Formulario de autenticación | — | `users` | — | — |
| **Dashboard** | Tablero operativo global | — | `appointments`, `payments`, `waitlist`, `users` | — | — |
| **PT-1 Horarios** | Configuración de Jornadas y Bloqueos | `schedules` | `schedules`, `appointments` | `schedules` | `schedules` |
| **PT-2 Servicios** | Catálogo de Servicios y Tarifas | `services` | `services` | `services` | *No se elimina físicamente; se desactiva (`activo = FALSE`)* |
| **PT-3 Agendamiento** | Wizard de Reserva de Cita (Cliente) | `appointments` (estado `PENDIENTE_PAGO`) | `services`, `schedules`, `appointments` | — | — |
| **PT-4 Pago** | Procesamiento de Pago de Seña | `payments` | `appointments`, `payments` | `appointments` (pasa a `CONFIRMADA`) | — |
| **PT-5 Check-in** | Asistencia y Registro No-Show | — | `appointments`, `users` | `appointments` (a `ATENDIDA` o `NO_SHOW`), `users` (`no_show_count`) | — |
| **PT-6 Reprogramar / Cancelar** | Reprogramación y Cancelación | — | `appointments`, `policies`, `schedules` | `appointments` (a `CANCELADA` o `REPROGRAMADA`), `payments` (retención/reembolso) | *No se elimina; se muta el estado preservando la bitácora* |
| **PT-7 Lista de Espera** | Cola FIFO y Overbooking Controlado | `waitlist` | `waitlist`, `services`, `professionals` | `waitlist` (cambia a `OFERTADO` o `ACEPTADO`) | `waitlist` (opción de baja voluntaria) |
| **PT-8 Políticas** | Políticas de Cancelación y Ausentismo | `policies` | `policies`, `users` | `policies` | — |
| **Background / Auditoría** | Workers y Registro de Auditoría (RNF-08) | `audit_logs` | `audit_logs` | — | *Inmutable; nunca se actualiza ni se elimina* |

---

## 5. Paso 1.4: Estructura de Scripts Físicos (`schema.sql` y `seed.sql`)

### 5.1 Ubicación y Ejecución

Los artefactos SQL residen en la carpeta `db/` y son 100% reproducibles:

* **Esquema:** [`db/schema.sql`](file:///d:/Clases/app/app-programacion-con-ia-main/db/schema.sql)
  * Incluye `CREATE DATABASE agendapro;`.
  * Incorpora los 9 `CREATE TABLE` con tipos PostgreSQL, PKs, FKs, CHECKs, UNIQUEs y valores por defecto.
  * Crea los 7 índices de optimización para soporte de baja latencia (RNF-01).
* **Semilla:** [`db/seed.sql`](file:///d:/Clases/app/app-programacion-con-ia-main/db/seed.sql)
  * Poblamiento completo y coherente con `AgendaPro-Prototipo-Frontend.html` y los KPIs del Dashboard.
  * Incluye 9 usuarios (Admin Daniel, Dra. Ana Torres, Dr. Luis Herrera, María Torres, Carlos Peña, Lucía Ramos, Ana Díaz, José López, Pedro Salas).
  * 2 profesionales (`prof-1`, `prof-2`).
  * 1 política de cobro (`pol-1` con umbral de 2 no-shows y seña del 100% en alto riesgo).
  * 4 servicios de catálogo (3 activos, 1 inactivo).
  * 3 horarios y bloqueos (jornada semanal L-V, sábado y bloqueo por feriado).
  * 6 citas representativas del Dashboard con diferentes estados (`ATENDIDA`, `CONFIRMADA`, `PENDIENTE_PAGO`, `CANCELADA`, `NO_SHOW`).
  * 3 pagos (2 aprobados, 1 pendiente).
  * 3 registros en lista de espera (posiciones 1, 2 y 3).
  * 2 eventos de auditoría demostrativos de mutaciones válidas sin datos confidenciales.

### 5.2 Tabla de Datos Formalizados para Seed (Paso 1.4)

A continuación se presenta la tabla formalizada con los datos reales generados e insertados en el script [`db/seed.sql`](file:///d:/Clases/app/app-programacion-con-ia-main/db/seed.sql) para las 9 tablas, coincidiendo exactamente con el prototipo navegable y los KPIs del Dashboard:

*Evidencia visual en PNG:* [`tabla_seed_formalizada.png`](file:///d:/Clases/app/app-programacion-con-ia-main/evidencias/tabla_seed_formalizada.png) (1000 × 450 px)

| Tabla | Seed generado | Datos insertados en db/seed.sql (Detalle formalizado) |
| :--- | :--- | :--- |
| **users** | 9 usuarios | Admin Daniel (`usr-1`), Dra. Ana Torres (`usr-2`), Dr. Luis Herrera (`usr-3`), María Torres (`usr-4`), Carlos Peña (`usr-5`), Lucía Ramos (`usr-6`), Ana Díaz (`usr-7`), José López (`usr-8`), Pedro Salas (`usr-9`) |
| **professionals** | 2 profesionales | `prof-1` (Dra. Ana Torres - Medicina y Estética / Sede Arequipa), `prof-2` (Dr. Luis Herrera - Dermatología Clínica) |
| **policies** | 1 política activa | `pol-1` (`prof-1`: anticipación 24h, seña default 30%, seña alto riesgo 100%, umbral 2 no-shows) |
| **services** | 4 servicios | Corte + Color (S/ 120, 30%), Consulta (S/ 70, 50%), Limpieza facial (S/ 90, 30%), Masaje relajante (S/ 110, inactivo) |
| **schedules** | 3 horarios / bloqueos | `sch-1` (Lun-Vie 09:00–18:00), `sch-2` (Sáb 09:00–13:00), `sch-3` (Bloqueo feriado 11/11/2026 de 00:00 a 23:59) |
| **appointments** | 6 citas | `apt-1` (Atendida), `apt-2` (Confirmada), `apt-3` (Pendiente de pago / pre-reserva 10m), `apt-4` (Cancelada c/retención), `apt-5` (Confirmada día siguiente), `apt-6` (No-Show) |
| **payments** | 3 pagos | `pay-1` (Aprobado S/ 36.00 `COMP-8839`), `pay-2` (Aprobado S/ 35.00 `COMP-8840`), `pay-3` (Pendiente seña S/ 27.00 pre-reserva) |
| **waitlist** | 3 en espera | `wtl-1` (Ana Díaz - Ofertado, ventana 15 min), `wtl-2` (José López - Pos 2 En espera), `wtl-3` (Pedro Salas - Pos 3 En espera) |
| **audit_logs** | 2 eventos | `aud-1` (`CREAR_CITA` sobre `apt-2` por `usr-1`), `aud-2` (`MODIFICAR_HORARIO` sobre `sch-1` por `usr-2`) |

---

## 6. Paso 1.5: Plan de Pruebas Negativas de Integridad

Para verificar que la base de datos rechace rigurosamente inserciones no conformes, se diseñó el archivo de pruebas [`db/test_negative.sql`](file:///d:/Clases/app/app-programacion-con-ia-main/db/test_negative.sql):

| Prueba | Operación que se Intenta Insertar | Regla Violada | Código y Error Esperado en PostgreSQL |
| :---: | :--- | :--- | :--- |
| **1** | Servicio con `porcentaje_sena = 120`. | RF-05: El porcentaje de seña debe estar entre 0% y 100%. | `ERROR: el nuevo registro para la relación «services» viola la restricción «check» «services_porcentaje_sena_check»` |
| **2** | Usuario con `email` duplicado (`daniel@agendapro.demo`). | RNF-06 / RF-08: Correo unívoco por cuenta. | `ERROR: llave duplicada viola restricción de unicidad «users_email_key»` |
| **3** | Cita con `professional_id = 'prof-999-fantasma'`. | Integridad referencial FK en `appointments`. | `ERROR: inserción en «appointments» viola la llave foránea «appointments_professional_id_fkey»` |
| **4** | Horario con `hora_inicio = '18:00:00'` y `hora_fin = '09:00:00'`. | RF-01: La hora de inicio debe ser estrictamente menor que la de fin. | `ERROR: el nuevo registro para «schedules» viola la restricción «check» «chk_schedules_horas»` |
| **5** | Servicio con `precio = -50.00` (negativo). | RF-04: El precio del servicio debe ser mayor o igual a cero. | `ERROR: el nuevo registro para «services» viola la restricción «check» «services_precio_check»` |

---

## 7. Lista Oficial de Campos Congelados (Línea Base para Integrantes 2 y 3)

> [!IMPORTANT]
> Esta lista está formalmente congelada. El Integrante 2 debe construir `mock-api/db.json` con estos nombres exactos, y el Integrante 3 debe consumir estos mismos identificadores en el Frontend. Cualquier modificación requiere aprobación unánime del equipo.

```
users:
  - id (TEXT, PK, 'usr-X')
  - nombre (VARCHAR(100))
  - email (VARCHAR(150), UNIQUE)
  - telefono (VARCHAR(20))
  - password_hash (VARCHAR(255))
  - rol (VARCHAR(20), 'ADMIN' | 'PROFESIONAL' | 'CLIENTE')
  - no_show_count (INTEGER)
  - activo (BOOLEAN)
  - created_by (TEXT)
  - updated_by (TEXT)
  - created_at (TIMESTAMPTZ)
  - updated_at (TIMESTAMPTZ)

professionals:
  - id (TEXT, PK, 'prof-X')
  - user_id (TEXT, FK -> users.id, UNIQUE)
  - especialidad (VARCHAR(100))
  - sede (VARCHAR(100))
  - intervalo_default_min (INTEGER)
  - activo (BOOLEAN)
  - created_by (TEXT)
  - updated_by (TEXT)
  - created_at (TIMESTAMPTZ)
  - updated_at (TIMESTAMPTZ)

policies:
  - id (TEXT, PK, 'pol-X')
  - professional_id (TEXT, FK -> professionals.id, UNIQUE)
  - anticipacion_horas (INTEGER, default 24)
  - porcentaje_sena_default (INTEGER, default 30)
  - porcentaje_sena_alto_riesgo (INTEGER, default 100)
  - umbral_no_shows (INTEGER, default 2)
  - activo (BOOLEAN)
  - created_by (TEXT)
  - updated_by (TEXT)
  - created_at (TIMESTAMPTZ)
  - updated_at (TIMESTAMPTZ)

services:
  - id (TEXT, PK, 'srv-X')
  - professional_id (TEXT, FK -> professionals.id)
  - nombre (VARCHAR(100))
  - descripcion (TEXT)
  - duracion_min (INTEGER)
  - precio (NUMERIC(10,2))
  - porcentaje_sena (INTEGER)
  - activo (BOOLEAN)
  - created_by (TEXT)
  - updated_by (TEXT)
  - created_at (TIMESTAMPTZ)
  - updated_at (TIMESTAMPTZ)

schedules:
  - id (TEXT, PK, 'sch-X')
  - professional_id (TEXT, FK -> professionals.id)
  - dia_semana (INTEGER, 1..7)
  - fecha_bloqueo (DATE)
  - hora_inicio (TIME)
  - hora_fin (TIME)
  - es_bloqueo (BOOLEAN)
  - motivo_bloqueo (VARCHAR(200))
  - activo (BOOLEAN)
  - created_by (TEXT)
  - updated_by (TEXT)
  - created_at (TIMESTAMPTZ)
  - updated_at (TIMESTAMPTZ)

appointments:
  - id (TEXT, PK, 'apt-X')
  - client_id (TEXT, FK -> users.id)
  - professional_id (TEXT, FK -> professionals.id)
  - service_id (TEXT, FK -> services.id)
  - fecha (DATE)
  - hora_inicio (TIME)
  - hora_fin (TIME)
  - estado (VARCHAR(25), 'PENDIENTE_PAGO' | 'CONFIRMADA' | 'ATENDIDA' | 'NO_SHOW' | 'CANCELADA' | 'REPROGRAMADA' | 'EN_PROCESO')
  - monto_total (NUMERIC(10,2))
  - monto_sena (NUMERIC(10,2))
  - expiracion_pre_reserva (TIMESTAMPTZ)
  - motivo_cancelacion (TEXT)
  - observaciones (TEXT)
  - created_by (TEXT)
  - updated_by (TEXT)
  - created_at (TIMESTAMPTZ)
  - updated_at (TIMESTAMPTZ)

payments:
  - id (TEXT, PK, 'pay-X')
  - appointment_id (TEXT, FK -> appointments.id)
  - monto (NUMERIC(10,2))
  - estado (VARCHAR(20), 'PENDIENTE' | 'APROBADO' | 'FALLIDO' | 'REEMBOLSADO' | 'RETENIDO')
  - metodo_pago (VARCHAR(50))
  - referencia_pasarela (VARCHAR(100))
  - comprobante_codigo (VARCHAR(100))
  - fecha_pago (TIMESTAMPTZ)
  - created_by (TEXT)
  - updated_by (TEXT)
  - created_at (TIMESTAMPTZ)
  - updated_at (TIMESTAMPTZ)

waitlist:
  - id (TEXT, PK, 'wtl-X')
  - client_id (TEXT, FK -> users.id)
  - professional_id (TEXT, FK -> professionals.id)
  - service_id (TEXT, FK -> services.id)
  - fecha_deseada (DATE)
  - franja_horaria (VARCHAR(50))
  - posicion (INTEGER)
  - estado (VARCHAR(20), 'EN_ESPERA' | 'OFERTADO' | 'ACEPTADO' | 'EXPIRADO' | 'CANCELADO')
  - ventana_expiracion (TIMESTAMPTZ)
  - created_by (TEXT)
  - updated_by (TEXT)
  - created_at (TIMESTAMPTZ)
  - updated_at (TIMESTAMPTZ)

audit_logs:
  - id (TEXT, PK, 'aud-X')
  - user_id (TEXT, FK -> users.id)
  - accion (VARCHAR(50))
  - tabla_afectada (VARCHAR(50))
  - registro_id (TEXT)
  - valores_anteriores (JSONB)
  - valores_nuevos (JSONB)
  - ip_address (VARCHAR(45))
  - fecha_evento (TIMESTAMPTZ)
  - created_by (TEXT)
  - updated_by (TEXT)
  - created_at (TIMESTAMPTZ)
  - updated_at (TIMESTAMPTZ)
```
