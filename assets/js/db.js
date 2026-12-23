'use strict';
//db.js 

/* ══════════════════════════
   DETECTOR DE ENTORNO (PROD vs DEV)
══════════════════════════ */
window.AppEnv = (function () {
  var hostname = window.location.hostname;
  var isProd = hostname === 'citasproonline.com' || hostname === 'www.citasproonline.com';

  return {
    isProd: isProd,
    SUPABASE_URL: isProd ? 'https://fcbbquvuffpmudvwqgbg.supabase.co' : 'https://krbtoepzoorpdedtykug.supabase.co',
    SUPABASE_ANON_KEY: isProd ? 'sb_publishable_T-vz8QfJf_BB6XiHDavtLg_KyQvhjOF' : 'sb_publishable_IXquO0XEbEkFBmZgblzjVg_adtTWCW-'
  };
})();

/* ══════════════════════════
   AUTH TOKEN + INTERCEPTOR GLOBAL DE /api/*
══════════════════════════ */
window.getAuthToken = function () {
  try {
    return localStorage.getItem('citaspro_auth_token') || localStorage.getItem('citaspro_admin_token') || '';
  } catch (e) { return ''; }
};

window.setAuthToken = function (token) {
  if (!token) return;
  try { localStorage.setItem('citaspro_auth_token', token); } catch (e) {}
};

window.clearAuthToken = function () {
  try {
    localStorage.removeItem('citaspro_auth_token');
    localStorage.removeItem('citaspro_admin_token');
  } catch (e) {}
};

(function installApiAuthFetch() {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function' || window._cpAuthFetchInstalled) return;
  window._cpAuthFetchInstalled = true;
  var origFetch = window.fetch.bind(window);
  var lastAuthPrompt = 0;

  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
    var isLocalApi = url.indexOf('/api/') === 0 || (window.location && url.indexOf(window.location.origin + '/api/') === 0);

    if (isLocalApi) {
      var tok = window.getAuthToken();
      if (tok) {
        init = Object.assign({}, init || {});
        if (init.headers instanceof Headers) {
          if (!init.headers.has('Authorization')) init.headers.set('Authorization', 'Bearer ' + tok);
        } else {
          var hdrs = Object.assign({}, init.headers || {});
          if (!hdrs['Authorization'] && !hdrs['authorization']) {
            hdrs['Authorization'] = 'Bearer ' + tok;
          }
          init.headers = hdrs;
        }
      }
    }

    return origFetch(input, init).then(function (res) {
      if (isLocalApi && res.status === 401 && url.indexOf('/api/login') < 0 && url.indexOf('/api/admin-login') < 0 && url.indexOf('/api/google-login') < 0) {
        var now = Date.now();
        if (now - lastAuthPrompt > 8000 && typeof DB !== 'undefined' && (DB.currentBiz || DB.currentWorker || (DB.admin && DB.admin.auth))) {
          lastAuthPrompt = now;
          res.clone().json().then(function (body) {
            if (body && body.code === 'AUTH_REQUIRED') {
              if (typeof toast === 'function') toast('Sesión expirada. Inicia sesión nuevamente para continuar.', '#F59E0B');
              if (typeof openLoginModal === 'function') openLoginModal();
            }
          }).catch(function () {});
        }
      }
      return res;
    });
  };
})();

/* ══════════════════════════
   SECURITY
══════════════════════════ */
var loginAttempts = {};

function checkRateLimit(k) {
  var n = Date.now();
  if (!loginAttempts[k]) loginAttempts[k] = { count: 0, resetAt: n + 300000 };
  if (n > loginAttempts[k].resetAt) loginAttempts[k] = { count: 0, resetAt: n + 300000 };
  loginAttempts[k].count++;
  return loginAttempts[k].count <= 5;
}

function resetRateLimit(k) { delete loginAttempts[k]; }

function san(s) {
  if (s === null || s === undefined) return '';
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;').replace(/`/g, '&#x60;').slice(0, 300);
}

function sanitizeText(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/[<>"'`\/\\]/g, '').trim().slice(0, 300);
}

function safeNum(v, def) {
  if (v === null || v === undefined || v === '') return def || 0;
  var str = String(v).replace(',', '.');
  var n = parseFloat(str);
  return isNaN(n) ? (def || 0) : Math.min(Math.max(n, 0), 999999);
}

function safeInt(v, def) {
  if (v === null || v === undefined || v === '') return def || 0;
  var n = parseInt(v);
  return isNaN(n) ? (def || 0) : Math.min(Math.max(n, 0), 99999);
}

function validEmail(e) {
  return /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(String(e).trim());
}

function validPhone(p) {
  return String(p).replace(/\D/g, '').length >= 7;
}

function passStrength(p) {
  var s = 0;
  if (p.length >= 8) s++; if (p.length >= 12) s++;
  if (/[A-Z]/.test(p)) s++; if (/[0-9]/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p)) s++;
  return s;
}

function validImageType(f) {
  return ['image/jpeg', 'image/png', 'image/webp'].indexOf(f.type) >= 0 && f.size <= 5 * 1024 * 1024;
}

/* ══════════════════════════
   GUARDIA DE IMÁGENES GLOBAL
══════════════════════════ */
function sanitizeImageDataURL(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/assets/') && !url.includes('..')) return url;
  if (url.startsWith('data:image/')) return url;
  return '';
}

/* ══════════════════════════
   VARIABLES GLOBALES
══════════════════════════ */
var DBKEY = 'citaspro_v9';
var DB, CUR, CUR_WORKER, REG, regStep, editSvc, editBar, CSEL;
var calendarDate = new Date();
var selectedCalDay = new Date().toISOString().split('T')[0];

var FLAGS = { ES: '🇪🇸', CO: '🇨🇴', MX: '🇲🇽', AR: '🇦🇷', DE: '🇩🇪', NL: '🇳🇱', FR: '🇫🇷', CL: '🇨🇱', PE: '🇵🇪', US: '🇺🇸', BR: '🇧🇷', VE: '🇻🇪', EC: '🇪🇨', DO: '🇩🇴' };
var MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
var MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

var DEFAULT_HORARIO = [
  { day: 'Lunes', open: true, from1: '09:00', to1: '14:00', hasBreak: true, from2: '15:00', to2: '20:00' },
  { day: 'Martes', open: true, from1: '09:00', to1: '14:00', hasBreak: true, from2: '15:00', to2: '20:00' },
  { day: 'Miércoles', open: true, from1: '09:00', to1: '14:00', hasBreak: true, from2: '15:00', to2: '20:00' },
  { day: 'Jueves', open: true, from1: '09:00', to1: '14:00', hasBreak: true, from2: '15:00', to2: '20:00' },
  { day: 'Viernes', open: true, from1: '09:00', to1: '14:00', hasBreak: true, from2: '15:00', to2: '20:00' },
  { day: 'Sábado', open: true, from1: '09:00', to1: '16:00', hasBreak: false, from2: '', to2: '' },
  { day: 'Domingo', open: false, from1: '09:00', to1: '14:00', hasBreak: false, from2: '', to2: '' }
];

/* ══════════════════════════
   BASE DE DATOS
══════════════════════════ */
function defDB() {
  return { admin: { auth: false }, businesses: [], currentBiz: null, currentWorker: null };
}

function loadDB() {
  try {
    var d = localStorage.getItem(DBKEY);
    if (!d) return defDB();
    var p = JSON.parse(d);
    if (!p || typeof p !== 'object') return defDB();
    if (!Array.isArray(p.businesses)) p.businesses = [];
    if (!p.admin || typeof p.admin !== 'object') p.admin = { auth: false };
    p.businesses.forEach(function (b) {
      if (!Array.isArray(b.workers)) b.workers = [];
      if (!Array.isArray(b.appointments)) b.appointments = [];
    });
    if (!p.currentWorker) p.currentWorker = null;
    return p;
  } catch (e) { return defDB(); }
}

var _saveDbUpdateTimer = null;
var _saveDbSyncTimer = null;

function saveDB() {
  try {
    if (DB && typeof DB === 'object') {
      if (typeof CUR_WORKER !== 'undefined' && CUR_WORKER && CUR) {
        var wInCur = (CUR.workers || []).find(function (w) { return w.id === CUR_WORKER.id; });
        if (wInCur) {
          if (CUR_WORKER.photo) wInCur.photo = CUR_WORKER.photo;
          if (CUR_WORKER.cover) wInCur.cover = CUR_WORKER.cover;
          if (CUR_WORKER.horario) wInCur.horario = CUR_WORKER.horario;
          if (CUR_WORKER.services) wInCur.services = CUR_WORKER.services;
          if (CUR_WORKER.name) wInCur.name = CUR_WORKER.name;
          if (CUR_WORKER.phone) wInCur.phone = CUR_WORKER.phone;
          if (CUR_WORKER.spec) wInCur.spec = CUR_WORKER.spec;
          if (CUR_WORKER.email) wInCur.email = CUR_WORKER.email;
        }
      }

      // Nunca persistir contraseñas en texto plano en localStorage
      var safeDb = Object.assign({}, DB, {
        businesses: (DB.businesses || []).map(function (b) {
          var copy = Object.assign({}, b);
          delete copy.password;
          delete copy.pass;
          return copy;
        })
      });
      localStorage.setItem(DBKEY, JSON.stringify(safeDb));

      var isWorkerSession = typeof CUR_WORKER !== 'undefined' && Boolean(CUR_WORKER);
      if (CUR && CUR.id && !isWorkerSession) {
        var bizPayload = Object.assign({}, CUR);
        delete bizPayload.password;
        if (window.getAuthToken()) delete bizPayload.pass;

        if (_saveDbUpdateTimer) clearTimeout(_saveDbUpdateTimer);
        _saveDbUpdateTimer = setTimeout(function () {
          fetch('/api/update-biz', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bizPayload)
          }).then(async function (res) {
            var data = await res.json().catch(function () { return {}; });
            if (res.ok && data && data.token && typeof window.setAuthToken === 'function') {
              window.setAuthToken(data.token);
              if (CUR) { delete CUR.pass; delete CUR.password; }
            } else if (!res.ok) {
              console.error("ERROR SUPABASE (update-biz):", data.detalle || data.error);
            }
          }).catch(function (e) { });
        }, 400);
      }

      if (CUR && CUR.id) {
        if (_saveDbSyncTimer) clearTimeout(_saveDbSyncTimer);
        _saveDbSyncTimer = setTimeout(function () {
          if (CUR && CUR.id) {
            syncAppointmentsToCloud(CUR);
            if (!(typeof CUR_WORKER !== 'undefined' && CUR_WORKER)) {
              syncServicesToCloud(CUR);
            }
          }
        }, 600);
      }
    }
  } catch (e) {
    console.error('saveDB error:', e.message);
    toast('Error al guardar', '#EF4444');
  }
}

/* ══════════════════════════
   SINCRONIZACIÓN GRANULAR CON SUPABASE
══════════════════════════ */

// ✅ Citas — NUNCA upsertear canceladas para no sobreescribir cancelaciones reales
function syncAppointmentsToCloud(biz) {
  if (!biz || !biz.id) return;
  var allAppts = [];

  (biz.workers || []).forEach(function (w) {
    if (typeof CUR_WORKER !== 'undefined' && CUR_WORKER && CUR_WORKER.id !== w.id) return;
    (w.appointments || []).forEach(function (a) {
      if (a.status === 'cancelled') return; // No sobreescribir cancelaciones
      allAppts.push({
        id: String(a.id),
        business_id: biz.id,
        worker_id: w.id,
        client_id: '',
        client_name: a.client || '',
        client_phone: a.phone || '',
        client_email: a.email || '',
        token: a.token || '',
        service_name: a.svc || '',
        service_price: parseFloat(a.price) || 0,
        date: a.date || '',
        time: a.time || '',
        status: a.status || 'confirmed',
        notes: a.notes || ''
      });
    });
  });

  if (typeof CUR_WORKER === 'undefined' || !CUR_WORKER) {
    (biz.appointments || []).forEach(function (a) {
      if (a.status === 'cancelled') return; // ✅ No sobreescribir cancelaciones
      allAppts.push({
        id: String(a.id),
        business_id: biz.id,
        worker_id: '',
        client_id: '',
        client_name: a.client || '',
        client_phone: a.phone || '',
        client_email: a.email || '',
        token: a.token || '',
        service_name: a.svc || '',
        service_price: parseFloat(a.price) || 0,
        date: a.date || '',
        time: a.time || '',
        status: a.status || 'confirmed',
        notes: a.notes || ''
      });
    });
  }

  if (allAppts.length === 0) return;

  fetch('/api/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'appointments', business_id: biz.id, appointments: allAppts })
  }).catch(function (e) { console.error('Error sync appointments:', e); });
}

// Servicios
function syncServicesToCloud(biz) {
  if (!biz || !biz.id) return;
  var allSvcs = [];

  (biz.workers || []).forEach(function (w) {
    if (typeof CUR_WORKER !== 'undefined' && CUR_WORKER && CUR_WORKER.id !== w.id) return;
    (w.services || []).forEach(function (s) {
      allSvcs.push({
        id: String(s.id),
        business_id: biz.id,
        worker_id: w.id,
        name: s.name || '',
        description: s.desc || '',
        price: parseFloat(s.price) || 0,
        duration: parseInt(s.dur) || 30,
        color: s.color || '',
        image: s.photo || '',
        active: s.active !== false,
        points: s.points != null ? parseInt(s.points, 10) : 10
      });
    });
  });

  (biz.services || []).forEach(function (s) {
    allSvcs.push({
      id: String(s.id),
      business_id: biz.id,
      worker_id: '',
      name: s.name || '',
      description: s.desc || '',
      price: parseFloat(s.price) || 0,
      duration: parseInt(s.dur) || 30,
      color: s.color || '',
      image: s.photo || '',
      active: s.active !== false,
      points: s.points != null ? parseInt(s.points, 10) : 10
    });
  });

  if (allSvcs.length === 0) return;

  fetch('/api/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'services', business_id: biz.id, services: allSvcs })
  }).catch(function (e) { console.error('Error sync services:', e); });
}

// Cliente
function syncClientToCloud(bizId, client) {
  if (!bizId || !client) return;
  fetch('/api/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'client',
      id: 'cl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      business_id: bizId,
      name: client.name || '',
      email: client.email || '',
      phone: client.phone || '',
      worker_id: client.worker_id || '',
      worker_name: client.worker_name || '',
      service_name: client.service_name || '',
      service_price: client.service_price || 0,
      date: client.date || '',
      time: client.time || ''
    })
  }).catch(function (e) { console.error('Error sync client:', e); });
}

// Producto
function syncProductToCloud(bizId, product) {
  if (!bizId || !product) return;
  fetch('/api/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'product',
      id: product.id || ('prod_' + Date.now()),
      business_id: bizId,
      name: product.name || '',
      description: product.description || '',
      price: parseFloat(product.price) || 0,
      stock: parseInt(product.stock) || 0,
      image: product.image || '',
      category: product.category || '',
      rating: parseFloat(product.rating) || 0,
      reviews_count: parseInt(product.reviews_count) || 0
    })
  }).catch(function (e) { console.error('Error sync product:', e); });
}

/* ══════════════════════════
   HELPERS UI
══════════════════════════ */
function money(n) {
  if (typeof formatMoney === 'function') return formatMoney(n, typeof getPaisActivo === 'function' ? getPaisActivo() : 'ES');
  return parseFloat(n || 0).toFixed(2) + '€';
}
function G(id) { return document.getElementById(id); }
function V(id) { var e = G(id); return e ? e.value : ''; }
function T(id, t) { var e = G(id); if (e) e.textContent = sanitizeText(t); }
function H(id, h) { var e = G(id); if (e) e.innerHTML = h; }
function on(id, ev, fn) { var e = G(id); if (e) e.addEventListener(ev, fn); }
function openOv(id) { var e = G(id); if (e) e.classList.add('on'); }
function closeOv(id) {
  var e = G(id);
  if (e) {
    e.classList.remove('on');
    // Auto-eliminar notificaciones al cerrar el modal de la campana
    if (id === 'ov-notifications' && typeof autoClearWorkerNotifications === 'function') {
      autoClearWorkerNotifications();
    }
  }
}

function showErr(id, msg) { var e = G(id); if (e) { e.textContent = msg; e.style.display = 'block'; } }
function hideErr(id) { var e = G(id); if (e) e.style.display = 'none'; }

function initREG() {
  REG = { type: '', name: '', owner: '', email: '', pass: '', phone: '', addr: '', city: '', country: 'ES', teamSize: '', services: [], photos: [], logo: '', cover: '' };
  regStep = 0; editSvc = null; editBar = null;
}

function initCSEL() {
  CSEL = {
    bizId: null, workerId: null, svc: null, svcPrice: 0, svcDur: 30,
    date: null, time: null, clientName: '', clientPhone: '', clientEmail: '',
    bookingToken: null, editingToken: null
  };
}

function toast(msg, color) {
  var old = document.querySelectorAll('.cpt');
  for (var i = 0; i < old.length; i++) old[i].remove();
  var text = String(msg == null ? '' : msg).trim();
  if (!text) return;

  var dotColor = '#94A3B8';
  var rawColor = String(color || '').toUpperCase();
  if (rawColor.indexOf('EF4444') !== -1 || rawColor.indexOf('DC2626') !== -1) dotColor = '#EF4444';
  else if (rawColor.indexOf('F59E0B') !== -1 || rawColor.indexOf('D97706') !== -1) dotColor = '#F59E0B';
  else if (rawColor.indexOf('22C55E') !== -1 || rawColor.indexOf('10B981') !== -1 || rawColor.indexOf('16A34A') !== -1) dotColor = '#10B981';
  else if (rawColor.indexOf('4A7FD4') !== -1 || rawColor.indexOf('2563EB') !== -1 || rawColor.indexOf('3B82F6') !== -1) dotColor = '#60A5FA';

  var t = document.createElement('div');
  t.className = 'cpt';
  t.setAttribute('role', 'status');
  t.setAttribute('aria-live', 'polite');
  t.style.cssText = 'position:fixed;bottom:max(74px,calc(env(safe-area-inset-bottom) + 64px));left:50%;transform:translateX(-50%);width:max-content;max-width:min(400px,calc(100vw - 28px));box-sizing:border-box;padding:11px 14px;border-radius:6px;font-weight:500;font-size:13px;line-height:1.45;z-index:99999;pointer-events:auto;cursor:pointer;color:#F4F5F7;background:rgba(17,20,28,0.96);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,0.14);box-shadow:0 12px 32px rgba(0,0,0,0.34);display:flex;align-items:flex-start;gap:10px;white-space:normal;word-break:break-word;overflow-wrap:anywhere;text-align:left;transition:opacity 0.22s ease;';

  var dot = document.createElement('span');
  dot.style.cssText = 'width:7px;height:7px;border-radius:50%;flex-shrink:0;margin-top:5px;background:' + dotColor + ';';
  var txt = document.createElement('span');
  txt.style.cssText = 'flex:1;min-width:0;';
  txt.textContent = text;
  var closeHint = document.createElement('span');
  closeHint.textContent = '×';
  closeHint.style.cssText = 'font-size:15px;line-height:1;opacity:0.55;flex-shrink:0;margin-left:4px;';

  t.appendChild(dot);
  t.appendChild(txt);
  t.appendChild(closeHint);
  document.body.appendChild(t);

  var dismiss = function () {
    if (!t.parentNode || t.dataset.closing === '1') return;
    t.dataset.closing = '1';
    t.style.opacity = '0';
    setTimeout(function () { if (t.parentNode) t.remove(); }, 220);
  };
  t.addEventListener('click', dismiss);

  var duration = Math.min(8000, Math.max(4500, 2800 + text.length * 55));
  setTimeout(dismiss, duration);
}

/* ══════════════════════════
   THEME
══════════════════════════ */
function initTheme() {
  var v2 = localStorage.getItem('citaspro_theme_v2');
  var saved = v2 ? (localStorage.getItem('citaspro_theme') || 'light') : 'light';
  if (!v2) {
    try { localStorage.setItem('citaspro_theme_v2', '1'); } catch (e) {}
  }
  applyTheme(saved);
}

function applyTheme(theme) {
  var t = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', t);
  try {
    localStorage.setItem('citaspro_theme', t);
    localStorage.setItem('citaspro_theme_v2', '1');
  } catch (e) {}
  var metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', t === 'dark' ? '#07090F' : '#F5F5F7');

  var icon = t === 'dark'
    ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>'
    : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  var allThemeBtns = document.querySelectorAll('[onclick="toggleTheme()"]');
  for (var i = 0; i < allThemeBtns.length; i++) {
    if (!allThemeBtns[i].classList.contains('toggle')) allThemeBtns[i].innerHTML = icon;
  }
  var btn = G('theme-toggle');
  if (btn) btn.innerHTML = icon;

  var tglBiz = G('toggle-dark-mode-biz');
  if (tglBiz) tglBiz.classList.toggle('on', t === 'light');
  var tglWk = G('toggle-dark-mode');
  if (tglWk) tglWk.classList.toggle('on', t === 'light');
}

function toggleTheme() {
  var current = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

/* ══════════════════════════
   NAVEGACIÓN
══════════════════════════ */
function goTo(id) {
  // 🧹 1. Limpiaparabrisas: Restaurar scroll si estaba bloqueado
  document.body.style.overflow = '';

  // 🧹 2. Limpiaparabrisas: Cerrar todos los modales oscuros genéricos (.ov)
  document.querySelectorAll('.ov').forEach(function (o) { o.classList.remove('on'); });

  // 🧹 3. Limpiaparabrisas: Destruir modales a pantalla completa de la tienda
  var prodModal = document.getElementById('prod-modal-overlay');
  if (prodModal) prodModal.remove();

  // 🧹 4. Limpiaparabrisas: Cerrar carrito de compras si se quedó abierto
  var cartOv = document.getElementById('cart-overlay');
  var cartDr = document.getElementById('cart-drawer');
  if (cartOv) cartOv.classList.remove('on');
  if (cartDr) cartDr.classList.remove('on');

  var ss = document.querySelectorAll('.scr');
  for (var i = 0; i < ss.length; i++) ss[i].classList.remove('on');
  var s = G(id); if (s) s.classList.add('on');
  window.scrollTo(0, 0);
}

function goBiz() {
  goTo('s-biz');
  if (DB.currentBiz) { if (typeof showBizPanel === 'function') showBizPanel(); }
  else { if (typeof showBizReg === 'function') showBizReg(); }
}

function goWorker() {
  goTo('s-worker');
  if (DB.currentWorker) { if (typeof showWorkerPanel === 'function') showWorkerPanel(); }
}

function goClientFromBiz() {
  if (CUR) { if (typeof loadBizDirect === 'function') loadBizDirect(CUR.id); }
  else goTo('s-portal');
}

/* ══════════════════════════
   HELPERS DE DATOS Y NOTIFICACIONES
══════════════════════════ */
function getBizById(id) {
  return DB.businesses.filter(function (b) { return b.id === id; })[0] || null;
}

function isBizExpired(biz) {
  if (!biz) return false;
  if (biz.plan === 'lifetime') return false;
  if (biz.plan === 'expired' || biz.plan === 'suspended') return true;
  if (biz.expires_at) {
    try {
      var exp = new Date(biz.expires_at + 'T23:59:59');
      var now = new Date();
      if (now > exp) return true;
    } catch (e) {}
  }
  return false;
}
window.isBizExpired = isBizExpired;

function getWorkerById(bizId, workerId) {
  var biz = getBizById(bizId); if (!biz) return null;
  return (biz.workers || []).filter(function (w) { return w.id === workerId; })[0] || null;
}

function addNotificationToWorker(bizId, workerId, notif) {
  var w = getWorkerById(bizId, workerId); if (!w) return;
  if (!w.notifications) w.notifications = [];
  w.notifications.unshift({
    id: Date.now(), type: notif.type,
    msg: notif.msg || notif.title, title: notif.title || notif.msg,
    body: notif.body || (notif.data ? notif.data.detail : ''),
    data: notif.data || {}, read: false,
    date: new Date().toISOString().split('T')[0]
  });
  if (w.notifications.length > 50) w.notifications = w.notifications.slice(0, 50);
  saveDB();
}

function notifyWorker(bizId, workerId, type, title, data) {
  addNotificationToWorker(bizId, workerId, { type: type, title: title, body: data.detail || '', data: data });
}

function planTag(plan) {
  var m = { active: { c: '#22C55E', l: 'Activo' }, trial: { c: '#F59E0B', l: 'Prueba' }, expired: { c: '#EF4444', l: 'Vencido' } };
  var x = m[plan] || { c: '#475569', l: '—' };
  return '<span style="background:' + x.c + '22;color:' + x.c + ';border:1px solid ' + x.c + '44;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700">' + x.l + '</span>';
}

/* ══════════════════════════
   SINCRONIZACIÓN CON LA NUBE
══════════════════════════ */
async function forceCloudSync() {
  try {
    if (DB && DB.admin && DB.admin.auth) {
      var token = localStorage.getItem('citaspro_admin_token') || '';
      var headers = {};
      if (token) headers['Authorization'] = 'Bearer ' + token;

      var res = await fetch('/api/get-db', { headers: headers });
      if (res.ok) {
        var cloudBusinesses = await res.json();
        var local = loadDB();
        local.businesses = cloudBusinesses;
        localStorage.setItem(DBKEY, JSON.stringify(local));
        DB = local;

        if (typeof CUR !== 'undefined' && CUR && typeof initBizPanel === 'function') {
          CUR = DB.businesses.find(function (b) { return b.id === CUR.id; }) || CUR;
          initBizPanel(true);
        }

        if (typeof CUR_WORKER !== 'undefined' && CUR_WORKER && DB.currentWorker) {
          var freshBiz = getBizById(DB.currentWorker.bizId);
          if (freshBiz) {
            CUR = freshBiz;
            var freshWorker = (freshBiz.workers || []).find(function (w) { return w.id === DB.currentWorker.workerId; });
            if (freshWorker) {
              CUR_WORKER = freshWorker;
              if (typeof initWorkerPanel === 'function') initWorkerPanel(true);
            }
          }
        }
      }
    } else {
      // 1. Buscar lista de negocios públicos
      var pubRes = await fetch('/api/public-businesses');
      if (pubRes.ok) {
        var publicBiz = await pubRes.json();
        var localDB = loadDB();
        // Mezclar sin perder los datos detallados (trabajadores, servicios) que ya tengamos en memoria
        var mergedBizs = publicBiz.map(function (pb) {
          var existing = localDB.businesses.find(function (b) { return b.id === pb.id; });
          if (existing && existing.workers) {
            return Object.assign({}, pb, existing);
          }
          return pb;
        });
        localDB.businesses = mergedBizs;
        localStorage.setItem(DBKEY, JSON.stringify(localDB));
        DB = localDB;
      }
      // 2. Si está logueado, sincronizar su negocio localmente
      if (DB && (DB.currentBiz || DB.currentWorker)) {
        var bizId = DB.currentBiz || (DB.currentWorker ? DB.currentWorker.bizId : null);
        if (bizId && typeof fetchBizFromCloud === 'function' && typeof syncBizToLocal === 'function') {
          var cloudBiz = await fetchBizFromCloud(bizId);
          if (cloudBiz) {
            syncBizToLocal(cloudBiz);
            if (DB.currentWorker) {
              var freshWk = (cloudBiz.workers || []).find(function (w) { return String(w.id) === String(DB.currentWorker.workerId); });
              if (freshWk) CUR_WORKER = freshWk;
            }
            saveDB();
            if (DB.currentBiz && typeof initBizPanel === 'function') initBizPanel(true);
            if (DB.currentWorker && typeof initWorkerPanel === 'function') initWorkerPanel(true);
          }
        }
      }
    }
  } catch (e) { console.error("Error sync:", e); }
}

window.addEventListener('load', function () { setTimeout(forceCloudSync, 500); });

window.autoCompletePastAppointments = function (biz) {
  if (!biz) return false;
  var _ahora = (typeof ahoraEnNegocio === 'function') ? ahoraEnNegocio(biz.country || 'ES') : new Date();
  var ahoraMins = _ahora.getHours() * 60 + _ahora.getMinutes();
  var hoyStr = _ahora.getFullYear() + '-' + String(_ahora.getMonth() + 1).padStart(2, '0') + '-' + String(_ahora.getDate()).padStart(2, '0');
  var cambios = false;

  function checkAppt(a, services) {
    if (a.status !== 'confirmed' && a.status !== 'rescheduled') return;
    if (a.date > hoyStr) return;
    if (a.date === hoyStr) {
      var pts = (a.time || '00:00').split(':').map(Number);
      var minCita = pts[0] * 60 + pts[1];
      var dur = 30;
      if (services && services.length) {
        var svc = services.find(function (s) { return s.name === a.svc; });
        if (svc) dur = parseInt(svc.dur) || 30;
      }
      if (ahoraMins < minCita + dur) return;
    }
    a.status = 'completed';
    cambios = true;

    // Disparar recompensa de lealtad si se completó automáticamente
    if (typeof checkLoyaltyReward === 'function' && biz.id) {
      checkLoyaltyReward(biz.id, a);
    }
  }

  (biz.workers || []).forEach(function (w) { (w.appointments || []).forEach(function (a) { checkAppt(a, w.services); }); });
  (biz.appointments || []).forEach(function (a) { checkAppt(a, biz.services); });

  return cambios;
};

/* ══════════════════════════
   AUTO-LOGIN
══════════════════════════ */
async function restaurarSesion() {
  DB = loadDB();
  var hash = window.location.hash;
  if (hash && (hash.indexOf('#b/') === 0 || hash.indexOf('#manage/') === 0)) return;

  // 1. Check for Supabase Auth (Google OAuth redirect)
  if (typeof supabase !== 'undefined' && window.AppEnv) {
    try {
      const sbClient = supabase.createClient(window.AppEnv.SUPABASE_URL, window.AppEnv.SUPABASE_ANON_KEY);
      const { data: { session }, error } = await sbClient.auth.getSession();
      
      if (session && session.user && session.user.email) {
        // Mostrar un pequeño indicador opcional
        const globalLoader = document.getElementById('s-global-loader');
        if(globalLoader) globalLoader.classList.add('on');

        // Enviar a nuestro backend
        const res = await fetch('/api/google-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            email: session.user.email,
            name: session.user.user_metadata?.full_name || '',
            avatar: session.user.user_metadata?.avatar_url || ''
          })
        });

        if (res.ok) {
          const data = await res.json();
          
          if (data.type === 'business') {
            DB.currentBiz = data.biz.id;
            DB.currentWorker = null;
            saveDB();
            CUR = data.biz;
            if (typeof toast === 'function') toast('Bienvenido/a ' + san(CUR.name || CUR.owner || ''), '#22C55E');
            if (typeof goBiz === 'function') goBiz();
            if(globalLoader) globalLoader.classList.remove('on');
            return;
          } else if (data.type === 'worker') {
            DB.currentWorker = { bizId: data.worker.business_id, workerId: data.worker.id };
            DB.currentBiz = null;
            saveDB();
            
            var workerBiz = getBizById(DB.currentWorker.bizId);
            if (workerBiz) CUR = workerBiz;
            CUR_WORKER = data.worker;

            if (typeof toast === 'function') toast('Bienvenido/a ' + san(CUR_WORKER.name), '#22C55E');
            if (typeof goWorker === 'function') goWorker();
            if(globalLoader) globalLoader.classList.remove('on');
            return;
          } else if (data.type === 'new') {
            if (typeof window.startGoogleRegistration === 'function') {
              window.startGoogleRegistration(data.email, data.name);
            }
            if(globalLoader) globalLoader.classList.remove('on');
            return;
          }
        }
      }
    } catch (e) {
      console.error("Error validando sesión de Google:", e);
    }
  }

  // 2. Fallback a sesión local (Citas Pro DB)
  if (DB && DB.currentWorker) {
    var workerBiz = getBizById(DB.currentWorker.bizId);
    if (workerBiz) {
      CUR = workerBiz;
      var w = (workerBiz.workers || []).find(function (x) { return x.id === DB.currentWorker.workerId; });
      if (w) CUR_WORKER = w;
      if (typeof goWorker === 'function') goWorker();
      return;
    }
  }

  if (DB && DB.currentBiz && !DB.currentWorker) {
    CUR = getBizById(DB.currentBiz);
    if (CUR) { if (typeof goBiz === 'function') goBiz(); return; }
  }

  if (typeof goTo === 'function') goTo('s-portal');
}

function togglePassEye(inputId, btnEl) {
  var inp = document.getElementById(inputId); if (!inp) return;
  var svgMostrar = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
  var svgOcultar = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';
  if (inp.type === 'password') {
    inp.type = 'text'; btnEl.innerHTML = svgOcultar; btnEl.style.color = 'var(--blue)';
  } else {
    inp.type = 'password'; btnEl.innerHTML = svgMostrar; btnEl.style.color = 'var(--muted)';
  }
}
window.togglePassEye = togglePassEye;

// Se ejecutará desde app.js (window.onload) después de cargar los componentes