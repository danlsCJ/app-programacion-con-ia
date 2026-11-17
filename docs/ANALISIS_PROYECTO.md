# 

# 

# **Análisis del Proyecto**

## **1\. Descripción de la problemática**

**Información original del documento:**  
Profesionales independientes o centros con múltiples profesionales dedican horas diarias a coordinar citas de forma manual o centralizada a través de recepción mediante llamadas o agendas físicas/digitales compartidas. Esto implica atender redes sociales, revisar calendarios personales, confirmar horarios y enviar recordatorios manualmente uno por uno.  
La atención manual provoca interrupciones constantes en el trabajo productivo del profesional, fomenta el cruce accidental de horarios, genera una alta tasa de inasistencias de clientes y desacuerdos entre el personal sobre su disponibilidad, lo que deriva en pérdidas económicas y deterioro de la reputación comercial.

## **2\. Objetivo de la solución**

**Información original del documento:**  
Desarrollar un sistema SaaS liviano en la nube con un backend estructurado para la gestión de concurrencia y zonas horarias en la base de datos. Integrará un sistema de pago y un motor de tareas programadas acoplado a proveedores de correo/mensajería para automatizar el ciclo de comunicación y confirmación con el cliente.  
*Propuesta de la IA (Ampliación del objetivo):* La solución debe garantizar un flujo sin fricción donde el cliente final pueda agendar mediante un enlace único directo y el sistema maneje automáticamente los recordatorios, la optimización de huecos de la agenda y la prevención de sobre-reservas no controladas.

## **3\. Actores involucrados**

*Propuesta de la IA (Deducción a partir de los requisitos del SaaS):*

> * **Cliente Final:** Persona que solicita, agenda, paga, reprograma o cancela citas a través de la interfaz web/móvil usando un enlace único. Su principal responsabilidad es confirmar asistencia y realizar depósitos/garantías de reserva.  
> * **Profesional Independiente / Especialista:** Usuario del sistema que brinda el servicio. Define sus horarios de atención, servicios ofrecidos, duración de turnos, reglas de cancelación y atiende la agenda optimizada.  
> * **Administrador de Recepción / Centro de Atención:** Gestiona múltiples profesionales dentro de una misma sede o clínica. Responsable de la asignación manual de turnos en casos excepcionales y supervisión global del calendario.  
> * **Administrador del Sistema SaaS:** Encargado de la gestión de la plataforma, configuración de integraciones (pasarelas de pago, canales de mensajería/mail) y métricas globales.  
> * **Motor de Tareas Programadas / Sistema Background (Actor del Sistema):** Ejecuta el envío de alertas, reasignación de citas, optimización de huecos y ejecución de modelos de predicción de inasistencias.

## **4\. Procesos identificados**

**Lista de los 8 procesos definidos originalmente en el documento:** \[cite: 1\]

> 1. Autenticación y validación de usuarios \[cite: 1\].  
> 2. Optimización y compactación automática de huecos en la agenda \[cite: 1\].  
> 3. Sincronización en tiempo real de la disponibilidad de turnos \[cite: 1\].  
> 4. Registrar y validar eventos mediante una predicción del riesgo de ausentismo por machine learning \[cite: 1\].  
> 5. Emisión de notificaciones y alertas en tiempo real guiadas por eventos \[cite: 1\].  
> 6. Reasignación inteligente de citas ante cancelaciones \[cite: 1\].  
> 7. Ajuste dinámico de políticas de cobro y garantías de reserva \[cite: 1\].  
> 8. Gestión automatizada de sobre-reserva controlada \[cite: 1\].

## **5\. Observaciones y oportunidades de mejora**

*Propuesta de la IA (Evaluación técnica de los procesos transaccionales y de negocio):*

### **A. Coherencia con la problemática**

Los procesos planteados abordan los síntomas principales expuestos en la problemática (ausentismo, huecos en la agenda, falta de automatización de recordatorios). Sin embargo, el nivel de abstracción está fuertemente enfocado en algoritmos y automatizaciones avanzadas (Machine Learning, reasignación inteligente), dejando de lado las operaciones transaccionales básicas de gestión del ciclo de vida de una cita.

### **B. Evaluación de Operaciones Transaccionales Reales vs. Algoritmos/Módulos**

Un laboratorio de software transaccional requiere operaciones directas de entrada/salida de datos (formularios/interfaces CRUD transaccionales). En el listado actual:

> * **Procesos 2, 4, 6 y 8** se comportan como *reglas de negocio automatizadas o servicios en segundo plano* (background workers) más que como formularios transaccionales interactivos que ejecutan una acción directa promovida por un usuario.  
> * **Proceso 1 (Autenticación)** es una funcionalidad transversal/soporte estándar en casi cualquier sistema de software, no un proceso de negocio específico del dominio de reservas.

### **C. Identificación de Funcionalidades Faltantes**

Para completar el ciclo transaccional real que sustenta la problemática descrita, hacen falta los siguientes procesos fundamentales:

> * **Registro y Configuración de Servicios / Especialidades:** Definición de tarifas, duración predeterminada del servicio y tiempos de descanso entre citas.  
> * **Gestión y Reserva de Citas (Agendamiento por el Cliente):** Flujo transaccional donde el cliente selecciona servicio, profesional, fecha, hora y completa sus datos.  
> * **Procesamiento y Registro de Pagos / Senas de Reserva:** Transacción financiera de cobro directo al confirmar o cancelar un turno.  
> * **Cancelación y Reprogramación Manual de Citas por el Cliente/Profesional:** Flujo directo con aplicación de penalizaciones o devoluciones según la política definida.

### **D. Propuesta de Reestructuración de Procesos Transaccionales (8 Formularios/Módulos)**

Sugerimos reestructurar los 8 procesos transaccionales para alinearlos mejor con los requerimientos académicos del proyecto y con la arquitectura de Vibe Coding:

| N.º | Proceso Transaccional Propuesto | Descripción / Justificación   |
| :---- | :---- | :---- |
| 1 | Configuración de Horarios y Disponibilidad del Profesional | Formulario transaccional donde el especialista define jornadas, turnos, descansos y excepciones de calendario \[cite: 1\]. |
| 2 | Gestión de Catálogo de Servicios y Tarifas | Formulario para alta y modificación de servicios, duración, precios y garantías de reserva requeridas. |
| 3 | Agendamiento y Registro de Cita por el Cliente | Formulario transaccional cliente/recepción para seleccionar horario disponible e ingresar datos \[cite: 1\]. |
| 4 | Procesamiento de Pago / Garantía de Reserva | Transacción de pago de seña/reserva mediante pasarela con actualización del estado de la cita \[cite: 1\]. |
| 5 | Confirmación y Asistencia de Cita (Check-in / Uso) | Formulario de recepción/especialista para marcar el uso del turno, inasistencia (no-show) o ejecución del servicio \[cite: 1\]. |
| 6 | Reprogramación y Cancelación de Citas | Transacción que libera la agenda, calcula reembolsos o retenciones y activa la cola de reasignación. |
| 7 | Reasignación e Inscripción en Lista de Espera / Overbooking | Formulario/Proceso transaccional donde clientes aceptan ofertas de cupos liberados automáticamente \[cite: 1\]. |
| 8 | Ajuste y Configuración de Políticas de Cancelación y Ausentismo | Formulario donde el profesional o administrador configura parámetros de cobro dinámico y Machine Learning \[cite: 1\]. |

## **6\. Preguntas pendientes por resolver**

Para precisar los requerimientos detallados antes de pasar a la etapa de diseño, se formulan las siguientes preguntas:

> 1. **Alcance de Machine Learning:** Para el Proceso 4 ("Predicción de riesgo de ausentismo"), ¿se requiere la implementación/entrenamiento real de un modelo ML o bastará con un motor de reglas heurísticas basado en el historial del cliente (ej. porcentaje de faltas previas)?  
> 2. **Integración de Pagos:** ¿Qué pasarela de pagos se considerará como referencia para la pasarela de prueba (ej. Stripe Sandbox, MercadoPago Sandbox)? ¿Es obligatorio cobrar el 100% o sólo un porcentaje en concepto de garantía/seña?  
> 3. **Canal de Comunicaciones:** Para las notificaciones y alertas en tiempo real, ¿cuáles serán los canales primarios de integración (Correo electrónico mediante SendGrid/SMTP, WhatsApp API, o notificaciones Push/Web)?  
> 4. **Multisistema / Sede:** ¿El sistema operará únicamente para un profesional independiente o debe soportar organizaciones con múltiples sedes y recepcionistas centralizados?
