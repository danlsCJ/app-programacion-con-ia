// frontend/js/main.js - Paso 5 - Deyvis Daniel Huayna Cjuro
// Conecta el prototipo sin reescribir HTML. Solo agrega esta capa encima.
// Requisito: API corriendo con: npx json-server@0.17.4 mock-api/db.json --routes mock-api/routes.json --port 3000

import { API_BASE_URL } from './config.js';
import * as authService from './services/auth.service.js';
import * as schedulesService from './services/schedules.service.js';
import * as servicesService from './services/services.service.js';
import * as appointmentsService from './services/appointments.service.js';
import * as paymentsService from './services/payments.service.js';
import * as waitlistService from './services/waitlist.service.js';
import * as policiesService from './services/policies.service.js';

console.log('AgendaPro conectado a', API_BASE_URL);

// Helpers - usan los toast/modal que ya tiene el prototipo
function toast(msg) {
  if (typeof window.mostrarToast === 'function') return window.mostrarToast(msg);
  const el = document.getElementById('toastText');
  if (el) { el.textContent = msg; document.getElementById('toast')?.classList.add('show'); setTimeout(() => document.getElementById('toast')?.classList.remove('show'), 3000); }
  else alert(msg);
}
function getUser() {
  try { return JSON.parse(localStorage.getItem('currentUser') || 'null'); } catch { return null; }
}
function setBtnLoading(btn, loading, textOrig, textLoading) {
  if (!btn) return;
  btn.disabled = loading;
  if (loading) { btn.dataset.orig = btn.textContent; btn.textContent = textLoading; }
  else if (btn.dataset.orig) btn.textContent = btn.dataset.orig;
}

// ========== PASO 5.1 - LOGIN + DASHBOARD ==========
async function initLogin() {
  const form = document.getElementById('loginForm');
  if (!form) return;
  // Cargar usuarios de prueba en el select de rol? El prototipo usa email/pass + rol.
  // Aqui solo verificamos conexion: GET /users debe dar 200
  try {
    const users = await authService.getTestUsers();
    console.log('Login: usuarios de prueba cargados', users.length);
    // Boton demo: llenar con primer CLIENTE
    const fillDemo = document.getElementById('fillDemo');
    if (fillDemo) fillDemo.onclick = () => {
      const demo = users.find(u => u.email === 'maria.torres@cliente.demo') || users[3];
      const emailEl = document.getElementById('email');
      if (emailEl) emailEl.value = demo.email;
      const roleEl = document.getElementById('role');
      if (roleEl) roleEl.value = demo.rol;
    };
  } catch (e) {
    console.warn('Login: sin conexion', e.message);
    const err = document.getElementById('loginErrorText');
    if (err) { err.textContent = 'No se pudo conectar con el servidor. Inténtalo de nuevo.'; document.getElementById('loginError')?.classList.remove('hidden'); }
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email')?.value.trim();
    const role = document.getElementById('role')?.value;
    const btn = form.querySelector('button[type="submit"]');
    setBtnLoading(btn, true, '', 'Cargando usuarios...');
    try {
      const users = await authService.getTestUsers();
      const user = users.find(u => u.email.toLowerCase() === email.toLowerCase()) || users.find(u => u.rol === role);
      if (!user) throw new Error('Usuario no encontrado');
      localStorage.setItem('currentUser', JSON.stringify(user));
      // Mostrar nombre y rol en sidebar
      const nameEl = document.getElementById('userName'); if (nameEl) nameEl.textContent = user.nombre;
      const roleEl2 = document.getElementById('userRole'); if (roleEl2) roleEl2.textContent = user.rol;
      toast(`Bienvenido ${user.nombre}`);
      // Ir a Dashboard
      if (typeof window.irA === 'function') window.irA('dashboard');
      else location.hash = '#dashboard';
      await loadDashboard();
    } catch (err) {
      const errEl = document.getElementById('loginErrorText');
      if (errEl) { errEl.textContent = 'No se pudo conectar con el servidor. Inténtalo de nuevo.'; document.getElementById('loginError')?.classList.remove('hidden'); }
      toast('No se pudo conectar con el servidor. Inténtalo de nuevo.');
    } finally { setBtnLoading(btn, false); }
  });
}

async function loadDashboard() {
  // Dashboard: GET /appointments?fecha=2026-11-16
  try {
    const citas = await appointmentsService.getAppointmentsToday('2026-11-16');
    console.log('Dashboard: citas de hoy', citas);
    // Si el prototipo tiene un contenedor de citas, aqui lo llenarias.
    // Por ahora solo log + toast si esta vacio
    if (!citas.length) toast('No tienes citas para hoy. Cuando agendes una, aparecerá aquí.');
  } catch (e) {
    toast('No se pudo cargar las citas. Inténtalo de nuevo.');
  }
}

// ========== PASO 5.2 - PT-1 Y PT-2 ==========
async function initPT1() {
  const form = document.getElementById('pt1Form');
  if (!form) return;
  // Cargar jornadas
  try {
    const jornadas = await schedulesService.getSchedules('prof-1');
    console.log('PT-1 jornadas', jornadas);
    if (!jornadas.length) toast('Aún no tienes jornadas. Crea tu primera jornada arriba.');
  } catch { toast('No se pudo conectar con el servidor. Inténtalo de nuevo.'); }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = getUser();
    const data = {
      professional_id: 'prof-1',
      dia_semana: Number(document.getElementById('pt1-dia')?.value || 1),
      hora_inicio: document.getElementById('pt1-inicio')?.value,
      hora_fin: document.getElementById('pt1-fin')?.value,
      intervalo_default_min: Number(document.getElementById('pt1-intervalo')?.value || 30),
      es_bloqueo: !!document.getElementById('pt1-bloqueo')?.checked,
      activo: true
    };
    try {
      await schedulesService.createSchedule(data, user?.id || 'usr-1', user?.rol || 'ADMIN');
      toast('Jornada guardada con éxito.');
      form.reset();
    } catch (err) {
      toast(err.message || 'No se pudo conectar con el servidor. Inténtalo de nuevo.');
    }
  });
}

async function initPT2() {
  const form = document.getElementById('pt2Form');
  if (!form) return;
  try {
    const servs = await servicesService.getServices('prof-1');
    console.log('PT-2 servicios', servs);
    // Llenar grid si existe
    const grid = document.getElementById('serviciosGrid');
    if (grid && servs.length) {
      grid.innerHTML = servs.map(s => `<div class="card"><b>${s.nombre}</b><br>S/ ${s.precio} - Seña ${s.porcentaje_sena}% - ${s.duracion_min} min</div>`).join('');
    }
    if (!servs.length) toast('Aún no tienes servicios. Crea el primero arriba.');
  } catch { toast('No se pudo conectar con el servidor. Inténtalo de nuevo.'); }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = getUser();
    const data = {
      professional_id: 'prof-1',
      nombre: document.getElementById('pt2-nombre')?.value.trim(),
      descripcion: document.getElementById('pt2-desc')?.value.trim(),
      duracion_min: Number(document.getElementById('pt2-dur')?.value),
      precio: Number(document.getElementById('pt2-precio')?.value),
      porcentaje_sena: Number(document.getElementById('pt2-sena')?.value),
      activo: true
    };
    try {
      await servicesService.createService(data, user?.id || 'usr-2', user?.rol || 'PROFESIONAL');
      toast('Servicio creado con éxito.');
      form.reset();
      initPT2(); // recargar lista
    } catch (err) { toast(err.message); }
  });
}

// ========== PASO 5.3 - PT-3 PRE-RESERVA + PT-4 PAGO ==========
async function initPT3() {
  const form = document.getElementById('pt3Form');
  if (!form) return;
  // Cargar profesionales y servicios para el wizard
  try {
    const servs = await servicesService.getServices('prof-1');
    // Llenar select de profesionales (pt3-prof) - en prototipo es select de profesional
    const profSel = document.getElementById('pt3-prof');
    if (profSel) { profSel.innerHTML = '<option value="prof-1">Dra. Ana Torres - Medicina y Estética</option><option value="prof-2">Dr. Luis Herrera - Dermatología</option>'; }
    // El wizard de servicio esta en pasos, aqui solo logueamos
    console.log('PT-3 servicios disponibles', servs);
  } catch { toast('No se pudo conectar con el servidor. Inténtalo de nuevo.'); }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = getUser();
    // Datos del wizard: fecha y profesional vienen de pasos 1 y 2
    const fecha = document.getElementById('pt3-fecha')?.value || '2026-11-16';
    const hora_inicio = '10:00'; // En prototipo, la hora se elige en paso 2 - aqui se toma del resumen
    // Intentar leer hora del resumen si existe
    const resumenHora = document.getElementById('pt3ResumenHora')?.textContent || '';
    const horaMatch = resumenHora.match(/(\d{2}:\d{2})/);
    const horaFinal = horaMatch ? horaMatch[1] : hora_inicio;
    const data = {
      client_id: user?.id || 'usr-4',
      professional_id: document.getElementById('pt3-prof')?.value || 'prof-1',
      service_id: 'srv-1', // Corte + Color por defecto, cambiar segun paso 1 si lo mapeas
      fecha,
      hora_inicio: horaFinal,
      hora_fin: '11:00',
      email: document.getElementById('pt3-email')?.value,
      nombre: document.getElementById('pt3-nombre')?.value,
      monto_total: 120,
      monto_sena: 36
    };
    try {
      const cita = await appointmentsService.createAppointment(data, user?.id || 'usr-4', user?.rol || 'CLIENTE');
      localStorage.setItem('lastAppointment', JSON.stringify(cita));
      toast('Pre-reserva creada. Tienes 10 minutos para pagar.');
      if (typeof window.irA === 'function') window.irA('pt4');
      else location.hash = '#pt4';
    } catch (err) {
      // 409 se queda en PT-3, no avanza - regla Paso 2
      toast(err.message || 'No se pudo conectar con el servidor. Inténtalo de nuevo.');
    }
  });
}

async function initPT4() {
  const form = document.getElementById('pt4Form');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = getUser();
    const last = JSON.parse(localStorage.getItem('lastAppointment') || '{}');
    const citaId = last.id || 'apt-3';
    try {
      const pago = await paymentsService.createPayment({ appointment_id: citaId, monto: 36, estado: 'APROBADO', metodo_pago: 'TARJETA_CREDITO' }, user?.id || 'usr-4', user?.rol || 'CLIENTE');
      toast('Pago aprobado. Cita confirmada.');
      const ok = document.getElementById('pt4Success'); if (ok) ok.classList.remove('hidden');
    } catch (err) { toast(err.message); }
  });
  const failBtn = document.getElementById('pt4Fail');
  if (failBtn) failBtn.onclick = () => toast('El pago no pudo procesarse. Intenta con otra tarjeta de prueba.');
}

// ========== PASO 5.4 - PT-6, PT-7, PT-8, PT-5 ==========
async function initPT6() {
  const form = document.getElementById('pt6Form');
  if (!form) return;
  try {
    const citas = await appointmentsService.getAppointments({ professional_id: 'prof-1' });
    const sel = document.getElementById('pt6-cita');
    if (sel) sel.innerHTML = citas.map(c => `<option value="${c.id}">${c.fecha} ${c.hora_inicio} - ${c.estado}</option>`).join('');
    if (!citas.length) toast('No tienes citas para modificar.');
  } catch { toast('No se pudo conectar con el servidor. Inténtalo de nuevo.'); }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = getUser();
    const id = document.getElementById('pt6-cita')?.value;
    const nuevaFecha = document.getElementById('pt6-fecha')?.value || '2026-11-16';
    const nuevaHora = document.getElementById('pt6-hora')?.value || '11:00';
    const motivo = document.getElementById('pt6-motivo')?.value;
    try {
      await appointmentsService.updateAppointment(id, { fecha: nuevaFecha, hora_inicio: nuevaHora, professional_id: 'prof-1', motivo_cancelacion: motivo }, user?.id || 'usr-1', user?.rol || 'ADMIN');
      toast('Cita reprogramada con éxito. Se liberó el horario anterior.');
    } catch (err) { toast(err.message); }
  });
}

async function initPT7() {
  const form = document.getElementById('pt7Form');
  if (!form) return;
  try {
    const cola = await waitlistService.getWaitlist('prof-1');
    console.log('PT-7 cola', cola);
    if (!cola.length) toast('Nadie está en espera. Cuando alguien se inscriba, aparecerá aquí.');
  } catch { toast('No se pudo conectar con el servidor. Inténtalo de nuevo.'); }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = getUser();
    const data = {
      client_id: user?.id || 'usr-7',
      professional_id: 'prof-1',
      service_id: document.getElementById('pt7-serv')?.value || 'srv-1',
      fecha_deseada: document.getElementById('pt7-desde')?.value || '2026-11-16',
      email: document.getElementById('pt7-email')?.value,
      nombre: document.getElementById('pt7-nombre')?.value
    };
    try {
      await waitlistService.createWaitlistEntry(data, user?.id || 'usr-7', user?.rol || 'CLIENTE');
      toast('Te inscribimos en lista de espera. Te avisaremos por correo si se libera un cupo.');
      form.reset();
    } catch (err) { toast(err.message); }
  });
}

async function initPT8() {
  const form = document.getElementById('pt8Form');
  if (!form) return;
  try {
    const pols = await policiesService.getPolicies('prof-1');
    if (pols.length) {
      const p = pols[0];
      const a = document.getElementById('pt8-anticip'); if (a) a.value = p.anticipacion_horas;
      const d = document.getElementById('pt8-defecto'); if (d) d.value = p.porcentaje_sena_default;
      const r = document.getElementById('pt8-riesgo'); if (r) r.value = p.porcentaje_sena_alto_riesgo;
      const u = document.getElementById('pt8-umbral'); if (u) u.value = p.umbral_no_shows;
      localStorage.setItem('policyId', p.id);
    }
  } catch { toast('No se pudo conectar con el servidor. Inténtalo de nuevo.'); }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = getUser();
    const id = localStorage.getItem('policyId') || 'pol-1';
    const data = {
      anticipacion_horas: Number(document.getElementById('pt8-anticip')?.value),
      porcentaje_sena_default: Number(document.getElementById('pt8-defecto')?.value),
      porcentaje_sena_alto_riesgo: Number(document.getElementById('pt8-riesgo')?.value),
      umbral_no_shows: Number(document.getElementById('pt8-umbral')?.value)
    };
    try {
      await policiesService.updatePolicy(id, data, user?.id || 'usr-2', user?.rol || 'PROFESIONAL');
      toast('Política guardada con éxito.');
    } catch (err) { toast(err.message); }
  });
}

// Init general - un form a la vez, si uno falla los demas siguen
document.addEventListener('DOMContentLoaded', async () => {
  await initLogin();
  await loadDashboard();
  await initPT1();
  await initPT2();
  await initPT3();
  await initPT4();
  await initPT6();
  await initPT7();
  await initPT8();
  console.log('Paso 5: todos los formularios conectados');
});
