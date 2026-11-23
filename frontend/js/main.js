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

const API = 'http://localhost:3000/api';
// 3B + DEF: Bearer, nombre por email, mapa profesional
function getAuthHeadersMain(extra = {}) { try { const tk = sessionStorage.getItem('token'); return tk ? { ...extra, Authorization: `Bearer ${tk}` } : { ...extra }; } catch { return { ...extra }; } }
function getNombreCurrentUser(u) { if (!u) return 'Daniel'; const email = (u.email || '').toLowerCase(); if (email === 'daniel@agendapro.demo') return 'Daniel'; if (email === 'maria.torres@gmail.com') return 'María Torres'; if (u.nombre) return u.nombre; if (u.name) return u.name; return (u.email || 'Daniel').split('@')[0]; }
function hoyISO() { const d = new Date(); const y = d.getFullYear(); const mo = String(d.getMonth() + 1).padStart(2, '0'); const dd = String(d.getDate()).padStart(2, '0'); return `${y}-${mo}-${dd}`; }
function formatearFechaLarga(iso) { try { const [y, mo, dd] = iso.split('-'); const d = new Date(Number(y), Number(mo) - 1, Number(dd)); const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']; const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']; return `${dias[d.getDay()]} ${Number(dd)} de ${meses[Number(mo) - 1]} de ${y}`; } catch { return iso; } }
function fixMojibake(s) { if (!s || typeof s !== 'string') return s; if (!s.includes('Ã')) return s; try { return decodeURIComponent(escape(s)); } catch { return s; } }
function mapProfessionalId(v) { const s = String(v || '').toLowerCase(); if (s.includes('luis') || s.includes('herrera') || s === 'prof-2') return 'prof-2'; return 'prof-1'; }
function friendlyAppointmentError(msg) { const s = String(msg || ''); if (s.includes('appointments_professional_id_fkey') || s.includes('llave foranea') || s.includes('llave foránea')) return 'No se pudo reservar. El profesional seleccionado no es válido. Intenta de nuevo.'; if (s.includes('se cruza') || s.includes('409')) return 'Ese horario se cruza con una cita confirmada. Elige otro bloque.'; return s || 'No se pudo conectar con el servidor. Inténtalo de nuevo.'; } // 3A: base real. No sumar otro /api en servicios. URL simulada conservada en config.js MOCK_API_URL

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
    try { return JSON.parse(sessionStorage.getItem('currentUser') || 'null'); } catch { return null; }
}
function getToken() {
    try { return sessionStorage.getItem('token') || null; } catch { return null; }
}
function showLoginError(msg) {
    const errEl = document.getElementById('loginErrorText');
    if (errEl) { errEl.textContent = msg; }
    const box = document.getElementById('loginError');
    if (box) { box.style.display = 'flex'; box.classList.remove('hidden'); }
}
function hideLoginError() {
    const box = document.getElementById('loginError');
    if (box) { box.style.display = 'none'; }
}
async function doLogout() {
    try {
        if (S.auth && typeof S.auth.logout === 'function') await S.auth.logout();
        else {
            const tk = getToken();
            if (tk) { try { await fetch(`${API}/auth/logout`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` }, cache: 'no-store' }); } catch { } }
        }
    } catch { }
    try { sessionStorage.removeItem('token'); sessionStorage.removeItem('currentUser'); } catch { }
    toast('Sesión cerrada.');
    if (typeof window.irA === 'function') window.irA('login');
    else location.hash = '#/login';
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
    const token = getToken();
    const headers = { ...((opts && opts.headers) || {}) };
    if (token && !headers.Authorization && !headers.authorization) headers.Authorization = `Bearer ${token}`;
    const r = await fetch(url, { cache: 'no-store', ...(opts || {}), headers });
    if (!r.ok) {
        let j = {}; try { j = await r.json(); } catch { }
        const msg = j?.error?.message || (r.status === 403 ? 'No tienes permiso para hacer esta accion.' : 'No se pudo conectar con el servidor. Inténtalo de nuevo.');
        const err = new Error(msg);
        err.code = j?.error?.code || (r.status === 401 ? 'UNAUTHORIZED' : r.status === 403 ? 'FORBIDDEN' : 'FETCH_ERROR');
        err.status = r.status;
        if (r.status === 401) {
            try { sessionStorage.removeItem('token'); sessionStorage.removeItem('currentUser'); } catch { }
            if (typeof window.irA === 'function') window.irA('login'); else location.hash = '#/login';
        }
        throw err;
    }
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
    // 3A: fillDemo con credenciales canonicas, sin GET /users, sin guardar password
    const fillDemo = document.getElementById('fillDemo');
    if (fillDemo) fillDemo.onclick = () => {
        const emailEl = document.getElementById('email');
        if (emailEl) emailEl.value = 'maria.torres@gmail.com';
        const passEl = document.getElementById('password');
        if (passEl) passEl.value = 'secret';
        const roleEl = document.getElementById('role');
        if (roleEl) roleEl.value = 'Cliente Final';
    };
    // 3A: logout - boton Salir / Cambiar de cuenta + [data-logout] + #logoutBtn
    const wireLogout = () => {
        document.querySelectorAll('[data-logout], #logoutBtn, #btnLogout').forEach(b => {
            if (!b.dataset.logoutWired) { b.dataset.logoutWired = '1'; b.addEventListener('click', (e) => { e.preventDefault(); doLogout(); }); }
        });
        document.querySelectorAll('button[data-nav="login"]').forEach(b => {
            if (b.textContent.includes('Salir') && !b.dataset.logoutWired) {
                b.dataset.logoutWired = '1';
                b.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); doLogout(); }, true);
            }
        });
    };
    wireLogout();
    window.doLogout = doLogout;
    window.logout = doLogout;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        const email = (document.getElementById('email')?.value || '').trim();
        const password = document.getElementById('password')?.value || '';
        const btn = form.querySelector('button[type="submit"]');
        setBtnLoading(btn, true, 'Ingresando...');
        hideLoginError();
        try {
            if (!email || !password) throw new Error('Ingresa correo y contraseña.');
            let result;
            if (S.auth && typeof S.auth.login === 'function') {
                result = await S.auth.login(email, password);
            } else {
                const r = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.toLowerCase(), password }), cache: 'no-store' });
                const data = await r.json().catch(() => ({}));
                if (!r.ok) {
                    const err = new Error(data?.error?.message || 'Correo o contraseña incorrectos.');
                    err.code = data?.error?.code || (r.status === 401 ? 'UNAUTHORIZED' : 'LOGIN_FAILED');
                    err.status = r.status;
                    throw err;
                }
                const token = data?.token || data?.data?.token;
                const user = data?.user || data?.usuario || data?.data?.user || null;
                if (!token) throw new Error('Correo o contraseña incorrectos.');
                try { sessionStorage.setItem('token', token); if (user) sessionStorage.setItem('currentUser', JSON.stringify(user)); } catch { }
                result = { token, user };
            }
            const user = result?.user || getUser();
            const displayName = getNombreCurrentUser(user) || user?.email || email;
            const displayRole = user?.rol === 'CLIENTE' ? 'Cliente Final' : (user?.rol === 'ADMIN' ? 'Administrador · Recepción' : (user?.rol || user?.role || ''));
            const nameEl = document.getElementById('userName'); if (nameEl) nameEl.textContent = displayName;
            const roleEl2 = document.getElementById('userRole'); if (roleEl2 && displayRole) roleEl2.textContent = displayRole;
            toast(`Bienvenido ${displayName}`);
            if (typeof window.irA === 'function') window.irA('dashboard');
            else location.hash = '#dashboard';
            await loadDashboard();
        } catch (err) {
            const status = err?.status || (err?.code === 'UNAUTHORIZED' ? 401 : 0);
            if (status === 401 || err?.code === 'UNAUTHORIZED') {
                try { sessionStorage.removeItem('token'); sessionStorage.removeItem('currentUser'); } catch { }
                showLoginError('Correo o contraseña incorrectos.');
                toast('Correo o contraseña incorrectos.');
                if (typeof window.irA === 'function') window.irA('login'); else location.hash = '#/login';
                return;
            }
            if (status === 403 || err?.code === 'FORBIDDEN') {
                const msg = err?.message || 'No tienes permiso para hacer esta accion.';
                showLoginError(msg); toast(msg); return;
            }
            // 400 y 409: mensaje del contrato ya viene en err.message desde error.message
            const msgReal = err?.message || 'Error al ingresar';
            const esConexion = /fetch|network|Failed|ECONNREFUSED/i.test(msgReal) && !/Correo|permiso/i.test(msgReal);
            const msg = esConexion ? 'No se pudo conectar con el servidor. Inténtalo de nuevo.' : msgReal;
            showLoginError(msg); toast(msg);
        } finally { setBtnLoading(btn, false); }
    }, true);
}

let fechaDemoActiva = null; // null = hoy real, '2026-11-16' = demo global
function getFechaEfectiva() { return fechaDemoActiva || hoyISO(); }
function esModoDemo() { return !!fechaDemoActiva; } // null = hoy real, '2026-11-16' = demo
async function loadDashboard(fechaForzada) {
    try {
        const user = getUser();
        const nombre = getNombreCurrentUser(user);
        const dashTitle = document.getElementById('dash-title');
        const userNameEl = document.getElementById('userName');
        if (userNameEl && user) userNameEl.textContent = nombre;
        const userRoleEl = document.getElementById('userRole');
        if (userRoleEl && user) userRoleEl.textContent = user.rol === 'CLIENTE' ? 'Cliente Final' : (user.rol || 'Administrador · Recepción');
        let citas = [];
        const fechaEfectiva = fechaForzada || getFechaEfectiva();
        if (S.appointments) citas = await S.appointments.getAppointmentsToday(fechaEfectiva);
        else citas = await getAppointmentsFallback({ fecha: fechaEfectiva });
        console.log('Dashboard 3B: citas reales', citas);
        if (dashTitle) dashTitle.textContent = `Buenos días, ${nombre}. Hoy tienes ${citas.length} citas.`;
        // TANDA 2 DEF-11/12/14: KPI, eyebrow y avatar con datos reales, no fijos
        try {
            const kpiVals = document.querySelectorAll('.card.kpi .value');
            if (kpiVals[0]) kpiVals[0].textContent = String(citas.length);
            const conf = citas.filter(c => c.estado === 'CONFIRMADA').length;
            const aten = citas.filter(c => c.estado === 'ATENDIDA').length;
            const pend = citas.filter(c => c.estado === 'PENDIENTE_PAGO').length;
            const kpiDesc = document.querySelector('.card.kpi p');
            if (kpiDesc) kpiDesc.textContent = `${conf} confirmadas · ${aten} atendidas · ${pend} pendiente`;
            const eyebrow = document.querySelector('#screen-dashboard .eyebrow');
            if (eyebrow) eyebrow.textContent = fechaEfectiva === '2026-11-16' ? `Demo · Lunes 16 de noviembre de 2026 · Arequipa` : `Hoy · ${formatearFechaLarga(fechaEfectiva)} · Arequipa`;
            const avatar = document.querySelector('.user-card .avatar');
            if (avatar && nombre) { const parts = nombre.trim().split(/\s+/); const ini = (parts[0]?.[0] || '').toUpperCase() + (parts[1]?.[0] || '').toUpperCase(); if (ini) avatar.textContent = ini; }
        } catch { }
        const agendaBody = document.querySelector('#agendaHoy tbody') || document.querySelector('table tbody');
        if (agendaBody) {
            if (!citas.length) { agendaBody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:20px">No tienes citas para ${fechaEfectiva === '2026-11-16' ? 'la demo del 16/11' : 'hoy (' + formatearFechaLarga(fechaEfectiva) + ')'}. Cuando agendes una, aparecerá aquí.</td></tr>`; } else {
                agendaBody.innerHTML = citas.map(c => { const nombreCli = fixMojibake(c.cliente_nombre || c.nombre || c.client_id || 'Cliente'); const servTxt = fixMojibake(c.servicio_nombre || c.service_id || ''); const estadoTxt = c.estado === 'CONFIRMADA' ? 'Confirmada' : c.estado === 'PENDIENTE_PAGO' ? 'Pendiente de pago' : c.estado === 'ATENDIDA' ? 'Atendida' : c.estado; const badgeCls = c.estado === 'CONFIRMADA' ? 'badge b-ok' : c.estado === 'PENDIENTE_PAGO' ? 'badge b-warn' : 'badge b-ok'; return `<tr><td><b>${normHora(c.hora_inicio)}</b></td><td><b>${nombreCli}</b><br><span style="color:var(--muted)">${servTxt}</span></td><td><span class="${badgeCls}">${estadoTxt}</span></td><td><button class="btn btn-ghost btn-sm" data-nav="pt5">Ver</button></td></tr>`; }).join('');
            }
        }
        // TANDA 3 FIX: Alerta dashboard 09:42 - si hoy no hay PENDIENTE_PAGO, ocultarla para no contradecir KPI 0
        try { const alertaPre = Array.from(document.querySelectorAll('.alert.warn')).find(el => el.textContent.includes('Pre-reserva por vencer')); if (alertaPre) { const hayPend = citas.some(c => c.estado === 'PENDIENTE_PAGO'); alertaPre.style.display = hayPend ? '' : 'none'; if (hayPend) { const b = alertaPre.querySelector('b:nth-of-type(2)') || alertaPre.querySelector('b'); } } } catch { }
        // TANDA 3: Mini-cal con fecha real, no 8 fijo. Resalta el dia de hoy.
        try {
            const mini = document.querySelector('.mini-cal'); if (mini) {
                const hoy = new Date(); const diaHoy = hoy.getDate(); const mesHoy = hoy.getMonth(); const anioHoy = hoy.getFullYear(); const diasEnMes = new Date(anioHoy, mesHoy + 1, 0).getDate(); const inicio = Math.max(1, diaHoy - 6); const dias = []; for (let d = inicio; d <= Math.min(diasEnMes, inicio + 13); d++) dias.push(d); const celdas = mini.querySelectorAll('div:not(:nth-child(-n+7))'); // saltar L M X J V S D
                // Si el mini-cal tiene 14 celdas de dias, las rellenamos
                const diaDivs = Array.from(mini.querySelectorAll('div')).slice(7);
                diaDivs.forEach((el, idx) => { if (idx < dias.length) { el.textContent = String(dias[idx]); el.classList.toggle('today', dias[idx] === diaHoy); el.classList.remove('blocked'); } });
                const tituloMini = document.querySelector('#screen-dashboard .mini-cal')?.closest('.card')?.querySelector('p'); if (tituloMini) tituloMini.textContent = `Mini calendario · ${['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'][mesHoy]}`;
            }
        } catch { }
        if (!citas.length) toast('No tienes citas para hoy. Cuando agendes una, aparecerá aquí.');
    } catch (e) { const msg = e?.code === 'FORBIDDEN' ? 'No tienes permiso para hacer esta accion.' : (e?.message || 'No se pudo cargar las citas. Inténtalo de nuevo.'); toast(msg); }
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
                    else await fetchJSON(`${API}/schedules`, { method: 'POST', headers: getAuthHeadersMain({ 'Content-Type': 'application/json' }), body: JSON.stringify(data) });
                }
                toast('Jornada guardada con éxito. Se crearon 5 días.');
            } else {
                const dia_semana = mapaDia[diaRaw] ?? Number(diaRaw) ?? 1;
                const data = { professional_id: 'prof-1', dia_semana, hora_inicio, hora_fin, intervalo_default_min: intervalo, es_bloqueo, activo: true };
                if (S.schedules) await S.schedules.createSchedule(data, user?.id || 'usr-1', user?.rol || 'ADMIN');
                else await fetchJSON(`${API}/schedules`, { method: 'POST', headers: getAuthHeadersMain({ 'Content-Type': 'application/json' }), body: JSON.stringify(data) });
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
            else await fetchJSON(`${API}/services`, { method: 'POST', headers: getAuthHeadersMain({ 'Content-Type': 'application/json' }), body: JSON.stringify(data) });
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
        let fechaInput = document.getElementById('pt3-fecha');
        if (fechaInput && !fechaInput.value) fechaInput.value = getFechaEfectiva();
        // Si el usuario ya eligio fecha, no la pisamos. Si esta en Demo, el boton Demo ya la puso en 16/11.
        let fecha = fechaInput?.value || getFechaEfectiva();
        if (fecha.includes('/')) { const [d, m, y] = fecha.split('/'); fecha = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`; }
        const servSel = document.getElementById('pt3-serv') || document.getElementById('pt3-servicio');
        let dur = Number(servSel?.selectedOptions?.[0]?.dataset?.duracion || 60);
        if (!dur || isNaN(dur)) dur = 60;
        let citas = [];
        try {
            // FIX TANDA 4: pedir citas GLOBAL sin filtro por profesional, igual que el backend que da 409 global.
            // Si filtramos solo por prof-1, PT-3 ve Libre un horario que Dashboard muestra Confirmada para otro prof y luego el backend lo rechaza con 'se cruza'.
            // FIX TANDA 7: usar fetch directo siempre, no S.appointments. S se carga por import dinamico y a veces queda vacio, por eso pintaba Libre aunque Dashboard si tenia 3 citas.
            citas = await getAppointmentsFallback({ fecha });
        } catch (err) { console.error('pintarSlots fetch fallo', err); /* no retornar sin pintar: si falla, dejamos los slots como estan y mostramos toast una vez */ try { toast('No se pudo cargar los horarios. Inténtalo de nuevo.'); } catch { } return; }
        const ocupadas = citas.filter(a => a.estado === 'CONFIRMADA' || a.estado === 'PENDIENTE_PAGO' || a.estado === 'ATENDIDA');
        console.log('PT-3 pintarSlots fecha', fecha, 'dur', dur, 'total citas', citas.length, 'ocupadas', ocupadas.map(a => a.hora_inicio + '-' + a.hora_fin + ' ' + a.estado)); if (!citas.length) console.warn('PT-3 pintarSlots: citas vacias para', fecha, '- si Dashboard si tiene 3, es cache vieja de main.js, haz Ctrl+Shift+R');
        document.querySelectorAll('.slot[data-slot]').forEach(btn => {
            const inicio = normHora(btn.dataset.slot || btn.getAttribute('data-slot'));
            const [hh, mm] = inicio.split(':').map(Number);
            const total = hh * 60 + mm + dur;
            const fin = String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
            // FIX TANDA 7: solo bloquear los que se agendaron como cita (CONFIRMADA, PENDIENTE_PAGO, ATENDIDA). CANCELADA no bloquea, como pide usuario.
            const exact = ocupadas.some(a => normHora(a.hora_inicio) === inicio);
            // FIX TANDA 9: solo bloquear los que se agendaron como cita (exacto). Como pediste: solo 09:30, 10:30, 11:30, 14:00 para el 22. No bloquear por traslape.
            const choca = exact;
            const small = btn.querySelector('small');
            if (choca) {
                const eraSeleccionado = btn.classList.contains('selected') || btn.classList.contains('Seleccionado');
                btn.disabled = true;
                btn.classList.remove('selected', 'Seleccionado');
                btn.classList.add('ocupado');
                if (eraSeleccionado) { try { toast('Ese horario ya está ocupado. Elige otro bloque.'); } catch { } }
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
        // FIX TANDA 6: si el boton Confirmar quedo bloqueado de la reserva anterior, lo liberamos aqui tambien (no es el boton que hay que bloquear, son los slots)
        try { const bConf = document.querySelector('#pt3Form button[type="submit"]'); if (bConf && bConf.textContent.includes('Creando')) { bConf.disabled = false; bConf.textContent = 'Confirmar pre-reserva y pasar a pago →'; } } catch { }
        // DEF-3: Resumen con fecha y hora reales, no Lun 9 nov fijo
        try { const fechaEl = document.getElementById('pt3-fecha'); const fechaVal = fechaEl?.value || getFechaEfectiva(); const [yy, mm, dd] = fechaVal.split('-'); const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']; const dias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']; const dObj = new Date(Number(yy), Number(mm) - 1, Number(dd)); const fechaTxt = `${dias[dObj.getDay()]} ${dd} ${meses[Number(mm) - 1]}`; const selSlot = document.querySelector('.slot.selected')?.dataset?.slot || document.querySelector('.slot[data-slot].selected')?.dataset?.slot || '14:30'; const resumenHoraEl = document.getElementById('pt3ResumenHora'); if (resumenHoraEl) resumenHoraEl.textContent = `${fechaTxt} · ${selSlot}`; } catch { }
    }
    // Pintar al entrar y cuando cambie prof / fecha / servicio
    pintarSlots();
    // FIX TANDA 8: intervalo de respaldo - si estas en PT-3, repintar cada 2s por si el primer pintado fallo por cache vieja
    try { clearInterval(window._pt3Interval); window._pt3Interval = setInterval(() => { try { if ((location.hash || '').includes('pt3')) pintarSlots(); } catch { } }, 2000); } catch { }
    document.getElementById('pt3-prof')?.addEventListener('change', pintarSlots);
    document.getElementById('pt3-fecha')?.addEventListener('change', pintarSlots);
    document.getElementById('pt3-serv')?.addEventListener('change', pintarSlots);
    document.getElementById('pt3-servicio')?.addEventListener('change', pintarSlots);
    // Si el usuario hace click en un slot, el prototipo cambia .selected y el resumen; repintar no borra el seleccionado libre
    document.querySelectorAll('.slot[data-slot]').forEach(b => b.addEventListener('click', () => setTimeout(pintarSlots, 50)));
    // FIX TANDA 5: pintar tambien cuando entras a PT-3 via hash (Dashboard -> Nueva cita) y cuando cambias de fecha con input event (no solo change)
    window.addEventListener('hashchange', () => { if ((location.hash || '').includes('pt3')) { setTimeout(pintarSlots, 120); /* FIX TANDA 6: al volver a PT-3 despues de pagar, el boton Confirmar quedaba en 'Creando pre-reserva...' bloqueado. Lo reseteamos para poder reservar otra. */ const b = document.querySelector('#pt3Form button[type="submit"]'); if (b) { b.disabled = false; b.textContent = 'Confirmar pre-reserva y pasar a pago →'; } } });
    document.getElementById('pt3-fecha')?.addEventListener('input', pintarSlots);

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        // FIX TANDA 5: bloquear boton para el 26 y cualquier fecha - antes nunca se deshabilitaba y se podia dar doble click y daba 409 duplicado
        const btnSubmit = form.querySelector('button[type="submit"]');
        if (btnSubmit?.disabled) return; // ya esta creando, no duplicar
        const btnTextoOrig = btnSubmit ? btnSubmit.textContent : '';
        if (btnSubmit) { btnSubmit.disabled = true; btnSubmit.textContent = 'Creando pre-reserva...'; }
        const user = getUser();
        const fechaInput = document.getElementById('pt3-fecha')?.value || document.querySelector('input[type="date"]')?.value || getFechaEfectiva();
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
        // FIX TANDA 8: pre-chequeo en frontend con fetch GLOBAL antes de llamar al backend. Si pintarSlots no pinto Ocupado por cache, igual bloqueamos aqui y no dejamos que el backend te de 'se cruza' de sorpresa.
        try {
            const exPre = await getAppointmentsFallback({ fecha });
            const ocupPre = exPre.filter(a => a.estado === 'CONFIRMADA' || a.estado === 'PENDIENTE_PAGO' || a.estado === 'ATENDIDA');
            // FIX TANDA 9: pre-chequeo solo exacto, como pediste
            const chocaPre = false; // no bloquear por traslape en frontend, solo exacto
            const exactPre = ocupPre.some(a => normHora(a.hora_inicio) === horaFinal);
            if (chocaPre || exactPre) { toast('Ese horario ya está ocupado. Elige otro bloque.'); try { await pintarSlots(); } catch { } if (btnSubmit) { btnSubmit.disabled = false; btnSubmit.textContent = btnTextoOrig; } return; }
        } catch (ePre) { if (ePre && ePre.message && ePre.message.includes('ocupado')) { if (btnSubmit) { btnSubmit.disabled = false; btnSubmit.textContent = btnTextoOrig; } return; } /* si el pre-chequeo falla por red, dejamos que el backend decida */ }
        const data = {
            client_id: user?.id || 'usr-4',
            professional_id: mapProfessionalId(document.getElementById('pt3-prof')?.value || 'prof-1'),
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
                cita = await fetchJSON(`${API}/appointments`, { method: 'POST', headers: getAuthHeadersMain({ 'Content-Type': 'application/json' }), body: JSON.stringify({ ...data, estado: 'PENDIENTE_PAGO', expiracion_pre_reserva: exp, created_by: user?.id || 'usr-4', updated_by: user?.id || 'usr-4', created_at: ahora.toISOString(), updated_at: ahora.toISOString() }) });
            }
            localStorage.setItem('lastAppointment', JSON.stringify(cita));
            toast('Pre-reserva creada. Tienes 10 minutos para pagar.');
            // FIX DEMO GLOBAL: si creaste cita para 22 estando en Demo 16, el Dashboard no la mostraba. Ahora cambio el modo a la fecha de la cita para que se refleje.
            try { const fechaCita = data?.fecha || document.getElementById('pt3-fecha')?.value || ''; if (fechaCita && fechaCita !== getFechaEfectiva()) { if (fechaCita === '2026-11-16') { fechaDemoActiva = '2026-11-16'; try { sessionStorage.setItem('modoDemo', '16'); } catch { } } else { fechaDemoActiva = null; try { sessionStorage.removeItem('modoDemo'); } catch { } } await loadDashboard(fechaCita); const f2 = document.getElementById('pt3-fecha'); if (f2) f2.value = fechaCita; toast(`Cita creada para ${fechaCita}. Dashboard actualizado a esa fecha.`); } } catch { }
            const btnPago = document.querySelector('#pt4Form button[type="submit"]');
            if (btnPago) { btnPago.disabled = false; btnPago.textContent = `Pagar S/ ${monto_sena.toFixed(2)}`; }
            // FIX TANDA 6: dejar el boton listo para la proxima reserva (se resetea al volver a PT-3, pero tambien aqui por si acaso)
            try { if (btnSubmit) { btnSubmit.disabled = false; btnSubmit.textContent = btnTextoOrig; } } catch { }
            if (typeof window.irA === 'function') window.irA('pt4-pago');
            else location.hash = '#/pt4-pago';
        } catch (err) { toast(err.message || 'No se pudo conectar con el servidor. Inténtalo de nuevo.'); if (btnSubmit) { btnSubmit.disabled = false; btnSubmit.textContent = btnTextoOrig; } }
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
        const citaId = last.id || ''; if (!citaId) { toast('Primero crea la cita en PT-3.'); if (btn) { btn.disabled = false; btn.textContent = 'Pagar'; } return; }
        // CORREGIDO: monto real de la cita, no 36 fijo
        const monto = Number(last.monto_sena || 36);
        try {
            let pago;
            if (S.payments) pago = await S.payments.createPayment({ appointment_id: citaId, monto, estado: 'APROBADO', metodo_pago: 'TARJETA_CREDITO' }, user?.id || 'usr-4', user?.rol || 'CLIENTE');
            else pago = await fetchJSON(`${API}/payments`, { method: 'POST', headers: getAuthHeadersMain({ 'Content-Type': 'application/json' }), body: JSON.stringify({ appointment_id: citaId, monto, estado: 'APROBADO', metodo_pago: 'TARJETA_CREDITO' }) });
            if (btn) { btn.textContent = 'Pagado ✓'; }
            toast('Pago aprobado. Cita confirmada.');
            // FIX TANDA 6: despues de pagar, refrescar Dashboard con la fecha de la cita para que aparezca en Agenda Hoy (antes no se refrescaba y no aparecia)
            try { const lastP = JSON.parse(localStorage.getItem('lastAppointment') || '{}'); const fCita = lastP.fecha || lastP.fecha_cita || ''; if (fCita) { await loadDashboard(fCita); const fPt3 = document.getElementById('pt3-fecha'); if (fPt3) fPt3.value = fCita; } else { await loadDashboard(); } } catch { }
            const ok = document.getElementById('pt4Success'); if (ok) ok.classList.remove('hidden');
        } catch (err) {
            if (btn) { btn.disabled = false; btn.textContent = 'Pagar'; } toast(err.message);
        }
    }, true);
    // TANDA 3: Timer PT-4 con cuenta regresiva real, no 09:42 fijo. 10 min desde que se creo la pre-reserva.
    try { const timerEl = document.getElementById('timerPago'); if (timerEl) { timerEl.style.fontVariantNumeric = 'tabular-nums'; timerEl.style.minWidth = '3.2em'; timerEl.style.display = 'inline-block'; timerEl.style.textAlign = 'center'; const lastT = JSON.parse(localStorage.getItem('lastAppointment') || '{}'); const inicio = lastT.createdAt ? new Date(lastT.createdAt).getTime() : Date.now(); const actualizar = () => { const quedan = Math.max(0, 600 - Math.floor((Date.now() - inicio) / 1000)); const mm = String(Math.floor(quedan / 60)).padStart(2, '0'); const ss = String(quedan % 60).padStart(2, '0'); timerEl.textContent = `${mm}:${ss}`; if (quedan === 0) { clearInterval(window._pt4Timer); toast('El tiempo para pagar se agotó. El turno se liberó.'); } }; actualizar(); clearInterval(window._pt4Timer); window._pt4Timer = setInterval(actualizar, 1000); } } catch { }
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
        if (S.appointments) citas = await S.appointments.getAppointments({ fecha: getFechaEfectiva(), professional_id: 'prof-1' });
        else citas = await getAppointmentsFallback({ fecha: getFechaEfectiva(), professional_id: 'prof-1' });
        console.log('PT-5 citas de', getFechaEfectiva(), citas); if (getFechaEfectiva() !== '2026-11-16' && !citas.length) { toast('Hoy no hay citas demo. Si quieres ver la demo, pulsa Ver demo 16/11 en Dashboard.'); }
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
        // FIX TANDA 5: bloquear boton para el 26 y cualquier fecha - antes nunca se deshabilitaba y se podia dar doble click y daba 409 duplicado
        const btnSubmit = form.querySelector('button[type="submit"]');
        if (btnSubmit?.disabled) return; // ya esta creando, no duplicar
        const btnTextoOrig = btnSubmit ? btnSubmit.textContent : '';
        if (btnSubmit) { btnSubmit.disabled = true; btnSubmit.textContent = 'Creando pre-reserva...'; }
        const user = getUser();
        const id = document.getElementById('pt6-cita')?.value;
        const accion = document.querySelector('input[name="pt6-accion"]:checked')?.value || 'repro';
        const nuevaFecha = document.getElementById('pt6-fecha')?.value || getFechaEfectiva();
        const nuevaHoraRaw = document.getElementById('pt6-hora')?.value || '11:00';
        const nuevaHora = normHora(nuevaHoraRaw);
        const motivo = document.getElementById('pt6-motivo')?.value?.trim() || '';
        try {
            if (accion === 'cancel') {
                if (!motivo) throw new Error('El motivo es obligatorio para cancelar.');
                if (S.appointments) await S.appointments.updateAppointment(id, { estado: 'CANCELADA', motivo_cancelacion: motivo }, user?.id || 'usr-1', user?.rol || 'ADMIN');
                else await fetchJSON(`${API}/appointments/${id}`, { method: 'PATCH', headers: getAuthHeadersMain({ 'Content-Type': 'application/json' }), body: JSON.stringify({ estado: 'CANCELADA', motivo_cancelacion: motivo }) });
                toast('Cita cancelada con éxito. Se liberó el horario.');
            } else {
                const [hh, mm] = nuevaHora.split(':').map(Number);
                const finDate = new Date(0, 0, 0, hh, mm + 60);
                const hora_fin = `${String(finDate.getHours()).padStart(2, '0')}:${String(finDate.getMinutes()).padStart(2, '0')}`;
                if (S.appointments) await S.appointments.updateAppointment(id, { fecha: nuevaFecha, hora_inicio: nuevaHora, hora_fin: hora_fin, professional_id: 'prof-1' }, user?.id || 'usr-1', user?.rol || 'ADMIN');
                else await fetchJSON(`${API}/appointments/${id}`, { method: 'PATCH', headers: getAuthHeadersMain({ 'Content-Type': 'application/json' }), body: JSON.stringify({ fecha: nuevaFecha, hora_inicio: nuevaHora, hora_fin }) });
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
        // FIX TANDA 5: bloquear boton para el 26 y cualquier fecha - antes nunca se deshabilitaba y se podia dar doble click y daba 409 duplicado
        const btnSubmit = form.querySelector('button[type="submit"]');
        if (btnSubmit?.disabled) return; // ya esta creando, no duplicar
        const btnTextoOrig = btnSubmit ? btnSubmit.textContent : '';
        if (btnSubmit) { btnSubmit.disabled = true; btnSubmit.textContent = 'Creando pre-reserva...'; }
        const user = getUser();
        const servRaw = document.getElementById('pt7-serv')?.value || 'srv-1';
        const mapaServ = { 'Corte + Color': 'srv-1', 'Consulta': 'srv-2', 'Limpieza facial': 'srv-3', 'Manicure': 'srv-4', 'Masaje relajante': 'srv-4' };
        const service_id = mapaServ[servRaw] || servRaw;
        const data = {
            client_id: user?.id || 'usr-7',
            professional_id: 'prof-1',
            service_id,
            fecha_deseada: document.getElementById('pt7-desde')?.value || getFechaEfectiva(),
            email: document.getElementById('pt7-email')?.value,
            nombre: document.getElementById('pt7-nombre')?.value
        };
        try {
            if (S.waitlist) await S.waitlist.createWaitlistEntry(data, user?.id || 'usr-7', user?.rol || 'CLIENTE');
            else await fetchJSON(`${API}/waitlist`, { method: 'POST', headers: getAuthHeadersMain({ 'Content-Type': 'application/json' }), body: JSON.stringify({ ...data, estado: 'EN_ESPERA' }) });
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
        // FIX TANDA 5: bloquear boton para el 26 y cualquier fecha - antes nunca se deshabilitaba y se podia dar doble click y daba 409 duplicado
        const btnSubmit = form.querySelector('button[type="submit"]');
        if (btnSubmit?.disabled) return; // ya esta creando, no duplicar
        const btnTextoOrig = btnSubmit ? btnSubmit.textContent : '';
        if (btnSubmit) { btnSubmit.disabled = true; btnSubmit.textContent = 'Creando pre-reserva...'; }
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
            else await fetchJSON(`${API}/policies/${id}`, { method: 'PATCH', headers: getAuthHeadersMain({ 'Content-Type': 'application/json' }), body: JSON.stringify(data) });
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
// TANDA 3B: Boton Ver demo 16/11 - no elimina el demo, lo deja a 1 clic
function initDemo16() {
    // Restaurar modo demo si estaba activo antes de navegar
    try { if (sessionStorage.getItem('modoDemo') === '16') fechaDemoActiva = '2026-11-16'; } catch { }
    const btnDemo = document.getElementById('btnDemo16');
    const btnHoy = document.getElementById('btnVolverHoy');
    const banner = document.getElementById('bannerDemo');
    const actualizarBanner = () => { if (banner) banner.style.display = esModoDemo() ? '' : 'none'; if (btnHoy) btnHoy.style.display = esModoDemo() ? '' : 'none'; if (btnDemo) btnDemo.style.display = esModoDemo() ? 'none' : ''; };
    actualizarBanner();
    if (btnDemo) btnDemo.onclick = async () => { fechaDemoActiva = '2026-11-16'; try { sessionStorage.setItem('modoDemo', '16'); } catch { } const f = document.getElementById('pt3-fecha'); if (f) f.value = '2026-11-16'; await loadDashboard('2026-11-16'); actualizarBanner(); toast('Modo Demo 16/11 activo en Dashboard + PT-3 + PT-5 + PT-6 + PT-7.'); };
    if (btnHoy) btnHoy.onclick = async () => { fechaDemoActiva = null; try { sessionStorage.removeItem('modoDemo'); } catch { } const f = document.getElementById('pt3-fecha'); if (f) f.value = hoyISO(); await loadDashboard(); actualizarBanner(); toast('Modo Hoy activo en todo. Las citas del 22 ya se ven en Dashboard.'); };
}
document.addEventListener('DOMContentLoaded', () => initDemo16());
