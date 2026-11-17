# Documento de Infraestructura y Base de Datos

**Proyecto:** Sistema SaaS de Gestión de Agendas, Citas y Pagos  
**Modalidad de desarrollo:** Vibe Coding — Proyecto Final  
**Fecha de elaboración:** Noviembre 2026  
**Rol:** Arquitecto de Soluciones de Infraestructura TI y Especialista en Bases de Datos

---

## 1. Requisitos Tecnológicos

Esta sección identifica las necesidades de hardware y software derivadas del análisis de la problemática, los procesos transaccionales y los atributos de calidad definidos en los documentos de requisitos.

### 1.1 Requisitos de Hardware (Mínimos para Fase de Proyecto)

| Componente | Requisito Mínimo | Justificación |
|:-----------|:-----------------|:--------------|
| CPU | 2 vCPU | Procesamiento de peticiones concurrentes al motor web y al motor de tareas programadas (background workers) |
| RAM | 2 GB | Ejecución simultánea del servidor web (Nginx), runtime de backend, motor de base de datos y cola de tareas |
| Almacenamiento | 20 GB SSD mínimo | Sistema operativo (~5 GB), runtime (~2 GB), base de datos de proyecto (~3 GB) y espacio para logs de auditoría (RNF-08) |
| Red | Ancho de banda estable, baja latencia | Respuesta de API ≤ 2.5 s bajo carga estándar (RNF-01); webhooks de pasarela de pago (RF-10) |

> [!NOTE]
> Los requisitos de hardware descritos corresponden al alcance del proyecto académico. Un entorno de producción real con múltiples sedes y profesionales concurrentes requeriría al menos 4 vCPU / 4 GB RAM más réplicas de base de datos.

### 1.2 Requisitos de Software

| Categoría | Componente | Función en el Sistema |
|:----------|:-----------|:----------------------|
| Sistema Operativo | Ubuntu 22.04 LTS | Base estable, amplio soporte de paquetes, parches de seguridad activos |
| Servidor Web / Proxy Inverso | Nginx | Enrutamiento de peticiones HTTP al backend, terminación de SSL/TLS, archivos estáticos |
| Lenguaje de Backend | Node.js (LTS) o Python 3.11+ | Lógica de negocio, API REST, manejo de concurrencia y webhooks de pago |
| Framework de Backend | Express.js / NestJS (Node) o FastAPI / Django REST (Python) | Separación por capas de responsabilidad (RNF-05); validaciones de datos (RF-08) |
| Base de Datos Principal | PostgreSQL | Transaccionalidad ACID para evitar *double-booking* (RNF-03) |
| Motor de Cola de Tareas | BullMQ (Node) o Celery (Python) | Recordatorios automáticos, liberación de pre-reservas expiradas (RF-11), reasignación de lista de espera (RF-17) |
| Almacenamiento de Cola | Redis | Backend en memoria para cola de tareas y bloqueos temporales (RF-07) |
| Hashing de Contraseñas | Bcrypt o Argon2 | Almacenamiento seguro de credenciales (RNF-06) |
| Autenticación | JWT (JSON Web Tokens) | Sesiones sin estado; validación de rol en backend (RNF-07) |
| Pasarela de Pagos | Stripe Sandbox o MercadoPago Sandbox | Procesamiento de señas y garantías de reserva (RF-09, RF-10) |
| Canal de Notificaciones | SMTP (correo) como canal primario | Alertas de confirmación, recordatorios y notificaciones de lista de espera (RF-17) |

### 1.3 Requisitos de Red y Seguridad

| Requisito | Descripción | Referencia |
|:----------|:------------|:-----------|
| Puertos expuestos | 22 (SSH administración), 80 (HTTP), 443 (HTTPS recomendado en producción) | RNF-06, RNF-07 |
| Firewall / Security Group | Reglas de entrada restrictivas; solo los puertos listados habilitados al exterior | RNF-07 |
| Control de acceso por roles (RBAC) | Verificación en backend antes de cada transacción, independiente de la interfaz | RNF-07 |
| Registro de auditoría | Log inmutable con timestamp, ID de usuario, operación, resultado e ID de recurso | RNF-08 |
| Cifrado de datos en tránsito | HTTPS/TLS para toda comunicación cliente-servidor y webhooks de pago | RNF-06 |

---

## 2. Matriz Comparativa de Proveedores de Infraestructura

> [!IMPORTANT]
> La siguiente matriz fue elaborada en la Actividad 1.1 del proyecto y se reproduce aquí sin modificaciones. Los costos indicados son **aproximados** y pueden variar según región, facturación por horas y promociones vigentes al momento de la contratación. No se tomaron de estimaciones propias; corresponden a los valores relevados por el equipo en la etapa de análisis.

| Criterio | AWS EC2 t3.small | DigitalOcean Droplet | Hostinger VPS |
|:---------|:-----------------|:---------------------|:--------------|
| **CPU** | 2 vCPU | 2 vCPU | 2 vCPU |
| **RAM** | 2 GB | 2 GB | 2 GB |
| **Almacenamiento** | 20 GB SSD EBS gp3 | 50 GB SSD | 100 GB NVMe |
| **Sistema Operativo** | Ubuntu 22.04 | Ubuntu 22.04 | Ubuntu 22.04 |
| **Costo aprox. mensual** | \$15 – \$17 | \$12 | \$8 – \$10 |
| **Escalabilidad** | Alta — Auto Scaling y cambio de tipo de instancia sin migrar | Media — resize de Droplet | Media — cambio de plan |
| **Servidor web usado** | Nginx | Nginx | Nginx |
| **Infraestructura elegida** | ✅ **SÍ, elegida para el proyecto** | ❌ No | ❌ No |

### 2.1 Análisis de Costos

| Proveedor | Costo Mensual Aprox. | Costo Anual Aprox. | Observaciones |
|:----------|:---------------------|:-------------------|:--------------|
| AWS EC2 t3.small | \$15 – \$17 | \$180 – \$204 | Incluye 750 h/mes gratuitas durante el primer año para nuevas cuentas (Free Tier verificado) |
| DigitalOcean Droplet | \$12 | \$144 | Sin Free Tier de cómputo; ofrece crédito inicial de cortesía para nuevos usuarios |
| Hostinger VPS | \$8 – \$10 | \$96 – \$120 | Precio más bajo, pero con soporte técnico y SLA menos documentados para entornos de producción |

> [!NOTE]
> Los costos de AWS no incluyen transferencia de datos saliente (egress), que se factura por GB consumido por encima del umbral gratuito. Para el volumen esperado de un proyecto académico, este costo adicional se estima marginal. Se recomienda activar alertas de facturación en AWS Billing para control del gasto.

---

## 3. Selección del Modelo y Motor de Base de Datos

### 3.1 Comparación: Base de Datos Relacional vs. No Relacional

| Dimensión | Base de Datos Relacional (SQL) | Base de Datos No Relacional (NoSQL) |
|:----------|:-------------------------------|:-------------------------------------|
| **Modelo de datos** | Tablas con esquema fijo, relaciones definidas por claves foráneas | Documentos, grafos o pares clave-valor sin esquema rígido |
| **Transaccionalidad ACID** | ✅ Garantizada nativamente (cumple RNF-03) | ⚠️ Variable; algunos motores (MongoDB 4.0+) ofrecen transacciones multi-documento con mayor complejidad |
| **Concurrencia y bloqueos** | Mecanismos maduros de control de concurrencia (MVCC en PostgreSQL); prevención nativa de *double-booking* | Requiere lógica de aplicación adicional para garantizar exclusión mutua en reservas simultáneas |
| **Integridad referencial** | Claves foráneas y restricciones declarativas garantizan consistencia | La integridad debe ser gestionada por la aplicación |
| **Consultas complejas** | SQL con JOINs, subconsultas, vistas y funciones de ventana; ideal para reportes de ausentismo y auditoría | Consultas de agregación complejas requieren pipelines adicionales |
| **Esquema del dominio** | Altamente estructurado: Usuarios, Roles, Citas, Pagos, Servicios, Horarios, Lista de Espera, Auditoría | Podría beneficiar a datos no estructurados (ej. preferencias libres), ausentes en este dominio |
| **Escalabilidad horizontal** | Vertical nativa; horizontal posible con réplicas de lectura y sharding (mayor complejidad operativa) | Escala horizontalmente de forma más directa; ventajoso en sistemas con millones de registros no relacionados |
| **Madurez y soporte** | Alta; tecnología de décadas con amplia documentación y comunidad | Varía según motor; en general menor madurez para dominios transaccionales críticos |
| **Adecuación al proyecto** | ✅ **Alta** — El dominio de reservas y pagos exige relaciones, integridad y transacciones ACID | ❌ **Baja** — La naturaleza relacional del problema no aprovecha las ventajas del modelo documental |

**Conclusión de la comparación:** El dominio del problema es intrínsecamente relacional. Las entidades del sistema (Profesional, Servicio, Cita, Pago, Cliente, Lista de Espera, Log de Auditoría) están fuertemente interrelacionadas y requieren integridad referencial y transacciones ACID para garantizar la no-duplicación de reservas (RNF-03). Una base de datos NoSQL añadiría complejidad sin aportar ventajas en este caso de uso específico.

### 3.2 Motor de Base de Datos Recomendado: PostgreSQL

**Motor seleccionado:** PostgreSQL (versión estable LTS disponible en repositorios de Ubuntu 22.04)

| Criterio de Selección | Evaluación |
|:----------------------|:-----------|
| **Cumplimiento de RNF-03 (ACID)** | ✅ PostgreSQL implementa MVCC (Multiversion Concurrency Control), lo que previene *double-booking* sin bloqueos agresivos |
| **Soporte de tipos de datos** | ✅ Tipos nativos para UUID (claves primarias seguras), TIMESTAMPTZ (zonas horarias — requerido por el análisis), JSONB (configuración flexible de políticas), ENUM (estados de cita) |
| **Compatibilidad con backend** | ✅ Drivers maduros y ORMs disponibles para Node.js (Prisma, TypeORM, Knex) y Python (SQLAlchemy, Django ORM) |
| **Instalación en Ubuntu 22.04** | ✅ Disponible en repositorios oficiales sin costo adicional de licencia |
| **Funciones avanzadas relevantes** | ✅ Row-Level Locking para bloqueos temporales de slots (RF-07), Triggers para auditoría automática (RNF-08), Particionamiento para logs históricos |
| **Costo de licencia** | ✅ Open Source — sin costo adicional sobre la infraestructura seleccionada |
| **Compatibilidad con AWS** | ✅ Se instala directamente en la instancia EC2 (sin costo de RDS); alternativa gestionada disponible como Amazon RDS for PostgreSQL si se requiere en fases futuras |

> [!TIP]
> Para el alcance del proyecto académico, se recomienda instalar PostgreSQL directamente en la instancia EC2 para mantener el control total y evitar costos adicionales de Amazon RDS. En una evolución a producción real, migrar a RDS for PostgreSQL permitiría backups automáticos, failover y réplicas de lectura gestionadas.

---

## 4. Infraestructura Seleccionada

**Proveedor:** Amazon Web Services (AWS)  
**Instancia:** EC2 t3.small  
**Región recomendada:** us-east-1 (Norte de Virginia) — menor latencia hacia Latinoamérica dentro de AWS

### 4.1 Especificaciones de la Instancia Seleccionada

| Componente | Especificación |
|:-----------|:---------------|
| Tipo de instancia | EC2 t3.small |
| vCPU | 2 |
| RAM | 2 GB |
| Almacenamiento | 20 GB SSD EBS gp3 |
| Sistema Operativo | Ubuntu 22.04 LTS |
| Servidor Web | Nginx (proxy inverso hacia backend) |
| Costo mensual aprox. | \$15 – \$17 USD |

### 4.2 Arquitectura de Componentes en la Instancia

```
[ Cliente Web / Móvil ]
         │  HTTPS (Puerto 443) / HTTP (Puerto 80)
         ▼
[ Nginx — Proxy Inverso ]
         │  Redirige al proceso backend local
         ▼
[ Backend API REST ]
(Node.js + Express/NestJS  ó  Python + FastAPI)
         │                      │
         ▼                      ▼
[ PostgreSQL ]           [ Redis ]
  (Base de datos)       (Cola de tareas BullMQ/Celery
                         + bloqueos temporales de slots)
         │
         ▼
[ Motor de Tareas Programadas ]
(Workers: recordatorios, liberación de pre-reservas,
 notificaciones de lista de espera, auditoría)
```

> [!NOTE]
> El diagrama de texto representa la topología lógica de componentes dentro de la única instancia EC2. Todos los procesos corren en la misma máquina virtual para el alcance del proyecto académico.

### 4.3 Configuración de Seguridad (Security Group)

| Regla | Protocolo | Puerto | Origen | Propósito |
|:------|:----------|:-------|:-------|:----------|
| Entrada SSH | TCP | 22 | IP del equipo de desarrollo (restringido) | Administración remota segura |
| Entrada HTTP | TCP | 80 | 0.0.0.0/0 | Acceso público a la aplicación web |
| Entrada HTTPS | TCP | 443 | 0.0.0.0/0 | Acceso seguro (recomendado para producción) |
| Salida | Todos | Todos | 0.0.0.0/0 | Webhooks de pasarela de pago, SMTP de notificaciones |

> [!CAUTION]
> El puerto 22 (SSH) debe restringirse a la dirección IP del equipo de desarrollo o administración. Dejarlo abierto a 0.0.0.0/0 expone la instancia a ataques de fuerza bruta.

---

## 5. Justificación Técnica y Económica

### 5.1 Justificación de la Elección de AWS EC2 t3.small

#### ✅ Ventajas

| Dimensión | Detalle |
|:----------|:--------|
| **Escalabilidad** | Es el diferenciador más importante respecto a los competidores analizados. AWS permite cambiar el tipo de instancia (ej. t3.small → t3.medium) sin migrar datos, y habilitar Auto Scaling Groups si el proyecto evoluciona a producción real. DigitalOcean y Hostinger ofrecen escalabilidad media condicionada al plan contratado. |
| **Compatibilidad de Stack** | EC2 con Ubuntu 22.04 es compatible con PostgreSQL, Node.js, Python, Redis, Nginx y cualquier herramienta de DevOps (GitHub Actions CI/CD, Docker si se requiere). No hay restricciones de runtime impuestas por el proveedor. |
| **Control total del servidor** | A diferencia de plataformas PaaS (ej. Railway, Render, Heroku), la instancia EC2 ofrece acceso root completo, lo que permite configurar Security Groups, ajustar parámetros del kernel, instalar extensiones de PostgreSQL (ej. `pgcrypto` para cifrado) y personalizar Nginx. |
| **Ecosistema de servicios complementarios** | AWS ofrece servicios que pueden integrarse progresivamente: SES (Simple Email Service) para notificaciones de correo, S3 para almacenamiento de comprobantes, CloudWatch para monitoreo de la instancia. Estos servicios tienen niveles gratuitos que pueden aprovecharse durante el desarrollo. |
| **Free Tier disponible** | AWS ofrece 750 horas/mes de EC2 t3.micro gratuitas durante 12 meses para nuevas cuentas (dato verificado en documentación oficial de AWS Free Tier). La instancia t3.small no es elegible para Free Tier completo, pero el primer año de cuenta nueva reduce costos operativos. |
| **Reputación y SLA documentado** | AWS publica SLA con disponibilidad mensual garantizada del 99.99% para instancias EC2 en regiones de múltiples zonas de disponibilidad. Este nivel de documentación formal es superior al disponible públicamente para Hostinger VPS. |

#### ⚠️ Limitaciones y Consideraciones

| Limitación | Detalle |
|:-----------|:--------|
| **Costo más alto entre las alternativas analizadas** | \$15–\$17/mes vs \$8–\$10 de Hostinger. La diferencia anual estimada es de \$60–\$84. Esta diferencia se justifica por la escalabilidad y el ecosistema, pero debe considerarse en el presupuesto del proyecto. |
| **Almacenamiento más limitado** | 20 GB EBS gp3 frente a los 50 GB de DigitalOcean y los 100 GB de Hostinger. Para el volumen de datos del proyecto académico es suficiente; en producción se ampliaría el volumen EBS sin reiniciar la instancia. |
| **Curva de aprendizaje de la consola AWS** | La consola de administración de AWS es más compleja que la de DigitalOcean o Hostinger. Para equipos sin experiencia previa, esto puede representar horas adicionales de configuración inicial. |
| **Facturación por uso** | A diferencia de precios fijos mensuales, AWS factura por horas de uso y tráfico de datos saliente. Se recomienda configurar alertas de presupuesto en AWS Billing para evitar sorpresas. |

### 5.2 Justificación de PostgreSQL como Motor de Base de Datos

| Requisito del Proyecto | Cómo lo Satisface PostgreSQL |
|:-----------------------|:-----------------------------|
| RNF-03 — Prevención de *double-booking* concurrente | MVCC y `SELECT FOR UPDATE` garantizan que dos reservas simultáneas sobre el mismo slot resulten en solo una confirmación exitosa |
| RF-07 — Bloqueo temporal de 10 minutos para pre-reservas | Row-level locks con timeout configurable; complementado por TTL en Redis para la cola de expiración |
| RNF-08 — Registro de auditoría inmutable | Triggers en PostgreSQL pueden escribir automáticamente en tabla de auditoría ante cualquier INSERT/UPDATE/DELETE sobre citas, pagos o roles |
| RF-13 — Historial acumulado de ausentismo | Consultas SQL de agregación sobre la tabla de citas filtradas por estado "No-Show"; sin procesamiento en aplicación |
| RF-19 — Cobro dinámico según historial | Función de base de datos o vista materializada que calcula el porcentaje de seña requerido por cliente en tiempo de reserva |
| Zonas horarias (mencionado en el análisis) | Tipo `TIMESTAMPTZ` almacena timestamps con zona horaria; PostgreSQL realiza la conversión automáticamente |

### 5.3 Resumen Económico

| Concepto | Costo Mensual Aprox. | Costo Anual Aprox. | Tipo de Dato |
|:---------|:---------------------|:-------------------|:-------------|
| AWS EC2 t3.small (cómputo) | \$15 – \$17 | \$180 – \$204 | Aproximado (relevado por el equipo) |
| PostgreSQL en instancia EC2 | \$0 (open source, incluido en el cómputo) | \$0 | Verificado |
| Redis en instancia EC2 | \$0 (open source, incluido en el cómputo) | \$0 | Verificado |
| Pasarela de pagos (Sandbox) | \$0 (entorno de pruebas) | \$0 | Verificado — Stripe y MercadoPago ofrecen sandbox gratuito |
| SMTP de notificaciones (AWS SES) | \$0 (Free Tier: 62,000 emails/mes desde EC2) | \$0 | Verificado — aplicable si el envío se origina desde la instancia EC2 |
| **Total estimado del proyecto** | **\$15 – \$17** | **\$180 – \$204** | Estimado |

> [!IMPORTANT]
> Los costos de sandbox de pasarelas de pago y el Free Tier de AWS SES son **\$0 verificados** solo en entorno de desarrollo/pruebas. Un paso a producción real implicaría costos de transacción de la pasarela de pagos (ej. porcentaje por transacción procesada) que dependen del proveedor y el volumen de operaciones, y que están fuera del alcance de este documento de infraestructura.

---

## 6. Decisiones de Configuración Resueltas

Las siguientes decisiones fueron confirmadas por el equipo del proyecto y cierran el alcance del presente documento.

| # | Decisión | Resolución |
|:--|:---------|:-----------|
| 1 | **Canal de notificaciones** | **Solo SMTP por correo electrónico.** Las notificaciones de confirmación, recordatorio y cancelación de cita se enviarán por SMTP con pasarela sandbox. WhatsApp Business API queda excluido de esta entrega por requerir aprobación de Meta, tener costo adicional y estar fuera del alcance del laboratorio. Queda documentado como mejora futura. |
| 2 | **Dominio y HTTPS** | **Sin dominio propio en esta entrega.** El laboratorio opera con la IP pública de la instancia EC2 y HTTP en puerto 80. El puerto 443 queda reservado en el Security Group pero sin uso activo. La configuración de HTTPS con Let's Encrypt y dominio propio queda documentada como paso obligatorio antes de cualquier pase a producción real. |
| 3 | **Estrategia de backups** | **`pg_dump` programado con cron, con almacenamiento en S3, como método principal.** Se elige por su menor costo, menor peso y la capacidad de restaurar por tablas o por fecha. Los Snapshots EBS quedan como opción complementaria, no principal, dado que respaldan el disco completo y resultan más costosos para el alcance académico del proyecto. |

---

*Documento elaborado como parte del proyecto final de desarrollo mediante Vibe Coding. Los precios marcados como "aproximados" corresponden a los valores relevados por el equipo en la Actividad 1.1 y pueden variar. Los datos marcados como "verificados" corresponden a información publicada en la documentación oficial de los proveedores.*
