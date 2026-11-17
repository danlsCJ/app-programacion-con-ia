# 

# 

# 

# **Documento de Requisitos No Funcionales y Ciberseguridad**

## **1\. Requisitos No Funcionales (RNF)**

**Descripción:** Define los atributos de calidad, rendimiento, usabilidad y mantenibilidad que garantizan un correcto funcionamiento de la plataforma SaaS \[cite: 1, 2\].

| ID | Categoría | Requisito No Funcional | Criterio de Verificación   |
| :---- | :---- | :---- | :---- |
| RNF-01 | Rendimiento | Las operaciones transaccionales comunes (consulta de disponibilidad, bloqueo temporario y confirmación) deberán responder en un tiempo máximo de 2.5 segundos bajo condiciones de prueba estándar \[cite: 2\]. | Pruebas de latencia en la API con tiempos de respuesta menores o iguales a 2.5s. |
| RNF-02 | Usabilidad | El sistema debe mostrar mensajes de error descriptivos y amigables ante fallas de validación (ej. formato de correo o conflicto de horario), evitando códigos técnicos crudos \[cite: 2\]. | Verificación visual de la interfaz mostrando retroalimentación en lenguaje claro al usuario \[cite: 2\]. |
| RNF-03 | Integridad | El sistema debe garantizar transaccionalidad (ACID) en la base de datos para evitar doble reserva (double-booking) ante peticiones concurrentes simultáneas sobre el mismo slot \[cite: 1\]. | Prueba de concurrencia simulando dos reservas simultáneas exactas; solo una debe ser procesada con éxito. |
| RNF-04 | Compatibilidad | La aplicación web/móvil debe ser completamente responsiva y compatible con las versiones recientes de Google Chrome, Mozilla Firefox, Safari y Microsoft Edge \[cite: 2\]. | Pruebas de renderizado y funcionalidad en distintos navegadores y resoluciones \[cite: 2\]. |
| RNF-05 | Mantenibilidad | El código del frontend y backend debe estar modularizado, documentado y separado por capas de responsabilidad para facilitar el soporte continuo durante el Vibe Coding \[cite: 1, 2\]. | Inspección de arquitectura de software y separación clara de módulos. |

## **2\. Requisitos de Ciberseguridad**

### **A. Autenticación y Almacenamiento Seguro**

**RNF-06:** El sistema debe autenticar a los usuarios mediante credenciales válidas (correo y contraseña o tokens de sesión) \[cite: 2\]. Las contraseñas en la base de datos deben ser protegidas mediante algoritmos de hashing seguro (como Bcrypt o Argon2) con salting, prohibiendo el almacenamiento en texto plano \[cite: 2\].

### **B. Autorización Controlada por Roles (RBAC)**

**RNF-07:** El sistema debe verificar en el servidor (backend) los permisos asociados al rol del usuario antes de ejecutar cualquier transacción o consulta de datos, garantizando que el ocultamiento de botones en la interfaz no sea la única barrera de seguridad \[cite: 2\].

| Operación / Proceso | Cliente Final | Profesional / Especialista | Administrador / Recepción   |
| :---- | :---- | :---- | :---- |
| Consultar disponibilidad de turnos | Sí | Sí | Sí |
| Agendar cita y realizar pago de seña | Sí | Sí | Sí |
| Configurar horarios y días de atención | No | Sí | Sí |
| Gestionar catálogo de servicios y precios | No | Sí | Sí |
| Registrar asistencia / Check-in / No-Show | No | Sí | Sí |
| Configurar reglas de cobro dinámico y penalizaciones | No | Sí | Sí |
| Consultar registros de auditoría del sistema | No | No | Sí |

### **C. Registro de Eventos y Auditoría**

**RNF-08:** El sistema debe registrar de manera inmutable las acciones relevantes (creación de cita, cancelación, modificación de horarios, transacciones de pago, cambios de roles) en un registro de auditoría (logs) \[cite: 2\]. Cada registro contendrá: timestamp, ID de usuario, tipo de operación, resultado e ID del recurso afectado, omitiendo contraseñas o datos bancarios sensibles \[cite: 2\].

