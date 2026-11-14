// frontend/js/main.js - CORREGIDO Paso 1 - Deyvis Daniel Huayna Cjuro
// Cambios Paso 1:
// 1. Ya NO usa import estatico arriba. Si un servicio falla, antes TODO main.js moria.
//    Ahora carga servicios con import() dinamico y si falla usa fetch directo.
// 2. Domingo = 7 (antes 0, violaba CHECK de schema.sql).
// 3. PT-3 y PT-4 ya no usan datos fijos srv-1 / 120 / 36. Leen el servicio y la cita real.
// 4. Login ya no hace fallback a rol. Solo por email.
// 5. PT-5 normaliza hora a HH:MM y tiene guard anti-duplicado en servicio + en main.
// 6. Todos los forms usan captura true para ganarle al prototipo.
// 7. Dashboard ya pinta las citas en el DOM, no solo console.log.

const API = 'http://localhost:3000';

// --- Servicios: se intentan cargar, si fallan se usa fetch directo ---
let S = {};
async function loadServices() {
    const tries = [
        ['auth', './services/auth.service.js'],
        ['schedules', './services/schedules.service.js'],
        ['services', './services/services.service.js'],
        ['appointments', './services/appointments.service.js'],
        ['payments', './services/payments.service.js'],
        ['waitlist', './services/waitlist.service.js'],
        ['policies', './services/policies.service.js'],
    ];
    for (const [key, path] of tries) {
        try { S[key] = await import(path); }
        catch (e) { console.warn(`Servicio ${key} no cargo por import, uso fetch directo`, e.message); S[key] = null; }
    }
    console.log('AgendaPro conectado a', API);
}

function toast(msg) {
    if (typeof window.mostrarToast === 'function') return window.mostrarToast(msg);
    const el = document.getElementById('toastText');
    if (el) { el.textContent = msg; document.getElementById('toast')?.classList.add('show'); setTimeout(() => document.getElementById('toast')?.classList.remove('show'), 3000); }
    else alert(msg);
}
function getUser() {
    try { return JSON.parse(localStorage.getItem('currentUser') || 'null'); } catch { return null; }
}
function setBtnLoading(btn, loading, textLoading) {
    if (!btn) return;
    btn.disabled = loading;
    if (loading) { btn.dataset.orig = btn.textContent; btn.textContent = textLoading; }
    else if (btn.dataset.orig) btn.textContent = btn.dataset.orig;
}
function normHora(h) { return (h || '').toString().slice(0, 5); }
function hayTraslape(a_inicio, a_fin, b_inicio, b_fin) { return a_inicio < b_fin && b_inicio < a_fin; }

// --- Helpers fetch directo (fallback si el servicio no cargo) ---
async function fetchJSON(url, opts) {
    const r = await fetch(url, { cache: 'no-store', ...(opts || {}) });
    if (!r.ok) { let j = {}; try { j = await r.json(); } catch { } throw new Error(j?.error?.message || 'No se pudo conectar con el servidor. Inténtalo de nuevo.'); }
    return r.json();
}
async function getAppointmentsFallback(filters = {}) {
    const p = new URLSearchParams();
    if (filters.professional_id) p.append('professional_id', filters.professional_id);
    if (filters.fecha) p.append('fecha', filters.fecha);
    const qs = p.toString();
    return fetchJSON(`${API}/appointments${qs ? '?' + qs : ''}`);
}
async function getServicesFallback(prof = 'prof-1') {
    return fetchJSON(`${API}/services?professional_id=${prof}`);
}

// ========== LOGIN + DASHBOARD ==========
async function initLogin() {
    const form = document.getElementById('loginForm');
    if (!form) return;
    try {
        let users = [];
        if (S.auth) users = await S.auth.getTestUsers();
        else users = await fetchJSON(`${API}/users`);
        console.log('Login: usuarios de prueba cargados', users.length);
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
        e.stopImmediatePropagation();
        const email = document.getElementById('email')?.value.trim();
        const roleRaw = document.getElementById('role')?.value || '';
        // CORREGIDO Paso 3e LOGIN: normalizar rol del prototipo
        // El select dice "Administrador / Recepción — ve todo", no "ADMIN".
        // Sin normalizar, "ADMIN" !== "Administrador" y tiraba "El rol no coincide",
        // y el catch lo convertía en "No se pudo conectar..." aunque la API sí respondía.
        function normRol(v) {
            const s = (v || '').toUpperCase();
            if (s.includes('ADMIN') || s.includes('RECEPC') || s.includes('ADMINISTRADOR')) return 'ADMIN';
            if (s.includes('PROFESIONAL') || s.includes('PROFESIONAL') || s.includes('ESPECIALISTA')) return 'PROFESIONAL';
            if (s.includes('CLIENTE')) return 'CLIENTE';
            return (v || '').toUpperCase().trim();
        }
        const role = normRol(roleRaw);
        console.log('Login: email', email, 'rol select raw', roleRaw, '-> norm', role);
        const btn = form.querySelector('button[type="submit"]');
        setBtnLoading(btn, true, 'Cargando usuarios...');
        try {
            let users = [];
            if (S.auth) users = await S.auth.getTestUsers();
            else users = await fetchJSON(`${API}/users`);
            // CORREGIDO: solo por email, sin fallback a rol
            const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
            if (!user) throw new Error('Usuario no encontrado');
            if (role && user.rol !== role) throw new Error('El rol no coincide con este usuario.');
            localStorage.setItem('currentUser', JSON.stringify(user));
            const nameEl = document.getElementById('userName'); if (nameEl) nameEl.textContent = user.nombre;
            const roleEl2 = document.getElementById('userRole'); if (roleEl2) roleEl2.textContent = user.rol;
            toast(`Bienvenido ${user.nombre}`);
            if (typeof window.irA === 'function') window.irA('dashboard');
            else location.hash = '#dashboard';
            await loadDashboard();
        } catch (err) {
            // CORREGIDO Paso 3e: mostrar el error real, no siempre "No se pudo conectar"
            // Solo es error de conexión si es Failed to fetch / NetworkError
            const esConexion = /fetch|network|Failed|ECONNREFUSED|No se pudo conectar/i.test(err.message || '');
            const msgReal = esConexion ? 'No se pudo conectar con el servidor. Inténtalo de nuevo.' : (err.message || 'Error al ingresar');
            console.log('Login error real:', err.message, '-> mostrado:', msgReal);
            const errEl = document.getElementById('loginErrorText');
            if (errEl) { errEl.textContent = msgReal; document.getElementById('loginError')?.classList.remove('hidden'); }
            toast(msgReal);
        } finally { setBtnLoading(btn, false); }
    }, true);
}

async function loadDashboard() {
    try {
        let citas = [];
        if (S.appointments) citas = await S.appointments.getAppointmentsToday('2026-11-16');
        else citas = await getAppointmentsFallback({ fecha: '2026-11-16' });
        console.log('Dashboard: citas de hoy', citas);
        // CORREGIDO: ahora si pinta en el DOM si existe contenedor
        const cont = document.getElementById('dashboardCitas') || document.getElementById('citasHoy') || document.getElementById('dashboardCitasList');
        if (cont && citas.length) {
            cont.innerHTML = citas.map(c => `<div class="card"><b>${c.fecha} ${normHora(c.hora_inicio)}</b> - ${c.estado} - S/ ${c.monto_total}</div>`).join('');
        }
        if (!citas.length) toast('No tienes citas para hoy. Cuando agendes una, aparecerá aquí.');
    } catch (e) { toast('No se pudo cargar las citas. Inténtalo de nuevo.'); }
}

// ========== PT-1 ==========
async function initPT1() {
    const form = document.getElementById('pt1Form');
    if (!form) return;
    try {
        let jornadas = [];
        if (S.schedules) jornadas = await S.schedules.getSchedules('prof-1');
        else jornadas = await fetchJSON(`${API}/schedules?professional_id=prof-1`);
        console.log('PT-1 jornadas', jornadas);
        if (!jornadas.length) toast('Aún no tienes jornadas. Crea tu primera jornada arriba.');
    } catch { toast('No se pudo conectar con el servidor. Inténtalo de nuevo.'); }
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        e.stopPropagation();
        const user = getUser();
        const diaRaw = document.getElementById('pt1-dia')?.value || '1';
        // CORREGIDO: Domingo = 7, no 0. Lunes a Viernes = 5 dias, no 1.
        const mapaDia = { 'Lunes': 1, 'Martes': 2, 'Miércoles': 3, 'Miercoles': 3, 'Jueves': 4, 'Viernes': 5, 'Sábado': 6, 'Sabado': 6, 'Domingo': 7 };
        const hora_inicio = document.getElementById('pt1-inicio')?.value;
        const hora_fin = document.getElementById('pt1-fin')?.value;
        const intervalo = Number(document.getElementById('pt1-intervalo')?.value || 30);
        const es_bloqueo = !!document.getElementById('pt1-bloqueo')?.checked;
        try {
            if (diaRaw === 'Lunes a Viernes') {
                // Crea 5 jornadas, una por dia
                for (let d = 1; d <= 5; d++) {
                    const data = { professional_id: 'prof-1', dia_semana: d, hora_inicio, hora_fin, intervalo_default_min: intervalo, es_bloqueo, activo: true };
                    if (S.schedules) await S.schedules.createSchedule(data, user?.id || 'usr-1', user?.rol || 'ADMIN');
                    else await fetchJSON(`${API}/schedules`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-User-Id': user?.id || 'usr-1', 'X-User-Role': user?.rol || 'ADMIN' }, body: JSON.stringify(data) });
                }
                toast('Jornada guardada con éxito. Se crearon 5 días.');
            } else {
                const dia_semana = mapaDia[diaRaw] ?? Number(diaRaw) ?? 1;
                const data = { professional_id: 'prof-1', dia_semana, hora_inicio, hora_fin, intervalo_default_min: intervalo, es_bloqueo, activo: true };
                if (S.schedules) await S.schedules.createSchedule(data, user?.id || 'usr-1', user?.rol || 'ADMIN');
                else await fetchJSON(`${API}/schedules`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-User-Id': user?.id || 'usr-1', 'X-User-Role': user?.rol || 'ADMIN' }, body: JSON.stringify(data) });
                toast('Jornada guardada con éxito.');
            }
            form.reset();
        } catch (err) { toast(err.message || 'No se pudo conectar con el servidor. Inténtalo de nuevo.'); }
    }, true);
}

// ========== PT-2 ==========
async function initPT2() {
    try {
        let servs = [];
        if (S.services) servs = await S.services.getServices('prof-1');
        else servs = await getServicesFallback('prof-1');
        const grid = document.getElementById('serviciosGrid');
        if (grid && servs.length) {
            grid.innerHTML = servs.map(s => `<div class="card"><b>${s.nombre}</b><br>S/ ${s.precio} - Seña ${s.porcentaje_sena}% - ${s.duracion_min} min</div>`).join('');
        }
    } catch { toast('No se pudo conectar con el servidor. Inténtalo de nuevo.'); }
    if (window.__pt2Listener) return;
    window.__pt2Listener = true;
    document.querySelectorAll('button').forEach(b => {
        if (b.textContent.includes('Guardar servicio')) { b.removeAttribute('onclick'); b.onclick = null; }
    });
    document.addEventListener('submit', async (e) => {
        if (e.target.id !== 'pt2Form') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        e.stopPropagation();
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
            if (S.services) await S.services.createService(data, user?.id || 'usr-2', user?.rol || 'PROFESIONAL');
            else await fetchJSON(`${API}/services`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-User-Id': user?.id || 'usr-2', 'X-User-Role': user?.rol || 'PROFESIONAL' }, body: JSON.stringify(data) });
            toast('Servicio creado con éxito.');
            e.target.reset();
            let servs2 = [];
            if (S.services) servs2 = await S.services.getServices('prof-1');
            else servs2 = await getServicesFallback('prof-1');
            const grid2 = document.getElementById('serviciosGrid');
            if (grid2) grid2.innerHTML = servs2.map(s => `<div class="card"><b>${s.nombre}</b><br>S/ ${s.precio} - Seña ${s.porcentaje_sena}% - ${s.duracion_min} min</div>`).join('');
        } catch (err) { toast(err.message); }
    }, true);
}

// ========== PT-3 + PT-4 ==========
async function initPT3() {
    const form = document.getElementById('pt3Form');
    if (!form) return;
    try {
        let servs = [];
        if (S.services) servs = await S.services.getServices('prof-1');
        else servs = await getServicesFallback('prof-1');
        const profSel = document.getElementById('pt3-prof');
        if (profSel) { profSel.innerHTML = '<option value="prof-1">Dra. Ana Torres - Medicina y Estética</option><option value="prof-2">Dr. Luis Herrera - Dermatología</option>'; }
        // CORREGIDO: llenar select de servicios con datos reales, no fijo
        const servSel = document.getElementById('pt3-serv') || document.getElementById('pt3-servicio');
        if (servSel && servs.length) {
            servSel.innerHTML = servs.filter(s => s.activo !== false).map(s => `<option value="${s.id}" data-precio="${s.precio}" data-sena="${s.porcentaje_sena}" data-duracion="${s.duracion_min || 60}">${s.nombre} - S/ ${s.precio} · ${s.duracion_min || 60} min</option>`).join('');
        }
        console.log('PT-3 servicios disponibles', servs);
    } catch { toast('No se pudo conectar con el servidor. Inténtalo de nuevo.'); }

    // CORREGIDO Paso 3h SLOTS: pintar Ocupado con la API, no con datos fijos del index.html
    // Antes los slots estaban puestos a mano en index.html: 09:30 y 11:30 Ocupado, resto Libre.
    // Por eso 10:00 salía Libre aunque se cruzaba con Carlos Peña 10:30-11:00 (60 min).
    // Ahora se calcula traslape real: slot 10:00-11:00 vs cita 10:30-11:00 => Ocupado.
    async function pintarSlots() {
        const prof = document.getElementById('pt3-prof')?.value || 'prof-1';
        let fecha = document.getElementById('pt3-fecha')?.value || '2026-11-16';
        if (fecha.includes('/')) { const [d, m, y] = fecha.split('/'); fecha = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`; }
        const servSel = document.getElementById('pt3-serv') || document.getElementById('pt3-servicio');
        let dur = Number(servSel?.selectedOptions?.[0]?.dataset?.duracion || 60);
        if (!dur || isNaN(dur)) dur = 60;
        let citas = [];
        try {
            if (S.appointments) citas = await S.appointments.getAppointments({ professional_id: prof, fecha });
            else citas = await getAppointmentsFallback({ professional_id: prof, fecha });
        } catch { return; }
        const ocupadas = citas.filter(a => a.estado === 'CONFIRMADA' || a.estado === 'PENDIENTE_PAGO');
        console.log('PT-3 pintarSlots dur', dur, 'citas ocupadas', ocupadas.map(a => a.hora_inicio + '-' + a.hora_fin + ' ' + a.estado));
        document.querySelectorAll('.slot[data-slot]').forEach(btn => {
            const inicio = normHora(btn.dataset.slot || btn.getAttribute('data-slot'));
            const [hh, mm] = inicio.split(':').map(Number);
            const total = hh * 60 + mm + dur;
            const fin = String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
            const choca = ocupadas.some(a => hayTraslape(inicio, fin, normHora(a.hora_inicio), normHora(a.hora_fin || a.hora_inicio)));
            const small = btn.querySelector('small');
            if (choca) {
                btn.disabled = true;
                btn.classList.remove('selected', 'Seleccionado');
                btn.classList.add('ocupado');
                btn.style.opacity = '0.5';
                if (small) small.textContent = 'Ocupado';
            } else {
                btn.disabled = false;
                btn.classList.remove('ocupado');
                btn.style.opacity = '1';
                if (small && small.textContent.trim() === 'Ocupado') small.textContent = 'Libre';
                // Si era el seleccionado y ahora está libre, dejarlo como estaba
            }
        });
    }
    // Pintar al entrar y cuando cambie prof / fecha / servicio
    pintarSlots();
    document.getElementById('pt3-prof')?.addEventListener('change', pintarSlots);
    document.getElementById('pt3-fecha')?.addEventListener('change', pintarSlots);
    document.getElementById('pt3-serv')?.addEventListener('change', pintarSlots);
    document.getElementById('pt3-servicio')?.addEventListener('change', pintarSlots);
    // Si el usuario hace click en un slot, el prototipo cambia .selected y el resumen; repintar no borra el seleccionado libre
    document.querySelectorAll('.slot[data-slot]').forEach(b => b.addEventListener('click', () => setTimeout(pintarSlots, 50)));

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        const user = getUser();
        const fechaInput = document.getElementById('pt3-fecha')?.value || document.querySelector('input[type="date"]')?.value || '2026-11-16';
        let fecha = fechaInput;
        if (fecha.includes('/')) { const [d, m, y] = fecha.split('/'); fecha = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`; }
        const resumenHora = document.getElementById('pt3ResumenHora')?.textContent || '';
        const horaMatch = resumenHora.match(/(\d{2}:\d{2})/);
        // CORREGIDO Paso 3h: el prototipo usa .selected (minúscula) y a veces .Seleccionado (mayúscula). Buscar ambos.
        const horaBtn = (document.querySelector('.slot.selected') || document.querySelector('.slot.Seleccionado') || document.querySelector('.Seleccionado'))?.textContent?.trim().slice(0, 5);
        const horaFinal = normHora(horaBtn || (horaMatch ? horaMatch[1] : '10:00'));
        // CORREGIDO: usar duración real del servicio, no 60 fijo. Corte+Color 60, Consulta 30, Limpieza 45.
        const servSel0 = document.getElementById('pt3-serv') || document.getElementById('pt3-servicio');
        const durReal = Number(servSel0?.selectedOptions?.[0]?.dataset?.duracion || 60) || 60;
        const [hh, mm] = horaFinal.split(':').map(Number);
        const finDate = new Date(0, 0, 0, hh, mm + durReal);
        const hora_fin = `${String(finDate.getHours()).padStart(2, '0')}:${String(finDate.getMinutes()).padStart(2, '0')}`;
        // CORREGIDO: leer servicio real del select, no srv-1 fijo
        const servSel = document.getElementById('pt3-serv') || document.getElementById('pt3-servicio');
        const service_id = servSel?.value || 'srv-1';
        let monto_total = 120, porcentaje_sena = 30;
        if (servSel?.selectedOptions?.[0]) {
            monto_total = Number(servSel.selectedOptions[0].dataset.precio || 120);
            porcentaje_sena = Number(servSel.selectedOptions[0].dataset.sena || 30);
        } else {
            // Si no hay select, buscar el servicio en la API
            try {
                const all = S.services ? await S.services.getServices('prof-1') : await getServicesFallback('prof-1');
                const srv = all.find(s => s.id === service_id);
                if (srv) { monto_total = Number(srv.precio); porcentaje_sena = Number(srv.porcentaje_sena); }
            } catch { }
        }
        const monto_sena = Math.round(monto_total * porcentaje_sena / 100 * 100) / 100;
        const data = {
            client_id: user?.id || 'usr-4',
            professional_id: document.getElementById('pt3-prof')?.value || 'prof-1',
            service_id, fecha, hora_inicio: horaFinal, hora_fin,
            email: document.getElementById('pt3-email')?.value,
            nombre: document.getElementById('pt3-nombre')?.value,
            monto_total, monto_sena
        };
        try {
            let cita;
            if (S.appointments) cita = await S.appointments.createAppointment(data, user?.id || 'usr-4', user?.rol || 'CLIENTE');
            else {
                // Fallback con chequeo 409 en frontend
                const ex = await getAppointmentsFallback({ professional_id: data.professional_id, fecha: data.fecha });
                const conflicto = ex.find(a => (a.estado === 'CONFIRMADA' || a.estado === 'PENDIENTE_PAGO') && hayTraslape(data.hora_inicio, data.hora_fin, normHora(a.hora_inicio), normHora(a.hora_fin)));
                if (conflicto) throw new Error('Ese horario se cruza con una cita confirmada. Elige otro bloque.');
                const ahora = new Date(); const exp = new Date(ahora.getTime() + 10 * 60 * 1000).toISOString();
                // CORREGIDO Paso 3h: sin pre-reserve, json-server v1 no tiene esa ruta
                cita = await fetchJSON(`${API}/appointments`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-User-Id': user?.id || 'usr-4', 'X-User-Role': user?.rol || 'CLIENTE' }, body: JSON.stringify({ ...data, estado: 'PENDIENTE_PAGO', expiracion_pre_reserva: exp, created_by: user?.id || 'usr-4', updated_by: user?.id || 'usr-4', created_at: ahora.toISOString(), updated_at: ahora.toISOString() }) });
            }
            localStorage.setItem('lastAppointment', JSON.stringify(cita));
            toast('Pre-reserva creada. Tienes 10 minutos para pagar.');
            const btnPago = document.querySelector('#pt4Form button[type="submit"]');
            if (btnPago) { btnPago.disabled = false; btnPago.textContent = `Pagar S/ ${monto_sena.toFixed(2)}`; }
            if (typeof window.irA === 'function') window.irA('pt4-pago');
            else location.hash = '#/pt4-pago';
        } catch (err) { toast(err.message || 'No se pudo conectar con el servidor. Inténtalo de nuevo.'); }
    }, true);
}

async function initPT4() {
    const form = document.getElementById('pt4Form');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        const btn = form.querySelector('button[type="submit"]');
        if (btn) { btn.disabled = true; btn.textContent = 'Procesando pago...'; }
        const user = getUser();
        const last = JSON.parse(localStorage.getItem('lastAppointment') || '{}');
        const citaId = last.id || 'apt-3';
        // CORREGIDO: monto real de la cita, no 36 fijo
        const monto = Number(last.monto_sena || 36);
        try {
            let pago;
            if (S.payments) pago = await S.payments.createPayment({ appointment_id: citaId, monto, estado: 'APROBADO', metodo_pago: 'TARJETA_CREDITO' }, user?.id || 'usr-4', user?.rol || 'CLIENTE');
            else pago = await fetchJSON(`${API}/payments`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-User-Id': user?.id || 'usr-4', 'X-User-Role': user?.rol || 'CLIENTE' }, body: JSON.stringify({ appointment_id: citaId, monto, estado: 'APROBADO', metodo_pago: 'TARJETA_CREDITO' }) });
            if (btn) { btn.textContent = 'Pagado ✓'; }
            toast('Pago aprobado. Cita confirmada.');
            const ok = document.getElementById('pt4Success'); if (ok) ok.classList.remove('hidden');
        } catch (err) {
            if (btn) { btn.disabled = false; btn.textContent = 'Pagar'; } toast(err.message);
        }
    }, true);
    const failBtn = document.getElementById('pt4Fail');
    if (failBtn) failBtn.onclick = () => toast('El pago no pudo procesarse. Intenta con otra tarjeta de prueba.');
}

// ========== PT-5 - CORREGIDO Paso 3c: nombres EXACTOS del prototipo ==========
// Prototipo usa:
//   Marcar Atendida -> onclick="marcarCheckin(2,'Atendida')"
//   Marcar No-Show  -> onclick="abrirModal('Marcar No-Show', 'Carlos Peña...', 'No-Show registrado. El historial de Carlos Peña ahora es 2 no-shows.')"
//   y el boton Confirmar del modal solo hace mostrarToast(confirmMsg), sin PATCH.
// Por eso el fix anterior fallo: sobreescribia marcarNoShow que NO existe.
// Ahora sobreescribimos window.marcarCheckin y window.abrirModal, que son los que el onclick busca.
async function initPT5() {
    let citas = [];
    try {
        if (S.appointments) citas = await S.appointments.getAppointments({ fecha: '2026-11-16', professional_id: 'prof-1' });
        else citas = await getAppointmentsFallback({ fecha: '2026-11-16', professional_id: 'prof-1' });
        console.log('PT-5 citas de hoy', citas);
    } catch { toast('No se pudo conectar con el servidor. Inténtalo de nuevo.'); }

    // Carlos Peña es data-estado="2" en el HTML, y apt-2 en la API
    function citaCarlos() {
        // CORREGIDO Paso 3g PT-5: NO usar "cualquier CONFIRMADA" como fallback.
        // Antes: si apt-2 no estaba en la lista de hoy (porque lo reprogramaste a 2026-11-17),
        // agarraba la primera CONFIRMADA, que ahora es la 10:00 uVwll7B3Hk que creaste en PT-3.
        // Y al borrarla, PT-5 intentaba fetch /appointments/uVwll7B3Hk y daba 404 de main.js:53.
        // Ahora: solo apt-2 o 10:30. Si no está, devuelve null y hacerNoShow lo busca directo por /appointments/apt-2.
        return citas.find(c => c.id === 'apt-2') || citas.find(c => normHora(c.hora_inicio) === '10:30' && c.id === 'apt-2') || citas.find(c => c.id === 'apt-2' || (normHora(c.hora_inicio) === '10:30' && (c.client_id === 'usr-5' || c.client_id === 'usr-6'))) || null;
    }
    function cardCarlos() {
        const badge = document.querySelector('[data-estado="2"]');
        return badge ? badge.closest('div[style*="border"]')?.parentElement || badge.closest('.card') || badge.parentElement : null;
    }
    function normTxt(s) { return (s || '').replace(/\s+/g, ' ').trim(); }
    function deshabilitarCardCarlos() {
        const badge = document.querySelector('[data-estado="2"]');
        if (!badge) return;
        let card = badge;
        for (let i = 0; i < 6; i++) { if (card.parentElement) card = card.parentElement; if (card.querySelectorAll('button').length >= 2) break; }
        card.querySelectorAll('button').forEach(b => {
            const t = normTxt(b.textContent);
            // CORREGIDO Paso 3d: usar texto normalizado, el HTML tiene salto de linea en "Marcar\n No-Show"
            if (t.includes('Marcar Atendida') || t.includes('Marcar No-Show') || t.includes('No-Show')) {
                b.disabled = true;
                b.style.opacity = '0.5';
                b.style.pointerEvents = 'none';
            }
        });
    }
    function yaRegistradaPorBadge() {
        const badge = document.querySelector('[data-estado="2"]');
        if (!badge) return false;
        const t = normTxt(badge.textContent);
        return t === 'No-Show' || t === 'Atendida' || t === 'NO_SHOW' || t === 'ATENDIDA';
    }

    async function hacerCheckin() {
        // CORREGIDO Paso 3d: si el badge ya dice Atendida/No-Show, es duplicado aunque citas[] falle
        if (yaRegistradaPorBadge()) { toast('Esta cita ya fue registrada.'); deshabilitarCardCarlos(); return; }
        let cita = citaCarlos();
        if (!cita) {
            // Fallback: buscar apt-2 directo en API, no depender solo de citas[]
            try { cita = await fetchJSON(`${API}/appointments/apt-2`); } catch { toast('No se encontró la cita.'); return; }
        }
        if (cita.estado === 'ATENDIDA' || cita.estado === 'NO_SHOW') { toast('Esta cita ya fue registrada.'); deshabilitarCardCarlos(); return; }
        try {
            const actual = await fetchJSON(`${API}/appointments/${cita.id}`);
            if (actual.estado === 'ATENDIDA' || actual.estado === 'NO_SHOW') { toast('Esta cita ya fue registrada.'); cita.estado = actual.estado; const bdg = document.querySelector('[data-estado="2"]'); if (bdg) { bdg.textContent = actual.estado === 'NO_SHOW' ? 'No-Show' : 'Atendida'; } deshabilitarCardCarlos(); return; }
            if (S.appointments) await S.appointments.checkInAppointment(cita.id, getUser()?.id || 'usr-1', getUser()?.rol || 'ADMIN');
            else await fetchJSON(`${API}/appointments/${cita.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ estado: 'ATENDIDA' }) });
            toast('Check-in registrado. Cita marcada como Atendida.');
            cita.estado = 'ATENDIDA';
            const badge = document.querySelector('[data-estado="2"]');
            if (badge) { badge.textContent = 'Atendida'; badge.className = 'badge b-ok'; }
            deshabilitarCardCarlos();
        } catch (err) { toast(err.message); }
    }

    async function hacerNoShow() {
        // CORREGIDO Paso 3d: badge manda, no citas[]
        if (yaRegistradaPorBadge()) { toast('Esta cita ya fue registrada.'); deshabilitarCardCarlos(); return; }
        let cita = citaCarlos();
        // CORREGIDO Paso 3g: si citaCarlos devolvió una cita que no es apt-2 (ej. la 10:00 uVwll7B3Hk), forzar apt-2
        if (cita && cita.id !== 'apt-2') {
            console.log('PT-5: citaCarlos devolvió', cita.id, 'pero debe ser apt-2, forzando fetch apt-2');
            cita = null;
        }
        if (!cita) {
            try { cita = await fetchJSON(`${API}/appointments/apt-2`); } catch { toast('No se encontró la cita.'); return; }
        }
        if (cita.estado === 'ATENDIDA' || cita.estado === 'NO_SHOW') { toast('Esta cita ya fue registrada.'); deshabilitarCardCarlos(); return; }
        try {
            const actual = await fetchJSON(`${API}/appointments/${cita.id}`);
            if (actual.estado === 'ATENDIDA' || actual.estado === 'NO_SHOW') { toast('Esta cita ya fue registrada.'); cita.estado = actual.estado; const bdg = document.querySelector('[data-estado="2"]'); if (bdg) { bdg.textContent = actual.estado === 'NO_SHOW' ? 'No-Show' : 'Atendida'; } deshabilitarCardCarlos(); return; }
            if (S.appointments) await S.appointments.noShowAppointment(cita.id, getUser()?.id || 'usr-1', getUser()?.rol || 'ADMIN');
            else await fetchJSON(`${API}/appointments/${cita.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ estado: 'NO_SHOW' }) });
            // Toast NUESTRO, no el del prototipo
            toast('No-Show registrado. Se actualizó el historial.');
            cita.estado = 'NO_SHOW';
            const badge = document.querySelector('[data-estado="2"]');
            if (badge) { badge.textContent = 'No-Show'; badge.className = 'badge b-err'; }
            deshabilitarCardCarlos();
        } catch (err) { toast(err.message); }
    }

    // Guardar originales para otros modales que NO son No-Show
    const origAbrirModal = window.abrirModal;
    const origMarcarCheckin = window.marcarCheckin;

    // 1) Sobreescribir Marcar Atendida
    window.marcarCheckin = async function (n, estado) {
        console.log('PT-5 interceptado marcarCheckin', n, estado);
        if (n === 2 || estado === 'Atendida') { await hacerCheckin(); return false; }
        // Si algun otro n aparece, usar original
        if (origMarcarCheckin) return origMarcarCheckin(n, estado);
    };

    // 2) Sobreescribir abrirModal SOLO para No-Show, los demas modales siguen igual
    let pendingModal = null;
    window.abrirModal = function (titulo, texto, confirmMsg) {
        console.log('PT-5 interceptado abrirModal', titulo);
        if (titulo && titulo.includes('Marcar No-Show')) {
            pendingModal = { titulo, texto, confirmMsg, isNoShow: true };
            document.getElementById('modalTitle').textContent = titulo;
            document.getElementById('modalText').textContent = texto;
            document.getElementById('modal').classList.add('open');
            return;
        }
        // Otros modales (PT-6, PT-7, etc.) usan el original
        pendingModal = { titulo, texto, confirmMsg, isNoShow: false };
        if (origAbrirModal) return origAbrirModal(titulo, texto, confirmMsg);
        document.getElementById('modalTitle').textContent = titulo;
        document.getElementById('modalText').textContent = texto;
        document.getElementById('modal').classList.add('open');
    };

    // 3) Clonar el boton Confirmar del modal para borrar su listener viejo
    // El listener viejo es: if (modalAction) modalAction() -> solo toast simulado
    // El nuevo: si es No-Show hace PATCH real, si no, hace lo mismo que el prototipo
    const oldConfirm = document.getElementById('modalConfirm');
    if (oldConfirm && !oldConfirm.dataset.pt5Clonado) {
        const clon = oldConfirm.cloneNode(true);
        clon.dataset.pt5Clonado = '1';
        oldConfirm.parentNode.replaceChild(clon, oldConfirm);
        clon.addEventListener('click', async () => {
            if (!pendingModal) { document.getElementById('modal').classList.remove('open'); return; }
            const pm = pendingModal;
            pendingModal = null;
            document.getElementById('modal').classList.remove('open');
            if (pm.isNoShow) { await hacerNoShow(); }
            else { if (window.mostrarToast) window.mostrarToast(pm.confirmMsg); else toast(pm.confirmMsg); }
        });
        // Cancel tambien limpia pending
        const cancelBtn = document.getElementById('modalCancel');
        if (cancelBtn) cancelBtn.addEventListener('click', () => { pendingModal = null; });
    }
}

// ========== PT-6, PT-7, PT-8 ==========
async function initPT6() {
    const form = document.getElementById('pt6Form');
    if (!form) return;
    try {
        let citas = [];
        if (S.appointments) citas = await S.appointments.getAppointments({ professional_id: 'prof-1' });
        else citas = await getAppointmentsFallback({ professional_id: 'prof-1' });
        const sel = document.getElementById('pt6-cita');
        if (sel) sel.innerHTML = citas.map(c => `<option value="${c.id}">${c.fecha} ${normHora(c.hora_inicio)} - ${c.estado}</option>`).join('');
        if (!citas.length) toast('No tienes citas para modificar.');
    } catch { toast('No se pudo conectar con el servidor. Inténtalo de nuevo.'); }
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        const user = getUser();
        const id = document.getElementById('pt6-cita')?.value;
        const accion = document.querySelector('input[name="pt6-accion"]:checked')?.value || 'repro';
        const nuevaFecha = document.getElementById('pt6-fecha')?.value || '2026-11-16';
        const nuevaHoraRaw = document.getElementById('pt6-hora')?.value || '11:00';
        const nuevaHora = normHora(nuevaHoraRaw);
        const motivo = document.getElementById('pt6-motivo')?.value?.trim() || '';
        try {
            if (accion === 'cancel') {
                if (!motivo) throw new Error('El motivo es obligatorio para cancelar.');
                if (S.appointments) await S.appointments.updateAppointment(id, { estado: 'CANCELADA', motivo_cancelacion: motivo }, user?.id || 'usr-1', user?.rol || 'ADMIN');
                else await fetchJSON(`${API}/appointments/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-User-Id': user?.id || 'usr-1', 'X-User-Role': user?.rol || 'ADMIN' }, body: JSON.stringify({ estado: 'CANCELADA', motivo_cancelacion: motivo }) });
                toast('Cita cancelada con éxito. Se liberó el horario.');
            } else {
                const [hh, mm] = nuevaHora.split(':').map(Number);
                const finDate = new Date(0, 0, 0, hh, mm + 60);
                const hora_fin = `${String(finDate.getHours()).padStart(2, '0')}:${String(finDate.getMinutes()).padStart(2, '0')}`;
                if (S.appointments) await S.appointments.updateAppointment(id, { fecha: nuevaFecha, hora_inicio: nuevaHora, hora_fin: hora_fin, professional_id: 'prof-1' }, user?.id || 'usr-1', user?.rol || 'ADMIN');
                else await fetchJSON(`${API}/appointments/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-User-Id': user?.id || 'usr-1', 'X-User-Role': user?.rol || 'ADMIN' }, body: JSON.stringify({ fecha: nuevaFecha, hora_inicio: nuevaHora, hora_fin }) });
                toast('Cita reprogramada con éxito. Se liberó el horario anterior.');
            }
        } catch (err) { toast(err.message); }
    }, true);
}

async function initPT7() {
    const form = document.getElementById('pt7Form');
    if (!form) return;
    try {
        let cola = [];
        if (S.waitlist) cola = await S.waitlist.getWaitlist('prof-1');
        else cola = await fetchJSON(`${API}/waitlist?professional_id=prof-1`);
        console.log('PT-7 cola', cola);
        if (!cola.length) toast('Nadie está en espera. Cuando alguien se inscriba, aparecerá aquí.');
    } catch { toast('No se pudo conectar con el servidor. Inténtalo de nuevo.'); }
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        const user = getUser();
        const servRaw = document.getElementById('pt7-serv')?.value || 'srv-1';
        const mapaServ = { 'Corte + Color': 'srv-1', 'Consulta': 'srv-2', 'Limpieza facial': 'srv-3', 'Manicure': 'srv-4', 'Masaje relajante': 'srv-4' };
        const service_id = mapaServ[servRaw] || servRaw;
        const data = {
            client_id: user?.id || 'usr-7',
            professional_id: 'prof-1',
            service_id,
            fecha_deseada: document.getElementById('pt7-desde')?.value || '2026-11-16',
            email: document.getElementById('pt7-email')?.value,
            nombre: document.getElementById('pt7-nombre')?.value
        };
        try {
            if (S.waitlist) await S.waitlist.createWaitlistEntry(data, user?.id || 'usr-7', user?.rol || 'CLIENTE');
            else await fetchJSON(`${API}/waitlist`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-User-Id': user?.id || 'usr-7', 'X-User-Role': user?.rol || 'CLIENTE' }, body: JSON.stringify({ ...data, estado: 'EN_ESPERA' }) });
            toast('Te inscribimos en lista de espera. Te avisaremos por correo si se libera un cupo.');
            form.reset();
        } catch (err) { toast(err.message); }
    }, true);
}

async function initPT8() {
    const form = document.getElementById('pt8Form');
    if (!form) return;
    try {
        let pols = [];
        if (S.policies) pols = await S.policies.getPolicies('prof-1');
        else pols = await fetchJSON(`${API}/policies?professional_id=prof-1`);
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
        e.stopImmediatePropagation();
        const user = getUser();
        const id = localStorage.getItem('policyId') || 'pol-1';
        const data = {
            anticipacion_horas: Number(document.getElementById('pt8-anticip')?.value),
            porcentaje_sena_default: Number(document.getElementById('pt8-defecto')?.value),
            porcentaje_sena_alto_riesgo: Number(document.getElementById('pt8-riesgo')?.value),
            umbral_no_shows: Number(document.getElementById('pt8-umbral')?.value)
        };
        try {
            if (S.policies) await S.policies.updatePolicy(id, data, user?.id || 'usr-2', user?.rol || 'PROFESIONAL');
            else await fetchJSON(`${API}/policies/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-User-Id': user?.id || 'usr-2', 'X-User-Role': user?.rol || 'PROFESIONAL' }, body: JSON.stringify(data) });
            toast('Política guardada con éxito.');
        } catch (err) { toast(err.message); }
    }, true);
}

document.addEventListener('DOMContentLoaded', async () => {
    await loadServices();
    await initLogin();
    await loadDashboard();
    await initPT1();
    await initPT2();
    await initPT3();
    await initPT4();
    await initPT5();
    await initPT6();
    await initPT7();
    await initPT8();
    console.log('Paso 5: todos los formularios conectados');
});
