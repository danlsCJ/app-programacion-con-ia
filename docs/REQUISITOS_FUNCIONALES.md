# **Documento de Requisitos Funcionales**

## **1\. Introducción**

**Contexto y Objetivo:** El presente documento formaliza los requisitos funcionales para el desarrollo del sistema SaaS de gestión de agendas, citas y pagos para profesionales y centros independientes \[cite: 1\]. Los requisitos han sido derivados de los ocho procesos transaccionales reestructurados en el análisis preliminar \[cite: 1\], garantizando trazabilidad con la problemática de inasistencias, solapamiento de horarios y coordinación manual \[cite: 1\].

## **2\. Estructura de Requisitos Funcionales por Proceso Transaccional**

### **Proceso Transaccional 1: Configuración de Horarios y Disponibilidad del Profesional**

**Objetivo del proceso:** Permitir al profesional o administrador definir las jornadas laborales, descansos, bloques de atención y excepciones en el calendario para evitar superposición de turnos \[cite: 1\].  
**Rol responsable:** Profesional Independiente / Recepcionista / Administrador del Centro \[cite: 1\].  
**Datos de entrada:** Día de la semana, hora de inicio, hora de fin, duración del bloque, tiempos de intervalo/descanso, fechas de bloqueo por feriado o vacaciones.  
**Operaciones permitidas:** Crear jornada laboral, modificar horarios, registrar bloqueos temporales, consultar agenda de disponibilidad.  
**Reglas de negocio y validaciones:** La hora de inicio debe ser menor que la hora de fin. No se pueden registrar bloques que se solapen con citas previamente confirmadas. La duración mínima de turno debe ser divisible en intervalos exactos (ej. 15, 30, 60 min).  
**Resultado esperado:** Disponibilidad horaria guardada y reflejada en el calendario en tiempo real \[cite: 1\].

| ID | Requisito Funcional | Criterio de Verificación   |
| :---- | :---- | :---- |
| RF-01 | El sistema debe permitir al profesional registrar y actualizar sus jornadas de atención indicando día, hora inicio, hora fin e intervalos de descanso. | Se visualizan los tramos de atención configurados en la agenda. |
| RF-02 | El sistema debe validar que un nuevo horario de atención o bloqueo no genere traslapes con citas existentes ni con otros rangos de atención del mismo profesional. | El sistema emite una alerta de traslape e impide guardar el horario en conflicto. |
| RF-03 | El sistema debe permitir registrar bloqueos excepcionales de agenda (fechas de vacaciones, feriados o ausencias programadas). | Las fechas bloqueadas no se muestran como disponibles para agendamiento por parte del cliente final. |

### **Proceso Transaccional 2: Gestión de Catálogo de Servicios y Tarifas**

**Objetivo del proceso:** Administrar la lista de servicios ofrecidos, con sus duraciones, costos y porcentaje de seña/garantía requerido \[cite: 1\].  
**Rol responsable:** Profesional Independiente / Administrador del Centro \[cite: 1\].  
**Datos de entrada:** Nombre del servicio, descripción, duración (minutos), precio base, porcentaje de garantía/seña requerido (0% a 100%).  
**Operaciones permitidas:** Crear servicio, editar servicio, desactivar/activar servicio, consultar catálogo.  
**Reglas de negocio y validaciones:** El precio del servicio y el porcentaje de seña deben ser números mayores o iguales a cero. La duración del servicio debe ser mayor a 0 minutos.  
**Resultado esperado:** Catálogo de servicios habilitado para la selección del cliente.

| ID | Requisito Funcional | Criterio de Verificación   |
| :---- | :---- | :---- |
| RF-04 | El sistema debe permitir crear y modificar servicios asociando nombre, descripción, precio, duración en minutos y porcentaje de seña requerido \[cite: 1\]. | El servicio queda registrado y disponible en el catálogo de ofertas. |
| RF-05 | El sistema debe validar que el porcentaje de garantía o seña configurado se encuentre entre el 0% y el 100% del valor total del servicio \[cite: 1\]. | Se rechaza la configuración con un porcentaje fuera del rango válido. |

### **Proceso Transaccional 3: Agendamiento y Registro de Cita por el Cliente**

**Objetivo del proceso:** Permitir a los clientes seleccionar un servicio, profesional, fecha y hora disponible para registrar una reserva mediante enlace directo \[cite: 1\].  
**Rol responsable:** Cliente Final / Recepcionista \[cite: 1\].  
**Datos de entrada:** Nombre del cliente, correo electrónico, teléfono, servicio seleccionado, profesional asignado, fecha y hora elegida.  
**Operaciones permitidas:** Seleccionar turno disponible, ingresar datos personales, solicitar reserva temporaria (pre-reserva).  
**Reglas de negocio y validaciones:** La cita solo se puede agendar en bloques previamente configurados como disponibles \[cite: 1\]. El sistema mantendrá un bloqueo temporal del turno (ej. 10 minutos) mientras el cliente efectúa el pago de garantía.  
**Resultado esperado:** Pre-reserva registrada en estado "Pendiente de Pago" o "Confirmada".

| ID | Requisito Funcional | Criterio de Verificación   |
| :---- | :---- | :---- |
| RF-06 | El sistema debe permitir al cliente consultar la disponibilidad de turnos en tiempo real mediante un enlace directo web o móvil \[cite: 1\]. | El cliente observa únicamente los slots de tiempo libres. |
| RF-07 | El sistema debe registrar la pre-reserva bloqueando el turno durante 10 minutos hasta la confirmación de la transacción de pago \[cite: 1\]. | El turno bloqueado temporalmente se inhabilita para otros usuarios. |
| RF-08 | El sistema debe validar que los datos de contacto del cliente (correo y teléfono) posean un formato válido antes de procesar el agendamiento. | Se muestran mensajes de error si el formato de correo o teléfono es inválido. |

### **Proceso Transaccional 4: Procesamiento de Pago y Garantía de Reserva**

**Objetivo del proceso:** Ejecutar el cobro de la seña o total de la reserva mediante la pasarela de pagos para confirmar la cita \[cite: 1\].  
**Rol responsable:** Cliente Final / Sistema de Pagos (Pasarela Sandbox) \[cite: 1\].  
**Datos de entrada:** ID de la pre-reserva, monto a pagar, token de tarjeta / datos de pago ficticios de prueba.  
**Operaciones permitidas:** Procesar pago, generar comprobante digital, actualizar estado de transacción.  
**Reglas de negocio y validaciones:** Si el pago es exitoso, la reserva cambia a estado "Confirmada" \[cite: 1\]. Si el pago falla o vence el tiempo de pre-reserva (10 min), el turno se libera automáticamente \[cite: 1\].  
**Resultado esperado:** Transacción completada y cita en estado "Confirmada".

| ID | Requisito Funcional | Criterio de Verificación   |
| :---- | :---- | :---- |
| RF-09 | El sistema debe integrar una pasarela de pagos para recibir cobros de señas o servicios completos antes de la confirmación final de la cita \[cite: 1\]. | Se registra la transacción con ID de comprobante y estado de pago aprobado. |
| RF-10 | El sistema debe cambiar el estado de la cita a "Confirmada" al recibir el webhook o respuesta satisfactoria de la pasarela de pago \[cite: 1\]. | La cita cambia automáticamente a estado confirmada y se envía comprobante. |
| RF-11 | El sistema debe liberar automáticamente el turno bloqueado si el cliente no completa la transacción en el tiempo límite estipulado. | El slot liberado vuelve a estar disponible en el calendario público. |

### **Proceso Transaccional 5: Confirmación y Registro de Asistencia (Check-in / Uso)**

**Objetivo del proceso:** Registrar la asistencia efectiva del cliente a la cita o marcar su inasistencia (no-show) para actualizar métricas de conducta \[cite: 1\].  
**Rol responsable:** Profesional Independiente / Recepcionista \[cite: 1\].  
**Datos de entrada:** ID de la cita, estado de atención ("Atendida", "Inasistencia / No-Show", "En Proceso").  
**Operaciones permitidas:** Marcar asistencia, registrar observaciones del servicio, marcar ausentismo.  
**Reglas de negocio y validaciones:** Solo se pueden marcar como atendidas o inasistencias aquellas citas que hayan alcanzado o superado su fecha y hora programada.  
**Resultado esperado:** Estado final de la cita guardado y registro del historial del cliente actualizado.

| ID | Requisito Funcional | Criterio de Verificación   |
| :---- | :---- | :---- |
| RF-12 | El sistema debe permitir al profesional o recepcionista actualizar el estado de la cita a "Atendida" o "No-Show / Inasistencia" \[cite: 1\]. | El registro de la cita actualiza su estado y la bitácora de asistencia del cliente. |
| RF-13 | El sistema debe calcular y actualizar automáticamente el histórico de ausentismo del cliente en base a sus citas marcadas como "No-Show" \[cite: 1\]. | El perfil del cliente refleja su porcentaje o tasa acumulada de inasistencias. |

### **Proceso Transaccional 6: Reprogramación y Cancelación de Citas**

**Objetivo del proceso:** Permitir la modificación de fecha/hora o la cancelación de la cita, aplicando retenciones o devoluciones de seña según la anticipación de la solicitud \[cite: 1\].  
**Rol responsable:** Cliente Final / Profesional / Recepcionista \[cite: 1\].  
**Datos de entrada:** ID de la cita, nueva fecha/hora (para reprogramación), motivo de cancelación.  
**Operaciones permitidas:** Solicitar reprogramación, confirmar cancelación, procesar devolución parcial o total.  
**Reglas de negocio y validaciones:** Si la cancelación ocurre con menos horas de las permitidas por la política (ej. 24h), no se reembolsará la seña. La reprogramación está sujeta a la disponibilidad del profesional.  
**Resultado esperado:** Cita en estado "Cancelada" o "Reprogramada" con actualización de cupos y alertas de reasignación disparadas \[cite: 1\].

| ID | Requisito Funcional | Criterio de Verificación   |
| :---- | :---- | :---- |
| RF-14 | El sistema debe permitir la reprogramación de una cita confirmada seleccionando una nueva fecha y hora disponible \[cite: 1\]. | Se actualiza la cita a la nueva fecha y el horario anterior queda libre. |
| RF-15 | El sistema debe ejecutar la cancelación de la cita evaluando la política de penalización para determinar la retención o reembolso de la seña \[cite: 1\]. | Se registra la cancelación y el cálculo de reembolso según el tiempo de anticipación. |

### **Proceso Transaccional 7: Reasignación e Inscripción en Lista de Espera / Overbooking Controlado**

**Objetivo del proceso:** Permitir a los clientes inscribirse en lista de espera para turnos agotados y reasignar automáticamente los cupos cuando se libere una cancelación \[cite: 1\].  
**Rol responsable:** Cliente Final / Sistema Background / Recepcionista \[cite: 1\].  
**Datos de entrada:** ID del servicio, profesional, rango de fechas deseadas, datos del cliente en lista de espera.  
**Operaciones permitidas:** Registrarse en lista de espera, emitir oferta de cupo liberado, aceptar turno asignado.  
**Reglas de negocio y validaciones:** Cuando se libera un turno por cancelación, el sistema notifica en orden de llegada a los clientes de la lista de espera \[cite: 1\]. El cliente tendrá un tiempo ventana (ej. 15 minutos) para confirmar y pagar antes de ofertarlo al siguiente.  
**Resultado esperado:** Cita reasignada inteligentemente sin dejar huecos en la agenda \[cite: 1\].

| ID | Requisito Funcional | Criterio de Verificación   |
| :---- | :---- | :---- |
| RF-16 | El sistema debe permitir a un cliente registrarse en una lista de espera para un profesional y fecha específicos con cupos agotados. | El cliente queda registrado en la cola de espera de esa jornada. |
| RF-17 | El sistema debe notificar al cliente en lista de espera al liberarse una cita y otorgarle una ventana de tiempo reservada para su confirmación \[cite: 1\]. | Se envía la alerta inmediata y se bloquea el espacio para el cliente notificado \[cite: 1\]. |

### **Proceso Transaccional 8: Configuración de Reglas de Cobro Dinámico y Evaluación de Ausentismo**

**Objetivo del proceso:** Permitir al profesional o administrador parametrizar el porcentaje de seña exigido según el riesgo de ausentismo del cliente o la política del negocio \[cite: 1\].  
**Rol responsable:** Profesional Independiente / Administrador del Centro \[cite: 1\].  
**Datos de entrada:** Tiempo mínimo de anticipación para cancelación sin penalización (horas), porcentaje de seña por defecto, porcentaje de seña para clientes con alto ausentismo (evaluación heurística o regla de negocio) \[cite: 1\].  
**Operaciones permitidas:** Configurar reglas de cancelación, definir umbral de reincidencia de no-show, actualizar porcentaje de cobro exigido.  
**Reglas de negocio y validaciones:** Si un cliente supera el umbral configurado de inasistencias previas (ej. más de 2 no-shows), el sistema exigirá obligatoriamente el 100% de pago por adelantado para futuras reservas \[cite: 1\].  
**Resultado esperado:** Parámetros de cobro y prevención de ausentismo guardados y aplicados dinámicamente en el proceso de reserva \[cite: 1\].

| ID | Requisito Funcional | Criterio de Verificación   |
| :---- | :---- | :---- |
| RF-18 | El sistema debe permitir al profesional definir las horas de anticipación requeridas para cancelaciones y las penalizaciones asociadas \[cite: 1\]. | Las reglas de cancelación se aplican automáticamente en la cancelación de citas \[cite: 1\]. |
| RF-19 | El sistema debe evaluar el historial de ausentismo del cliente y aplicar dinámicamente un mayor porcentaje de garantía de reserva cuando registre reincidencia de inasistencias \[cite: 1\]. | Un cliente con historial negativo observa una exigencia de seña mayor o del 100% \[cite: 1\]. |

