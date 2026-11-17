# DISENO_FRONTEND.md — AgendaPro
## Prompt 2 · Prototipo Frontend Navegable · Vibe Coding — Proyecto Final

> **Estado:** Documento de diseño aprobado para prototipo. **No implementa backend ni base de datos.** Datos simulados.
> **Documentos base (ya leídos, sin modificar):** `ANALISIS_PROYECTO.md` · `REQUISITOS_FUNCIONALES.md` · `REQUISITOS_NO_FUNCIONALES.md` · `INFRAESTRUCTURA.md` (cerrado, no se modifica).
> **App:** AgendaPro — SaaS liviano de gestión de agendas, citas y pagos para profesionales independientes y centros con varios profesionales.
> **Problema que resuelve:** coordinación manual, cruce de horarios, alta inasistencia, huecos sin cubrir y pérdida económica / reputacional.

---

## 1. Propuesta de identidad visual

### 1.1 Concepto — “Una agenda que se cumple”

AgendaPro no se presenta como un calendario bonito, sino como **control tranquilo**: el profesional ve qué pasa hoy, qué se cobra, quién falta y qué hueco se puede recuperar, sin interrupciones.

Tres atributos mandan todas las decisiones:

| Atributo | Cómo se ve en la interfaz |
| :--- | :--- |
| **Confianza** | Azul marino profundo como estructura, jerarquía clara, estados siempre visibles, números con contexto. Nada ambiguo. |
| **Calma operativa** | Fondo gris muy claro, mucho aire, tarjetas blancas, bordes suaves. El color solo aparece para señalar acción o estado. |
| **Control del dinero y del tiempo** | Teal para “disponible / acción principal de avance”, ámbar para “atención / seña / ventana de tiempo”, verde / rojo solo para resultado. |

### 1.2 Voz y tono

Claro, directo, sin jerga técnica. Los errores dicen qué pasó y qué hacer a continuación (RNF-02). Ejemplo: *“Ese horario se cruza con una cita confirmada de 10:00–10:30. Elige otro bloque.”* — nunca un código crudo.

### 1.3 Logo y marca

* **Nombre:** AgendaPro
* **Marca:** cuadrado redondeado en Primario `#0F2A3D` con calendario + check en Secundario `#14B8A6`, palabra **Agenda** en Primario y **Pro** en Secundario. En el prototipo se construye con SVG + texto, sin imagen externa, para no depender de assets.
* **Uso:** solo en Login, Sidebar y Topbar. Nunca sobre foto, nunca deformado, nunca con otra paleta.

---

## 2. Paleta oficial obligatoria — sin inventar otra

Esta es la **única** paleta del proyecto. No se crean variantes fuera de estos tokens, salvo opacidades para hover / foco derivadas del mismo token.

| Token | Hex | Uso obligatorio |
| :--- | :--- | :--- |
| **Primario** | `#0F2A3D` | Sidebar, header de Login, títulos principales, botón primario, navegación activa |
| **Secundario** | `#14B8A6` | Acción de avance, slot disponible, check-in, enlaces activos, acentos de éxito operativo |
| **Acento** | `#F59E0B` | Seña / pago pendiente, temporizadores (10 min pre-reserva, 15 min lista de espera), alertas de atención |
| **Fondo** | `#F8FAFC` | Fondo general de la app |
| **Tarjetas** | `#FFFFFF` | Tarjetas, formularios, tablas, modales |
| **Texto principal** | `#1E293B` | Títulos, valores, contenido |
| **Texto secundario** | `#64748B` | Ayudas, subtítulos, metadatos |
| **Bordes** | `#E2E8F0` | Bordes de tarjetas, inputs, tablas, divisores |
| **Éxito** | `#16A34A` | Confirmada, Atendida, Pago aprobado, Toast de éxito |
| **Advertencia** | `#EAB308` | Pendiente de pago, En proceso, Ventana por vencer |
| **Error** | `#DC2626` | Traslape, formato inválido, Pago fallido, No-Show, Cancelada con retención |

### 2.1 Justificación de combinaciones

* **Primario + Fondo + Tarjetas:** contraste alto para lectura prolongada en recepción. El marino estructura, el gris claro descansa la vista, el blanco separa tareas.
* **Primario + Secundario:** el teal es el “siguiente paso correcto” (confirmar, reservar, marcar asistencia). Nunca compite con el marino porque solo se usa en acciones y estados disponibles.
* **Acento solo para dinero / tiempo:** el ámbar aparece únicamente donde hay dinero en juego (seña) o tiempo que se agota (10 min / 15 min). Así el usuario aprende: *ámbar = actúa ahora*.
* **Semántica fija:** verde = resultado bueno, ámbar/amarillo = pendiente, rojo = problema / pérdida. No se reutilizan para decoración.
* **Accesibilidad:** Texto principal sobre Fondo y sobre Tarjetas supera el contraste AA. Texto secundario solo para metadatos, nunca para información crítica sola. Todo estado de color lleva además texto + ícono.

### 2.2 Escala de grises derivada (no es paleta nueva)

Solo para hover, foco y deshabilitado, derivada de los tokens: hover de botón primario `#0F2A3D` → `#1A3A52` (misma familia, más claro), hover teal `#14B8A6` → `#0FA898`, input focus ring `rgba(20,184,166,.35)`, deshabilitado fondo `#F1F5F9` + texto `#94A3B8`.

---

## 3. Tipografía

### 3.1 Familia — Inter (obligatoria)

**Inter** por legibilidad en tablas, formularios y números, y por rendimiento: una sola familia, pesos limitados, `font-display: swap` + fallback `system-ui`.

```css
font-family: "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
```

### 3.2 Escala

| Uso | Tamaño / Peso / Interlineado | Dónde |
| :--- | :--- | :--- |
| Display / Login | 32px / 800 / 1.15 | Título de Login |
| H1 de pantalla | 24px / 700 / 1.25 | “Dashboard”, “Agendamiento de Cita”… |
| H2 de sección | 18px / 700 / 1.35 | “Agenda de hoy”, “Servicios activos” |
| H3 / Título de tarjeta | 16px / 600 / 1.4 | Nombre de servicio, nombre de cliente |
| Cuerpo | 14px / 400 / 1.55 | Texto, celdas, ayudas |
| Cuerpo fuerte | 14px / 600 / 1.55 | Totales, valores, etiquetas |
| Pequeño / Meta | 12px / 500 / 1.45 | Badges, timestamps, captions |
| Caption / Ayuda | 12px / 400 / 1.45 | `aria-describedby`, notas al pie |

Reglas: nunca menos de 12px para texto funcional, nunca más de 2 pesos por pantalla además de 700/800 para títulos, números tabulares para montos y horas (`font-variant-numeric: tabular-nums`).

---

## 4. Componentes principales (sistema único)

Todos los componentes usan los mismos tokens, radios y espaciados. Radio base: tarjetas y inputs `12px`, botones `10px`, badges `999px`. Sombra base: `0 1px 3px rgba(15,42,61,.08)`.

### 4.1 Botones

| Variante | Estilo | Uso |
| :--- | :--- | :--- |
| **Primario** | Fondo Primario, texto blanco | Acción principal de la pantalla (Guardar, Confirmar, Ingresar) |
| **Secundario / Teal** | Fondo Secundario, texto blanco | Avance positivo (Reservar, Marcar asistencia, Ofrecer cupo) |
| **Acento** | Fondo Acento, texto `#0F2A3D` | Pagar seña, acción con tiempo limitado |
| **Fantasma / Ghost** | Borde Bordes, fondo blanco | Secundaria (Cancelar, Volver, Ver detalle) |
| **Peligro** | Fondo Error o borde Error | Cancelar cita, Marcar No-Show (siempre con confirmación) |

Estados: `:hover` oscurece 8%, `:focus-visible` anillo teal de 3px, `:disabled` gris + `cursor: not-allowed`, `:active` escala 0.98. En móvil, botón principal a ancho completo en formularios.

### 4.2 Tarjetas

Fondo Tarjetas, borde `1px #E2E8F0`, radio 12px, padding 16–20px. Tres tipos: **KPI** (etiqueta + valor + variación), **Contenido** (título + acción + cuerpo) y **Resumen de pago / cita** (lista de pares etiqueta-valor + total destacado).

### 4.3 Tablas

Cabecera en Texto secundario 12px mayúsculas, filas con borde inferior `#E2E8F0`, hover `#F8FAFC`, primera columna con nombre fuerte. En móvil la tabla se convierte en lista de tarjetas (mismo contenido, sin columnas ocultas críticas). Siempre con `<caption>` para lectores de pantalla.

### 4.4 Formularios

* `<label>` siempre visible encima del input, nunca solo placeholder.
* Input: borde `#E2E8F0`, fondo blanco, padding 10–12px, foco con anillo teal.
* Ayuda debajo en Texto secundario, error debajo en Error con ícono.
* **Validación:** borde Error + `aria-invalid="true"` + mensaje en `aria-describedby`. Éxito: borde Éxito + check. Ejemplo RF-08: correo y teléfono con formato válido antes de agendar.
* Selects, radios y switches con el mismo sistema. El switch de “Servicio activo” usa Secundario cuando está encendido.

### 4.5 Menús y navegación

* **Sidebar (escritorio):** Primario, secciones agrupadas: *General* (Dashboard), *Configuración* (PT-1, PT-2, PT-8), *Operación* (PT-3 a PT-7), *Cuenta* (Login / Salir). Ítem activo: fondo blanco 12% + barra teal izquierda.
* **Topbar:** buscador, campana con badge, avatar + rol (RBAC visible).
* **Móvil:** sidebar se convierte en drawer con botón hamburguesa + barra inferior con 4 accesos rápidos (Dashboard, Agendar, Hoy / Check-in, Más). Nunca se pierden las 10 pantallas: “Más” abre el menú completo.

### 4.6 Badges / Estados de cita y pago

| Estado | Color | Texto |
| :--- | :--- | :--- |
| Confirmada | Éxito | Confirmada |
| Pendiente de pago | Advertencia | Pendiente de pago |
| Pre-reserva (bloqueo 10 min) | Acento | Bloqueada · 09:42 |
| Atendida | Éxito | Atendida |
| No-Show | Error | No-Show |
| Cancelada | Error / gris | Cancelada |
| Reprogramada | Secundario | Reprogramada |
| En lista de espera | Secundario outline | En espera · Pos. 2 |
| Cupo ofertado | Acento | Ofertado · 14:12 restantes |

Todo badge lleva texto, nunca solo color.

### 4.7 Alertas, modales y toasts

* **Alerta inline:** borde izquierdo 4px + fondo tintado del mismo color + ícono Lucide + texto + acción opcional.
* **Modal de confirmación:** obligatorio para Cancelar, No-Show, Cobrar 100% y Eliminar. Muestra consecuencia (ej. “Se retendrá S/ 45.00 de seña”) y pide Confirmar / Volver.
* **Toast:** abajo a la derecha (abajo centrado en móvil), con ícono, mensaje y cierre. Éxito, error y advertencia.
* **Estado vacío:** ícono + título + acción (“Sin citas hoy — Agendar cita”).
* **Carga:** skeleton en tarjetas y `aria-busy`, sin spinners que giren sin fin.

---

## 5. Organización de pantallas — 10 pantallas obligatorias

### 5.1 Mapa de navegación

```
Login (sin sidebar)
└── App (sidebar + topbar)
    ├── Dashboard
    ├── PT-1 · Configuración de Horarios
    ├── PT-2 · Catálogo de Servicios
    ├── PT-3 · Agendamiento de Cita
    ├── PT-4 · Procesamiento de Pago
    ├── PT-5 · Check-in / No-Show
    ├── PT-6 · Reprogramación y Cancelación
    ├── PT-7 · Lista de Espera
    └── PT-8 · Políticas de Cobro Dinámico
```

Navegación por hash (`#/dashboard`, `#/pt-3-agendamiento`…) para que cada pantalla tenga URL compartible y el botón Atrás del navegador funcione. El prototipo es SPA en un solo HTML sin router externo.

### 5.2 Flujo principal (el que debe sentirse en 30 segundos)

**PT-3 → PT-4 → Dashboard / PT-5:** el cliente elige servicio → elige slot → deja datos → se bloquea 10 min → paga seña → cita Confirmada → aparece en Dashboard y en PT-5 para Check-in.
**PT-6 → PT-7:** al cancelar, se libera el slot y se dispara la oferta al primero de la Lista de Espera (ventana 15 min). Si no confirma, pasa al siguiente.
**PT-1 + PT-2 + PT-8 → PT-3:** horarios + servicios + políticas determinan qué ve el cliente en Agendamiento y cuánto debe pagar.

### 5.3 Ficha por pantalla

| # | Pantalla | Objetivo (RF) | Contenido clave | Rol principal (RBAC) |
| :--- | :--- | :--- | :--- | :--- |
| 0 | **Login** | RNF-06, RNF-07 | Correo + contraseña, mostrar/ocultar, recordar, error amigable, credenciales demo, acceso por enlace | Todos |
| 1 | **Dashboard** | Visión global | KPIs (citas hoy, ocupación, no-show, señas), Agenda de hoy, Alertas, Próximos check-ins | Admin / Profesional / Recepción |
| 2 | **PT-1 Horarios** | RF-01, RF-02, RF-03 | Jornada semanal, intervalos, descansos, bloqueos excepcionales, alerta de traslape | Profesional / Admin |
| 3 | **PT-2 Servicios** | RF-04, RF-05 | Tabla + tarjetas de servicios, crear/editar, precio, duración, % seña 0–100%, activar/desactivar | Profesional / Admin |
| 4 | **PT-3 Agendamiento** | RF-06, RF-07, RF-08 | Wizard 3 pasos: Servicio → Fecha/Hora → Datos, bloqueo 10 min, validación correo/teléfono | Cliente / Recepción |
| 5 | **PT-4 Pago** | RF-09, RF-10, RF-11 | Resumen, monto seña, tarjeta sandbox, temporizador, éxito / fallo, comprobante | Cliente / Sistema |
| 6 | **PT-5 Check-in** | RF-12, RF-13 | Lista de hoy, Atendida / No-Show / En proceso, observación, historial de ausentismo | Profesional / Recepción |
| 7 | **PT-6 Reprogramar / Cancelar** | RF-14, RF-15 | Elegir cita, nueva fecha/hora, motivo, cálculo retención/reembolso según 24h | Cliente / Profesional / Recepción |
| 8 | **PT-7 Lista de Espera** | RF-16, RF-17 | Cola por orden de llegada, ofertar cupo, ventana 15 min, registrar en espera | Cliente / Recepción / Sistema |
| 9 | **PT-8 Políticas** | RF-18, RF-19 | Anticipación 24h, seña por defecto, seña alto riesgo 100%, umbral 2 no-shows, simulador | Profesional / Admin |

### 5.4 Matriz RBAC visible en UI (RNF-07)

La UI oculta acciones según rol, pero **la seguridad real es backend** (ver INFRAESTRUCTURA.md). En el prototipo el selector de rol en Login demuestra qué ve cada rol:

| Acción | Cliente | Profesional | Admin / Recepción |
| :--- | :--- | :--- | :--- |
| Ver disponibilidad / Agendar / Pagar | Sí | Sí | Sí |
| Configurar horarios / servicios / políticas | No | Sí | Sí |
| Check-in / No-Show | No | Sí | Sí |
| Ver auditoría (futuro) | No | No | Sí |

---

## 6. Recursos gráficos propuestos

| Recurso | Uso | Licencia / Nota |
| :--- | :--- | :--- |
| **Lucide Icons en SVG inline** | Todos los íconos (calendario, reloj, usuarios, tarjeta, check, alerta, etc.) | ISC, sin dependencia JS. Cada ícono es `<svg>` con `stroke="currentColor"`, `aria-hidden="true"` |
| **Inter vía Google Fonts** | Tipografía, con `display=swap` y fallback system-ui | OFL. En el prototipo se carga una sola vez; si no hay red, cae a system-ui sin romper layout |
| **Unsplash en WebP** | 3 fotos de contexto: profesional atendiendo, servicio, recepción. Con `loading="lazy"`, `width/height` y `alt` descriptivo | Unsplash License. URLs con `auto=format&fit=crop&w=800&q=60&fm=webp` para no descargar resolución excesiva |
| **Sin librerías innecesarias** | Sin Bootstrap, sin Tailwind, sin framework JS. Solo HTML + CSS + JS vanilla en un solo archivo | Cumple RNF-05: código modular por secciones comentadas, listo para separar en componentes |

**Imágenes en el prototipo:** se usan `<img loading="lazy" decoding="async">` con dimensiones reservadas para evitar CLS. No se usan imágenes decorativas sin `alt=""` ni fotos como fondo de texto crítico.

---

## 7. Optimización, rendimiento y accesibilidad

* **RNF-01 (≤ 2.5 s):** un solo HTML, CSS en `<style>`, JS al final, imágenes lazy, sin fuentes pesadas ni librerías. En producción el mismo contenido se servirá vía Nginx + caché (ver INFRAESTRUCTURA.md).
* **RNF-02:** mensajes de error en lenguaje claro, con qué corregir.
* **RNF-04:** responsive real: `360px → 768px → 1024px → 1280px`. Probado en Chrome, Firefox, Safari, Edge (versiones recientes).
* **Accesibilidad:** HTML semántico (`header`, `nav`, `main`, `section`, `form`, `table`), `label` asociado, foco visible, contraste AA, `aria-live` para toasts y errores, `skip link`, navegación por teclado en modales y drawer.
* **`prefers-reduced-motion`:** si el usuario lo activa, se desactivan transiciones y animaciones (`@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }`). El temporizador sigue siendo texto, no animación.
* **RNF-05 Mantenibilidad:** el HTML está comentado por secciones (`<!-- PT-3 -->`), con `data-*` como ganchos futuros para la API (`data-screen`, `data-action`, `data-entity`). Sin lógica de negocio real: los “guardados” son simulados y muestran confirmación.
* **RNF-03 / RNF-08 (preparación):** el prototipo muestra el bloqueo temporal y el estado, pero no simula concurrencia real. En backend, `SELECT FOR UPDATE` + Redis TTL + logs de auditoría (ver INFRAESTRUCTURA.md) son los que garantizan que solo una reserva gane.

---

## 8. Trazabilidad RF / RNF → Pantalla → Componente

| Requisito | Pantalla | Componente que lo demuestra |
| :--- | :--- | :--- |
| RF-01, RF-02, RF-03 | PT-1 | Form jornada + alerta traslape + lista bloqueos |
| RF-04, RF-05 | PT-2 | Form servicio + validación 0–100% + toggle activo |
| RF-06, RF-07, RF-08 | PT-3 | Wizard + slots + bloqueo 10 min + validación correo/teléfono |
| RF-09, RF-10, RF-11 | PT-4 | Resumen pago + tarjeta sandbox + temporizador + comprobante |
| RF-12, RF-13 | PT-5 | Botones Atendida / No-Show + historial ausentismo |
| RF-14, RF-15 | PT-6 | Nuevo slot + motivo + cálculo retención/reembolso |
| RF-16, RF-17 | PT-7 | Cola + ofertar + ventana 15 min |
| RF-18, RF-19 | PT-8 | Sliders/inputs políticas + simulador cliente con 2+ no-shows → 100% |
| RNF-02 | Todas | Alertas, errores inline, toasts |
| RNF-06, RNF-07 | Login + Sidebar | Form login, selector rol, menú por rol |
| RNF-08 | Futuro (no en prototipo) | Cada acción simulada deja `console` / toast con “registrado en auditoría” — en backend será tabla inmutable |

---

## 9. Integración futura (sin backend en este Prompt)

Estructura preparada para el Prompt 3 (backend / API):

| Acción UI (prototipo) | Endpoint futuro (ejemplo) | Entidad |
| :--- | :--- | :--- |
| Guardar jornada PT-1 | `POST /api/schedules` | `Schedule` |
| Crear servicio PT-2 | `POST /api/services` | `Service` |
| Crear pre-reserva PT-3 | `POST /api/appointments/pre-reserve` | `Appointment` (estado `PENDING_PAYMENT`, TTL 10 min) |
| Procesar pago PT-4 | `POST /api/payments` + webhook | `Payment` |
| Check-in / No-Show PT-5 | `PATCH /api/appointments/:id/checkin` | `Appointment` |
| Reprogramar / Cancelar PT-6 | `PATCH /api/appointments/:id` | `Appointment` + `Refund` |
| Inscribirse en espera PT-7 | `POST /api/waitlist` | `WaitlistEntry` |
| Guardar políticas PT-8 | `PUT /api/policies` | `Policy` |

> **Regla:** el prototipo nunca escribe en base de datos, nunca guarda tarjetas reales y nunca usa datos reales. Todos los nombres, montos y tarjetas son ficticios y de sandbox.

---

## 10. Qué NO incluye este Prompt 2

* No backend, no base de datos, no autenticación real, no pasarela real.
* No funcionalidades fuera de RF-01–RF-19.
* No WhatsApp (excluido en INFRAESTRUCTURA.md, solo SMTP), no dominio/HTTPS (reservado para producción).
* No Machine Learning real: PT-8 usa regla heurística (umbral de no-shows) como definió el análisis.

---

### Entregables de este Prompt 2

1. Este archivo: `DISENO_FRONTEND.md`
2. Prototipo navegable: `AgendaPro_Prototipo_Frontend.html` — un solo archivo, 10 pantallas, datos simulados, responsive, accesible.

