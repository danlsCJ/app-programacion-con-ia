# AgendaPro SaaS — Sistema de Gestión de Agendas, Citas y Pagos

**Proyecto Integrador — Laboratorio TS15**  
**Versión:** `v1.0`  
**Stack:** Node.js (ESModules) + Express.js + PostgreSQL + JavaScript Vanilla

---

## 1. Descripción del Problema y Solución

### Problemática
Los profesionales independientes y centros con múltiples especialistas enfrentan pérdidas económicas y desorden operativo debido a reservas manuales sin control de traslapes (*double-booking*), inasistencias de última hora (*No-Show*) sin penalización y falta de trazabilidad sobre quién modifica horarios o estados de citas.

### Solución y Procesos Implementados
**AgendaPro SaaS** centraliza la reserva en línea y el cobro preventivo de señas mediante una arquitectura cliente-servidor segura:
- **Autenticación y Control de Acceso (RBAC + JWT):** Inicio de sesión real con validación Bcrypt, tokens JWT con expiración de 2 horas y autorización por roles (`ADMIN`, `PROFESIONAL`, `CLIENTE`) verificada en el servidor (`POST /api/auth/login`).
- **Agendamiento de Citas (`PT-3`):** Creación y consulta de reservas (`GET /api/appointments`, `POST /api/appointments`, `PATCH /api/appointments/:id`) con bloqueo temporal de pre-reserva de 10 minutos (`PENDIENTE_PAGO`) y validación transaccional anti-traslape (`409 Conflict`).
- **Procesamiento de Pagos y Señas (`PT-4`):** Registro de pago de seña (`POST /api/payments`) que valida el monto exigido y actualiza la cita a `CONFIRMADA` dentro de la misma transacción ACID.
- **Auditoría Inmutable (`RNF-08`):** Registro automático en `audit_logs` de inicios de sesión (exitosos y fallidos) y operaciones críticas del sistema sin almacenar contraseñas ni tokens.
- **Interfaz Web Responsiva:** Prototipo frontend conectado al backend real mediante `Authorization: Bearer <token>`, conservando el respaldo simulado (`mock-api`) para módulos complementarios.

---

## 2. Tecnologías y Requisitos Previos

- **Node.js:** v20 LTS o superior
- **PostgreSQL:** v14 o superior
- **Git:** v2.40 o superior
- **Editor recomendado:** Visual Studio Code con las extensiones **Live Server** y **REST Client**

---

## 3. Instalación y Ejecución Paso a Paso

### 3.1. Configuración de la Base de Datos (PostgreSQL)
1. Crear la base de datos `agendapro` en PostgreSQL:
   ```bash
   psql -U postgres -c "CREATE DATABASE agendapro;"