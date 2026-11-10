# Diagrama Entidad-Relación — AgendaPro

Este documento contiene el **Diagrama Entidad-Relación (DER)** lógico y conceptual del sistema SaaS **AgendaPro**, modelado en sintaxis estándar Mermaid (`erDiagram`).

El diagrama refleja con precisión todas las cardinalidades **1 a 1 (1:1)** y **1 a Muchos (1:N)** acordadas, respetando rigurosamente las **15 entidades identificadas** que soportan los 8 procesos transaccionales del sistema, sin añadir ni omitir ninguna.

---

## 1. Diagrama ER en Sintaxis Mermaid

```mermaid
erDiagram
    %% =========================================================
    %% RELACIONES 1 A 1 (ONE-TO-ONE)
    %% =========================================================
    PROFESIONAL ||--|| POLITICA_CANCELACION : "fija_politica_propia (1:1)"
    USUARIO ||--o| PROFESIONAL : "perfil_profesional (1:1)"
    USUARIO ||--o| CLIENTE : "cuenta_cliente (1:1)"

    %% =========================================================
    %% RELACIONES 1 A MUCHOS (ONE-TO-MANY)
    %% =========================================================
    ROL ||--o{ USUARIO : "asigna_rol (1:N)"
    
    SEDE ||--o{ PROFESIONAL : "adscribe (1:N)"
    SEDE ||--o{ CITA : "alberga (1:N)"
    SEDE ||--o{ LISTA_ESPERA : "concentra_cola (1:N)"
    
    PROFESIONAL ||--o{ PROFESIONAL_SERVICIO : "habilita (1:N)"
    SERVICIO ||--o{ PROFESIONAL_SERVICIO : "es_ofrecido_en (1:N)"
    
    PROFESIONAL ||--o{ JORNADA_LABORAL : "establece_horario (1:N)"
    PROFESIONAL ||--o{ BLOQUEO_AGENDA : "registra_bloqueo (1:N)"
    
    PROFESIONAL ||--o{ CITA : "atiende_turno (1:N)"
    CLIENTE ||--o{ CITA : "reserva_turno (1:N)"
    SERVICIO ||--o{ CITA : "se_presta_en (1:N)"
    POLITICA_CANCELACION ||--o{ CITA : "rige_penalizacion (1:N)"
    
    CITA ||--o{ PAGO : "genera_transaccion (1:N)"
    
    CLIENTE ||--o{ LISTA_ESPERA : "se_anota_en (1:N)"
    PROFESIONAL ||--o{ LISTA_ESPERA : "gestiona_espera (1:N)"
    SERVICIO ||--o{ LISTA_ESPERA : "es_solicitado_en (1:N)"
    
    USUARIO ||--o{ AUDITORIA : "produce_evento (1:N)"
    USUARIO ||--o{ NOTIFICACION : "recibe_alerta (1:N)"
    CITA ||--o{ NOTIFICACION : "desencadena_alerta (1:N)"

    %% =========================================================
    %% DEFINICIÓN DE ENTIDADES Y ATRIBUTOS
    %% =========================================================

    ROL {
        entero id PK
        texto nombre
        texto descripcion
    }

    USUARIO {
        entero id PK
        entero rol_id FK
        texto correo_electronico
        texto password_hash
        booleano activo
        fecha fecha_registro
        hora hora_registro
    }

    SEDE {
        entero id PK
        texto nombre
        texto direccion
        texto ciudad
        texto telefono_contacto
        booleano activo
    }

    PROFESIONAL {
        entero id PK
        entero usuario_id FK
        entero sede_id FK
        texto nombre
        texto apellido
        texto especialidad
        texto telefono
        entero duracion_intervalo_minutos
        entero tiempo_descanso_minutos
        booleano activo
    }

    CLIENTE {
        entero id PK
        entero usuario_id FK
        texto nombre
        texto apellido
        texto correo_electronico
        texto telefono
        entero total_citas
        entero total_inasistencias
        decimal tasa_ausentismo
        booleano alto_riesgo_ausentismo
    }

    SERVICIO {
        entero id PK
        texto nombre
        texto descripcion
        entero duracion_minutos
        decimal precio_base
        decimal porcentaje_sena_base
        booleano activo
    }

    PROFESIONAL_SERVICIO {
        entero id PK
        entero profesional_id FK
        entero servicio_id FK
        decimal precio_especialista
        entero duracion_especialista_minutos
        booleano activo
    }

    JORNADA_LABORAL {
        entero id PK
        entero profesional_id FK
        entero dia_semana
        hora hora_inicio
        hora hora_fin
        hora hora_inicio_descanso
        hora hora_fin_descanso
        booleano activo
    }

    BLOQUEO_AGENDA {
        entero id PK
        entero profesional_id FK
        fecha fecha_inicio
        hora hora_inicio
        fecha fecha_fin
        hora hora_fin
        texto motivo
        booleano activo
    }

    POLITICA_CANCELACION {
        entero id PK
        entero profesional_id FK
        texto nombre
        entero horas_anticipacion_minima
        decimal porcentaje_penalizacion
        entero umbral_inasistencias_alto_riesgo
        decimal porcentaje_sena_alto_riesgo
        booleano activo
    }

    CITA {
        entero id PK
        entero sede_id FK
        entero cliente_id FK
        entero profesional_id FK
        entero servicio_id FK
        entero politica_id FK
        fecha fecha
        hora hora_inicio
        hora hora_fin
        texto estado
        decimal monto_total
        decimal monto_sena_requerido
        fecha fecha_expiracion_reserva
        hora hora_expiracion_reserva
        texto motivo_cancelacion
        fecha fecha_cancelacion
        hora hora_cancelacion
        texto observaciones
    }

    PAGO {
        entero id PK
        entero cita_id FK
        decimal monto
        texto tipo_pago
        texto metodo_pago
        texto referencia_pasarela
        texto estado_pago
        texto codigo_comprobante
        fecha fecha_pago
        hora hora_pago
    }

    LISTA_ESPERA {
        entero id PK
        entero sede_id FK
        entero cliente_id FK
        entero profesional_id FK
        entero servicio_id FK
        fecha fecha_solicitada
        texto franja_horaria_preferida
        texto estado
        fecha fecha_registro
        hora hora_registro
        fecha fecha_limite_respuesta
        hora hora_limite_respuesta
    }

    AUDITORIA {
        entero id PK
        entero usuario_id FK
        texto accion
        texto tabla_afectada
        entero registro_id
        texto resultado
        texto detalle
        texto direccion_ip
        fecha fecha_evento
        hora hora_evento
    }

    NOTIFICACION {
        entero id PK
        entero usuario_id FK
        entero cita_id FK
        texto canal
        texto tipo_evento
        texto destinatario
        texto mensaje
        texto estado_envio
        fecha fecha_envio
        hora hora_envio
    }
```

---

## 2. Desglose y Justificación de Cardinalidades

A continuación se resume la clasificación formal de las relaciones representadas en el diagrama según la semántica del negocio:

### 2.1. Relaciones 1 a 1 (1:1)

| Origen | Destino | Notación | Explicación / Regla de Negocio |
| :--- | :--- | :---: | :--- |
| `PROFESIONAL` | `POLITICA_CANCELACION` | `||--||` | **1:1 Estricto.** Cada profesional fija obligatoriamente su propia y única política de cancelación y penalización. |
| `USUARIO` | `PROFESIONAL` | `||--o|` | **1:1 Exclusivo.** Un usuario con rol `'profesional'` tiene asociado exactamente un perfil profesional. Un profesional está ligado unívocamente a una cuenta. |
| `USUARIO` | `CLIENTE` | `||--o|` | **1:1 Opcional.** Un usuario con rol `'cliente'` tiene un perfil de cliente. Un cliente puede o no tener cuenta (`usuario_id` es opcional para permitir reservas como invitado). |

---

### 2.2. Relaciones 1 a Muchos (1:N)

| Origen (1) | Destino (N) | Notación | Explicación / Regla de Negocio |
| :--- | :--- | :---: | :--- |
| `ROL` | `USUARIO` | `||--o{` | Un rol agrupa a muchos usuarios; cada usuario tiene un único rol asignado (RBAC). |
| `SEDE` | `PROFESIONAL` | `||--o{` | Una sede física alberga a varios profesionales; cada profesional pertenece a una sede base. |
| `SEDE` | `CITA` | `||--o{` | En una sede se ejecutan muchas citas presenciales; cada cita presencial ocurre en una sede. |
| `SEDE` | `LISTA_ESPERA` | `||--o{` | Una sede concentra solicitudes de espera para cupos de su ubicación física. |
| `PROFESIONAL` | `PROFESIONAL_SERVICIO` | `||--o{` | Un profesional habilita muchos servicios dentro de su oferta (resuelve N:M). |
| `SERVICIO` | `PROFESIONAL_SERVICIO` | `||--o{` | Un servicio es ofrecido por múltiples profesionales en la clínica (resuelve N:M). |
| `PROFESIONAL` | `JORNADA_LABORAL` | `||--o{` | Un profesional define múltiples jornadas semanales (días, horarios y descansos). |
| `PROFESIONAL` | `BLOQUEO_AGENDA` | `||--o{` | Un profesional registra múltiples bloqueos excepcionales (vacaciones, feriados). |
| `PROFESIONAL` | `CITA` | `||--o{` | Un profesional atiende múltiples turnos individuales (estrictamente 1 a 1 en cada horario). |
| `CLIENTE` | `CITA` | `||--o{` | Un cliente puede agendar múltiples citas en el historial del sistema. |
| `SERVICIO` | `CITA` | `||--o{` | Un servicio es prestado en múltiples citas; cada cita corresponde a un servicio. |
| `POLITICA_CANCELACION` | `CITA` | `||--o{` | La política del profesional rige todas las citas agendadas con dicho especialista. |
| `CITA` | `PAGO` | `||--o{` | Una cita puede tener múltiples movimientos financieros (seña, saldo, reembolso automático). |
| `CLIENTE` | `LISTA_ESPERA` | `||--o{` | Un cliente puede anotarse en lista de espera para varias fechas/turnos saturados. |
| `PROFESIONAL` | `LISTA_ESPERA` | `||--o{` | Un profesional tiene una cola ordenada (FIFO) de solicitudes en espera. |
| `SERVICIO` | `LISTA_ESPERA` | `||--o{` | Un servicio específico es solicitado por múltiples clientes en lista de espera. |
| `USUARIO` | `AUDITORIA` | `||--o{` | Un usuario genera múltiples registros inmutables en la bitácora de auditoría. |
| `USUARIO` | `NOTIFICACION` | `||--o{` | Un usuario registrado recibe múltiples alertas a lo largo del tiempo. |
| `CITA` | `NOTIFICACION` | `||--o{` | Una cita desencadena avisos de confirmación, recordatorios y notificaciones de reembolso. |

---

## 3. Cobertura de los 8 Procesos Transaccionales

Cada una de las **15 entidades** modeladas en este diagrama participa activamente en el soporte de los 8 procesos del sistema:

* **P1: Configuración de Horarios y Disponibilidad:** `PROFESIONAL`, `JORNADA_LABORAL`, `BLOQUEO_AGENDA`, `SEDE`.
* **P2: Catálogo de Servicios y Tarifas:** `SERVICIO`, `PROFESIONAL_SERVICIO`, `PROFESIONAL`.
* **P3: Agendamiento y Registro de Cita:** `CLIENTE`, `PROFESIONAL`, `SERVICIO`, `SEDE`, `POLITICA_CANCELACION`, `CITA`.
* **P4: Procesamiento de Pago y Garantía:** `CITA`, `PAGO`.
* **P5: Confirmación y Registro de Asistencia (Check-in):** `CITA`, `CLIENTE`, `PROFESIONAL`.
* **P6: Reprogramación y Cancelación de Citas:** `CITA`, `POLITICA_CANCELACION`, `PAGO` *(reembolsos automáticos)*.
* **P7: Reasignación y Lista de Espera:** `LISTA_ESPERA`, `CLIENTE`, `PROFESIONAL`, `SERVICIO`, `SEDE`, `CITA`.
* **P8: Reglas de Cobro Dinámico y Ausentismo:** `POLITICA_CANCELACION`, `CLIENTE`, `PROFESIONAL`.
* **Procesos Transversales:** `ROL`, `USUARIO` (Autenticación y RBAC), `AUDITORIA` (Trazabilidad RNF-08) y `NOTIFICACION` (Alertas salientes).
