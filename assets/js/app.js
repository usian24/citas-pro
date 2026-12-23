'use strict';
//  app.js
/* ══════════════════════════
   SELECTOR DE PAÍS
══════════════════════════ */
function toggleCountryDropdown() {
  var dd = G('br-country-dropdown');
  if (!dd) return;
  dd.style.display = dd.style.display === 'none' ? 'block' : 'none';
}

function selectCountry(code, label) {
  var input = G('br-country');
  var display = G('br-country-label');
  var dd = G('br-country-dropdown');
  if (input) input.value = code;
  if (display) display.textContent = label;
  if (dd) dd.style.display = 'none';
}

window.toggleCountryDropdown = toggleCountryDropdown;
window.selectCountry = selectCountry;

/* ══════════════════════════
   QR
══════════════════════════ */
function generateQR(text, containerId) {
  var container = G(containerId);
  if (!container) return;
  var size = 180;
  var imgUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=' + size + 'x' + size + '&data=' + encodeURIComponent(text) + '&bgcolor=ffffff&color=000000&margin=10';
  var img = document.createElement('img');
  img.src = imgUrl;
  img.width = size;
  img.height = size;
  img.alt = 'Código QR';
  img.style.borderRadius = '8px';
  img.style.display = 'block';
  img.onerror = function () {
    container.innerHTML = '<div style="padding:20px;color:var(--muted);font-size:13px;text-align:center">Conecta a internet para ver el QR</div>';
  };
  container.innerHTML = '';
  container.appendChild(img);
}

function openQRModal() {
  if (!CUR) return;
  var link = window.location.origin + '/app#b/' + CUR.id;
  var el = G('qr-link-text');
  if (el) el.textContent = link;
  generateQR(link, 'qr-code');
  var wa = G('qr-wa-btn');
  if (wa) wa.href = 'https://wa.me/?text=' + encodeURIComponent('Reserva tu cita en ' + CUR.name + ' → ' + link);
  openOv('ov-qr');
}

/* ══════════════════════════
   FIDELIZACIÓN UNIFICADA (TARJETA DE SELLOS O PUNTOS)
══════════════════════════ */
window.normalizeLoyaltyConfig = function (raw) {
  var cfg = (raw && typeof raw === 'object') ? raw : {};
  var mode = cfg.mode === 'points' ? 'points' : 'stamps';
  var stamps = Math.min(30, Math.max(2, parseInt(cfg.stamps, 10) || 10));
  var points_goal = Math.min(10000, Math.max(10, parseInt(cfg.points_goal, 10) || 100));
  var reward_type = (cfg.reward_type === 'discount_pct' || cfg.reward_type === 'free_product' || cfg.reward_type === 'free_service')
    ? cfg.reward_type
    : 'free_service';
  var reward_pct = reward_type === 'free_service' ? 100 : Math.min(100, Math.max(1, parseInt(cfg.reward_pct, 10) || 50));
  var reward_product_id = String(cfg.reward_product_id || '').trim();
  var reward_product_name = String(cfg.reward_product_name || '').trim();
  return {
    active: cfg.active !== undefined ? Boolean(cfg.active) : false,
    mode: mode,
    stamps: stamps,
    points_goal: points_goal,
    goal: mode === 'points' ? points_goal : stamps,
    unit: mode === 'points' ? 'puntos' : 'sellos',
    reward_type: reward_type,
    reward_pct: reward_pct,
    reward_product_id: reward_product_id,
    reward_product_name: reward_product_name,
    reward_label: reward_type === 'free_product'
      ? ((reward_product_name || 'Producto') + ' gratis')
      : (reward_type === 'free_service' ? 'Servicio gratis' : (reward_pct + '% dto. en servicio'))
  };
};

window._resolveClientLoyaltyBalance = function (biz, phone, email, allAppts) {
  var cfg = window.normalizeLoyaltyConfig(biz && biz.loyalty);
  var e1 = String(email || '').toLowerCase().trim();
  var p1 = String(phone || '').replace(/\D/g, '');
  var match = null;
  var list = (biz && Array.isArray(biz.clientLoyalty)) ? biz.clientLoyalty : [];
  if (list.length > 0 && (e1 || p1)) {
    match = list.find(function (c) {
      var ce = String(c.email || '').toLowerCase().trim();
      var cp = String(c.phone || '').replace(/\D/g, '');
      if (e1 && ce && e1 === ce) return true;
      if (p1 && cp && (p1 === cp || (p1.length >= 8 && cp.endsWith(p1.slice(-8))) || (cp.length >= 8 && p1.endsWith(cp.slice(-8))))) return true;
      return false;
    });
  }
  if (match && (match.points > 0 || match.last_visit_at)) {
    return parseInt(match.points, 10) || 0;
  }
  // Fallback retrocompatible: clientes antiguos con citas completadas previas a Caja
  if (cfg.mode === 'stamps' && Array.isArray(allAppts) && (e1 || p1)) {
    var pastCompleted = allAppts.filter(function (x) {
      if (x.status !== 'completed') return false;
      var xe = String(x.email || '').toLowerCase().trim();
      var xp = String(x.phone || '').replace(/\D/g, '');
      if (e1 && xe && e1 === xe) return true;
      if (p1 && xp && (p1 === xp || (p1.length >= 8 && xp.endsWith(p1.slice(-8))))) return true;
      return false;
    }).length;
    return pastCompleted > 0 ? (pastCompleted % cfg.goal) : 0;
  }
  return match ? (parseInt(match.points, 10) || 0) : 0;
};

window.renderLoyaltyCardHtml = function (opts) {
  opts = opts || {};
  var cfg = window.normalizeLoyaltyConfig(opts.loyalty);
  if (!cfg.active && !opts.forceShow) return '';
  var pts = Math.max(0, parseInt(opts.points, 10) || 0);
  var goal = cfg.goal;
  var ready = pts >= goal;
  var shown = Math.min(pts, goal);
  var remaining = Math.max(0, goal - pts);
  var pct = Math.min(100, Math.round((shown / goal) * 100));
  var title = opts.title || (cfg.mode === 'points' ? 'Tarjeta de Puntos' : 'Tarjeta de Fidelidad');
  var subtitle = opts.subtitle || ('Premio: ' + cfg.reward_label);

  var svgCheck = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
  var svgGift = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>';

  var bodyHtml = '';
  if (cfg.mode === 'stamps' && goal <= 20) {
    var circles = '';
    for (var i = 1; i <= goal; i++) {
      var isOn = i <= shown;
      var isLast = i === goal;
      circles += '<span class="loy-stamp' + (isOn ? ' on' : '') + (isLast ? ' goal' : '') + '">'
        + (isLast ? svgGift : (isOn ? svgCheck : ''))
        + '</span>';
    }
    bodyHtml = '<div class="loy-stamps-grid' + (goal > 10 ? ' wrap' : '') + '">' + circles + '</div>';
  } else {
    bodyHtml = '<div class="loy-bar-track"><div class="loy-bar-fill' + (ready ? ' ready' : '') + '" style="width:' + pct + '%"></div></div>';
  }

  var footerMsg = ready
    ? '<span class="loy-msg ready">Premio listo para canjear en caja (' + san(cfg.reward_label) + ')</span>'
    : '<span class="loy-msg">Faltan ' + remaining + ' ' + san(cfg.unit) + ' para ' + san(cfg.reward_label.toLowerCase()) + '</span>';

  return '<div class="loy-wallet-card' + (ready ? ' is-ready' : '') + '">'
    + '<div class="loy-wallet-top">'
    + '  <div class="loy-wallet-titles">'
    + '    <div class="loy-wallet-title">' + san(title) + '</div>'
    + '    <div class="loy-wallet-sub">' + san(subtitle) + '</div>'
    + '  </div>'
    + '  <span class="loy-wallet-pill' + (ready ? ' ready' : '') + '">' + pts + ' / ' + goal + ' ' + san(cfg.unit) + '</span>'
    + '</div>'
    + bodyHtml
    + '<div class="loy-wallet-foot">' + footerMsg + '</div>'
    + '</div>';
};

window.buildLoyaltyHtml = function (a, allAppts) {
  if (!a) return '';
  var bizId = a.business_id || (typeof CUR !== 'undefined' && CUR ? CUR.id : null) || (typeof CUR_WORKER !== 'undefined' && CUR_WORKER ? CUR_WORKER.business_id : null);
  var biz = typeof getBizById === 'function' ? getBizById(bizId) : null;
  if (!biz && typeof DB !== 'undefined' && DB.businesses) biz = DB.businesses.find(function (b) { return b.id === bizId; });
  if (!biz && typeof CUR !== 'undefined' && CUR) biz = CUR;
  if (!biz) return '';

  var cfg = window.normalizeLoyaltyConfig(biz.loyalty);
  if (!cfg.active) return '';

  var pts = window._resolveClientLoyaltyBalance(biz, a.phone, a.email, allAppts || []);
  if (pts <= 0) return '';

  return window.renderLoyaltyCardHtml({
    loyalty: cfg,
    points: pts,
    title: 'Tarjeta de Fidelidad'
  });
};

window.buildClientLoyaltyHtml = function (bizId, phone, email, name) {
  var biz = typeof getBizById === 'function' ? getBizById(bizId) : null;
  if (!biz && typeof DB !== 'undefined' && DB.businesses) biz = DB.businesses.find(function (b) { return b.id === bizId; });
  if (!biz) return '';

  var cfg = window.normalizeLoyaltyConfig(biz.loyalty);
  if (!cfg.active) return '';

  var allAppts = [];
  (biz.workers || []).forEach(function (w) { (w.appointments || []).forEach(function (ap) { allAppts.push(ap); }); });
  (biz.appointments || []).forEach(function (ap) { allAppts.push(ap); });

  var pts = window._resolveClientLoyaltyBalance(biz, phone, email, allAppts);
  var firstName = name ? String(name).trim().split(' ')[0] : 'Cliente';

  return window.renderLoyaltyCardHtml({
    loyalty: cfg,
    points: pts,
    title: 'Hola, ' + firstName + ' · Tu Tarjeta'
  });
};

window.checkLoyaltyReward = function (bizId, appt) {
  if (!appt || !appt.email) return;
  var biz = typeof getBizById === 'function' ? getBizById(bizId) : null;
  if (!biz && typeof DB !== 'undefined' && DB.businesses) biz = DB.businesses.find(function (b) { return b.id === bizId; });
  if (!biz) return;

  var cfg = window.normalizeLoyaltyConfig(biz.loyalty);
  if (!cfg.active) return;
  var MAX_STAMPS = cfg.goal;

  var allAppts = [];
  (biz.workers || []).forEach(function (w) { (w.appointments || []).forEach(function (a) { allAppts.push(a); }); });
  (biz.appointments || []).forEach(function (a) { allAppts.push(a); });

  var pastCompleted = allAppts.filter(function (x) {
    if (x.status !== 'completed' || String(x.id) === String(appt.id)) return false;
    if (x.date && appt.date && new Date(x.date) > new Date(appt.date)) return false;
    var e1 = String(appt.email || '').toLowerCase().trim(); var e2 = String(x.email || '').toLowerCase().trim();
    if (e1 && e2 && e1 === e2) return true;
    return false;
  }).length;

  if (cfg.mode === 'stamps' && pastCompleted % MAX_STAMPS === (MAX_STAMPS - 1) && appt.status === 'completed') {
    fetch('/api/send-email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'loyalty_reward', to: appt.email, data: { clientName: appt.client, bizName: biz.name } }) }).catch(function (e) { console.error(e); });
  }
};
function copyText(txt) {
  try { navigator.clipboard.writeText(txt); } catch (e) { }
  toast('Copiado', '#4A7FD4');
}

/* ══════════════════════════
   FUNCIONES DE NUBE
══════════════════════════ */
async function fetchBizFromCloud(bizId) {
  try {
    const response = await fetch('/api/get-biz?id=' + bizId + '&_t=' + Date.now(), {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache'
      }
    });
    if (response.ok) {
      const data = await response.json();
      return data;
    }
  } catch (err) {
    console.error('Error obteniendo datos de la nube:', err);
  }
  return null;
}

function syncBizToLocal(cloudData) {
  if (typeof window.autoCompletePastAppointments === 'function') {
    if (window.autoCompletePastAppointments(cloudData)) {
      if (typeof syncAppointmentsToCloud === 'function') syncAppointmentsToCloud(cloudData);
    }
  }
  let index = DB.businesses.findIndex(b => b.id === cloudData.id);
  if (index >= 0) {
    DB.businesses[index] = cloudData;
  } else {
    DB.businesses.push(cloudData);
  }
  CUR = cloudData;
  if (typeof CUR_WORKER !== 'undefined' && CUR_WORKER && DB && DB.currentWorker && String(cloudData.id) === String(DB.currentWorker.bizId)) {
    const freshWorker = (cloudData.workers || []).find(w => String(w.id) === String(DB.currentWorker.workerId));
    if (freshWorker) CUR_WORKER = freshWorker;
  }
}

/* ══════════════════════════
   WINDOW.ONLOAD
══════════════════════════ */
window.onload = async function () {
  // Asegurar que el loader se apague pase lo que pase en 1.5s (Fallback)
  setTimeout(() => {
    const gl = document.getElementById('s-global-loader');
    if (gl) gl.classList.remove('on');
  }, 1500);

  try {
    if (typeof bootComponents === 'function') {
      await bootComponents();
    }
  } catch (err) {
    console.error("Error booting components:", err);
  }

  try { DB = loadDB(); } catch(e){}
  try { initREG(); } catch(e){}
  try { initCSEL(); } catch(e){}
  try { initTheme(); } catch(e){}

  // 🚀 CORRECCIÓN: Verificar el hash de reseteo ANTES de restaurar la sesión.
  const initialHash = window.location.hash;
  if (initialHash && initialHash.startsWith('#reset-password/')) {
    const token = initialHash.split('/')[1];
    if (token && typeof showResetPasswordScreen === 'function') {
      goTo('s-portal');
      showResetPasswordScreen(token);
    }
    const globalLoader = document.getElementById('s-global-loader');
    if(globalLoader) globalLoader.classList.remove('on');
    return; // Detener la ejecución para que no redirija al portal
  }

  // ¡MUY IMPORTANTE! Restaurar la sesión DESPUÉS de que bootComponents haya insertado el HTML de las vistas.
  if (typeof restaurarSesion === 'function') restaurarSesion();

  // INTERCEPTAR ?plan=... o ?action=login|register
  const urlParams = new URLSearchParams(window.location.search);
  const planIntent = urlParams.get('plan');
  const actionIntent = urlParams.get('action');
  const isPortalVisible = !((typeof CUR !== 'undefined' && CUR) || (typeof CUR_WORKER !== 'undefined' && CUR_WORKER));

  if (isPortalVisible) {
    if (planIntent && (planIntent === 'mensual' || planIntent === 'trimestral' || planIntent === 'anual')) {
      setTimeout(function() {
        if (typeof toast === 'function') toast('Primero regístrate y crea tu negocio para proceder al pago.', '#4A7FD4');
        if (typeof openRegModal === 'function') openRegModal();
      }, 250);
    } else if (actionIntent === 'register') {
      setTimeout(function() {
        if (typeof openRegModal === 'function') openRegModal();
      }, 150);
    } else if (actionIntent === 'login') {
      setTimeout(function() {
        if (typeof openLoginModal === 'function') openLoginModal();
      }, 150);
    }
  }

  // Sincronizar visualmente los interruptores de idioma ahora que los componentes ya existen
  if (typeof window.syncLanguageToggles === 'function') window.syncLanguageToggles();

  // APAGAR EL LOADER GLOBAL
  setTimeout(() => {
    const globalLoader = document.getElementById('s-global-loader');
    if(globalLoader) globalLoader.classList.remove('on');
  }, 200); // Pequeño retraso para asegurar que todo se haya pintado suavemente

  /* Cerrar overlays al click en fondo */
  document.querySelectorAll('.ov').forEach(function (o) {
    o.addEventListener('click', function (e) { if (e.target === o) closeOv(o.id); });
  });

  /* Cerrar dropdown país al click fuera */
  document.addEventListener('click', function (e) {
    var wrapper = G('country-wrapper');
    if (wrapper && !wrapper.contains(e.target)) {
      var dd = G('br-country-dropdown');
      if (dd) dd.style.display = 'none';
    }
  });

  /* Toggle tema día/noche */
  on('theme-toggle', 'click', toggleTheme);

  on('btn-crear', 'click', function () { openRegModal(); });
  on('btn-login', 'click', function () { openLoginModal(); });

  /* Modal registro */
  on('rm-close1', 'click', function () { closeOv('ov-registro'); });
  on('rm-close2', 'click', function () { closeOv('ov-registro'); });
  on('rm-btn-next', 'click', rmGoStep2);
  on('rm-btn-verify', 'click', rmVerify);
  on('rm-btn-resend', 'click', rmResend);
  on('rm-btn-back', 'click', function () {
    var s1 = G('rm-step1'), s2 = G('rm-step2');
    if (s1) s1.style.display = 'block';
    if (s2) s2.style.display = 'none';
    hideErr('rm-err2');
  });
  on('rm-go-login', 'click', function () { closeOv('ov-registro'); openLoginModal(); });
  on('rm-pass', 'input', function () { updateRmPassStrength(this.value); });
  on('rm-pass', 'keydown', function (e) { if (e.key === 'Enter') rmGoStep2(); });

  [0, 1, 2, 3, 4, 5].forEach(function (i) {
    var box = G('rc' + i);
    if (!box) return;
    box.addEventListener('input', function () { codeInput(i); });
    box.addEventListener('keydown', function (e) { codeKey(e, i); });
  });

  document.addEventListener('paste', function (e) {
    var focused = document.activeElement;
    if (!focused || !focused.id || !focused.id.match(/^rc\d/)) return;
    var pasted = (e.clipboardData || window.clipboardData).getData('text');
    var digits = pasted.replace(/[^0-9]/g, '').slice(0, 6);
    if (digits.length >= 4) {
      e.preventDefault();
      [0, 1, 2, 3, 4, 5].forEach(function (i) {
        var b = G('rc' + i);
        if (b) b.value = digits[i] || '';
      });
      if (digits.length === 6) setTimeout(rmVerify, 300);
    }
  });

  /* Modal login */
  on('login-close', 'click', function () { closeOv('ov-login'); });
  on('li-btn-login', 'click', doLogin);
  on('li-pass', 'keydown', function (e) { if (e.key === 'Enter') doLogin(); });
  on('li-email', 'keydown', function (e) { if (e.key === 'Enter') { var p = G('li-pass'); if (p) p.focus(); } });
  on('li-forgot', 'click', openForgotModal);
  on('li-go-register', 'click', function () { closeOv('ov-login'); openRegModal(); });

  /* Modal forgot */
  on('forgot-close', 'click', function () { closeOv('ov-forgot'); });
  on('fp-btn-send', 'click', doForgot);
  on('fp-email', 'keydown', function (e) { if (e.key === 'Enter') doForgot(); });
  on('fp-btn-back', 'click', function () { closeOv('ov-forgot'); openLoginModal(); });

  /* Admin panel */
  on('adm-login-btn', 'click', doAdminLogin);
  on('adm-pass', 'keydown', function (e) { if (e.key === 'Enter') doAdminLogin(); });
  on('adm-back-btn', 'click', function () { goTo('s-portal'); });
  on('adm-home-btn', 'click', function () { goTo('s-portal'); });

  on('adm-out-btn', 'click', function () {
    if (typeof doAdminLogout === 'function') doAdminLogout();
  });

  on('adm-notif-btn', 'click', function () { renderNotifications(); openOv('ov-notif'); });
  on('cfg-save-btn', 'click', function () { toast('Configuración guardada', '#4A7FD4'); });
  on('cfg-pass-btn', 'click', function () {
    var p1 = V('cfg-pass1'), p2 = V('cfg-pass2');
    if (!p1 || p1 !== p2) { showErr('cfg-pass-err', 'Las contraseñas no coinciden.'); return; }
    if (p1.length < 8) { showErr('cfg-pass-err', 'Mínimo 8 caracteres.'); return; }
    hideErr('cfg-pass-err'); toast('Contraseña actualizada', '#4A7FD4');
  });

  // NUEVO: Cambio de contraseña para el dueño de la tienda (negocio)
  on('biz-pass-btn', 'click', async function () {
    var p1 = V('biz-pass-new'), p2 = V('biz-pass-confirm');
    hideErr('biz-pass-err');
    
    if (!p1 || p1.length < 6) { showErr('biz-pass-err', 'La contraseña debe tener al menos 6 caracteres.'); return; }
    if (p1 !== p2) { showErr('biz-pass-err', 'Las contraseñas no coinciden.'); return; }
    
    const btn = G('biz-pass-btn');
    const ogTxt = btn.textContent;
    btn.textContent = 'Actualizando...';
    btn.disabled = true;

    try {
      const res = await fetch('/api/update-biz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: CUR.id, pass: p1 })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Error al actualizar contraseña.');
      
      toast('¡Contraseña actualizada exitosamente!', '#22C55E');

      // Nunca guardar contraseñas en texto plano en memoria ni en localStorage
      if (typeof CUR !== 'undefined' && CUR) {
        delete CUR.password;
        delete CUR.pass;
      }
      if (typeof saveDB === 'function') saveDB();

      G('biz-pass-new').value = '';
      G('biz-pass-confirm').value = '';
      closeOv('ov-config-biz');
    } catch (e) {
      showErr('biz-pass-err', 'Error: ' + (e.message || 'Error al actualizar contraseña.'));
    } finally {
      btn.textContent = ogTxt;
      btn.disabled = false;
    }
  });

  on('close-notif', 'click', function () { closeOv('ov-notif'); });
  on('close-biz-profile', 'click', function () { closeOv('ov-biz-profile'); });

  /* Biz registro */
  on('reg-start-btn', 'click', function () { bizRegStep(1); });
  on('login-toggle-btn', 'click', function () { goTo('s-portal'); openLoginModal(); });
  on('back-1', 'click', function () { bizRegStep(0); });
  on('back-2', 'click', function () { bizRegStep(1); });
  on('back-3', 'click', function () { bizRegStep(2); });
  on('back-4', 'click', function () { bizRegStep(3); });
  on('back-5', 'click', function () { bizRegStep(4); });
  on('back-6', 'click', function () { bizRegStep(5); });
  on('next-1', 'click', function () { bizRegStep(2); });
  on('next-2', 'click', function () { bizRegStep(3); });
  on('next-3', 'click', function () { bizRegStep(4); });
  on('next-4', 'click', function () { bizRegStep(5); });
  on('next-5', 'click', function () { bizRegStep(6); });
  on('skip-5', 'click', function () { bizRegStep(6); });
  on('next-6', 'click', function () { bizRegStep(7); });

  on('enter-panel-btn', 'click', function () {
    CUR = DB.businesses.filter(function (b) { return b.id === DB.currentBiz; })[0];
    if (typeof saveDB === 'function') saveDB();
    if (CUR) {
      if (typeof showBizPanel === 'function') showBizPanel();
    } else {
      showRegStep(0);
    }
  });

  on('copy-link-reg', 'click', copyLink);
  on('br-pass', 'input', function () { updatePassStrength(this.value); });

  [['barberia', 'Barbería'], ['peluqueria', 'Peluquería'], ['unias', 'Uñas'], ['salon', 'Salón'], ['spa', 'Spa'], ['estetica', 'Estética']].forEach(function (t) {
    on('type-' + t[0], 'click', function () { selType('type-' + t[0], t[1]); });
  });
  [['sz-1', '1'], ['sz-24', '2-4'], ['sz-59', '5-9'], ['sz-10', '10+']].forEach(function (s) {
    on(s[0], 'click', function () { selSize(s[0], s[1]); });
  });

  /* Biz panel — dueño */
  on('biz-out-btn', 'click', function () {
    if (typeof bizLogout === 'function') bizLogout();
  });

  on('copy-link-btn', 'click', copyLink);
  on('view-portal-btn', 'click', goClientFromBiz);

  on('new-appt-btn', 'click', function () {
    if (typeof openApptModal === 'function') openApptModal();
  });
  on('new-appt-btn2', 'click', function () {
    if (typeof openApptModal === 'function') openApptModal();
  });

  on('add-worker-btn', 'click', function () { openWorkerModal(null); });

  on('save-profile-btn', 'click', function () {
    if (typeof saveBizProfile === 'function') saveBizProfile();
  });

  on('add-gallery-btn', 'click', function () {
    var gi = G('gallery-input'); if (gi) gi.click();
  });

  /* Modales negocio */
  on('close-bar', 'click', function () { closeOv('ov-worker'); });
  on('save-bar-btn', 'click', function () {
    if (typeof saveBizWorkerProfile === 'function') saveBizWorkerProfile();
  });
  on('close-appt', 'click', function () { closeOv('ov-appt'); });
  on('save-appt-btn', 'click', function () {
    if (typeof saveAppt === 'function') saveAppt();
  });

  /* Modal confirmación genérico */
  on('confirm-ok-btn', 'click', function () {
    if (typeof confirmOk === 'function') confirmOk();
  });
  on('confirm-cancel-btn', 'click', function () {
    if (typeof confirmCancel === 'function') confirmCancel();
  });

  /* Modal gestión de cita (cliente) */
  on('close-manage', 'click', function () { closeOv('ov-manage'); window.location.hash = ''; });

  /* Panel trabajador */
  on('wk-out-btn', 'click', function () {
    if (typeof workerLogout === 'function') workerLogout();
  });

  on('wk-copy-link', 'click', function () {
    if (typeof copyWorkerLink === 'function') {
      copyWorkerLink();
    } else if (CUR) {
      try { navigator.clipboard.writeText(window.location.origin + '/app#b/' + CUR.id); } catch (e) { }
      toast('Enlace copiado', '#4A7FD4');
    }
  });

  on('wk-add-gallery-btn', 'click', function () {
    var gi = G('wk-gallery-input'); if (gi) gi.click();
  });
  on('save-wk-profile-btn', 'click', function () {
    if (typeof saveWorkerProfile === 'function') saveWorkerProfile();
  });
  on('save-wk-pass-btn', 'click', function () {
    if (typeof saveWorkerPassword === 'function') saveWorkerPassword();
  });
  on('save-wk-horario-btn', 'click', function () {
    if (typeof CUR_WORKER !== 'undefined' && CUR_WORKER) {
      syncWorkerToCloud();
      saveDB();
      toast('Horario guardado', '#4A7FD4');
    }
  });
  on('clear-notif-btn', 'click', function () {
    if (typeof clearWorkerNotifications === 'function') clearWorkerNotifications();
  });
  on('wk-profile-photo-btn', 'click', function () {
    var gi = G('wk-profile-photo-input'); if (gi) gi.click();
  });

  /* Modales trabajador y servicios del dueño */
  on('close-biz-svc', 'click', function () { closeOv('ov-biz-svc'); });
  on('save-biz-svc-btn', 'click', function () {
    if (typeof saveBizSvc === 'function') saveBizSvc();
  });
  on('del-biz-svc-btn', 'click', function () {
    if (typeof deleteCurrentBizSvc === 'function') deleteCurrentBizSvc();
  });
  on('close-wk-appt-detail', 'click', function () { closeOv('ov-wk-appt-detail'); });

  /* Portal cliente — nuevo flujo */
  on('cl-back-btn', 'click', function () { goTo('s-portal'); });
  on('cs1-next', 'click', clStep2);
  on('cs2-next', 'click', function () { clStep4(); });
  on('cs2-back', 'click', function () {
    var n = G('cl-name'), p = G('cl-phone'), e = G('cl-email');
    if (n && CSEL.clientName) n.value = CSEL.clientName;
    if (p && CSEL.clientPhone) p.value = CSEL.clientPhone;
    if (e && CSEL.clientEmail) e.value = CSEL.clientEmail;
    clGoStep(1);
  });
  on('cs3-next', 'click', clStep4);
  on('cs3-back', 'click', function () { clGoStep(2); });
  on('cs4-next', 'click', clStep5);
  on('cs4-back', 'click', function () { clGoStep(3); });
  on('cs5-confirm', 'click', confirmBooking);
  on('cs5-back', 'click', function () { clGoStep(4); });
  on('cl-reset-btn', 'click', resetBooking);

  /* Fotos */
  setupPhotoUpload();
  setupWorkerPhotoUpload();

  /* Eye toggles */
  if (typeof initAllEyeToggles === 'function') initAllEyeToggles();

  /* QR */
  on('qr-btn', 'click', openQRModal);
  on('qr-copy-btn', 'click', function () {
    if (!CUR) return;
    try { navigator.clipboard.writeText(window.location.origin + '/app#b/' + CUR.id); } catch (e) { }
    toast('Enlace copiado', '#4A7FD4');
  });
  on('qr-download-btn', 'click', function () {
    var img = G('qr-code') ? G('qr-code').querySelector('img') : null;
    if (!img) return;
    var a = document.createElement('a');
    a.href = img.src;
    a.download = 'QR-' + ((CUR && CUR.name) || 'citaspro') + '.png';
    a.click();
  });

  /* GLOBALS EXPORTADAS */
  window.admTab = admTab;
  window.bizTab = bizTab;
  window.workerTab = workerTab;
  window.openBizProfile = openBizProfile;
  window.extendTrial = extendTrial;
  window.activateBiz = activateBiz;
  window.suspendBiz = suspendBiz;
  window.deleteBiz = deleteBiz;
  window.copyText = copyText;
  window.filterClientBiz = filterClientBiz;
  window.openBizConfig = typeof openBizConfig === 'function' ? openBizConfig : function () { };
  window.openWorkerConfig = typeof openWorkerConfig === 'function' ? openWorkerConfig : function () { };
  window.openWorkerNotifs = typeof openWorkerNotifs === 'function' ? openWorkerNotifs : function () { };

  window.prevMonth = typeof prevMonth === 'function' ? prevMonth : function () { };
  window.nextMonth = typeof nextMonth === 'function' ? nextMonth : function () { };
  window.selectCalDay = typeof selectCalDay === 'function' ? selectCalDay : function () { };
  window.openApptDetail = typeof openApptDetail === 'function' ? openApptDetail : function () { };
  window.toggleHorarioDay = typeof toggleHorarioDay === 'function' ? toggleHorarioDay : function () { };
  window.openWorkerModal = typeof openWorkerModal === 'function' ? openWorkerModal : function () { };
  window.confirmDeleteWorker = typeof confirmDeleteWorker === 'function' ? confirmDeleteWorker : function () { };
  window.delService = typeof delService === 'function' ? delService : function () { };
  window.loadBizDirect = typeof loadBizDirect === 'function' ? loadBizDirect : function () { };
  window.openQRModal = typeof openQRModal === 'function' ? openQRModal : function () { };
  window.openBizSvcModal = typeof openBizSvcModal === 'function' ? openBizSvcModal : function () { };
  window.confirmDeleteBizSvc = typeof confirmDeleteBizSvc === 'function' ? confirmDeleteBizSvc : function () { };
  window.delWorkerGalleryPhoto = typeof delWorkerGalleryPhoto === 'function' ? delWorkerGalleryPhoto : function () { };
  window.prevWorkerMonth = typeof prevWorkerMonth === 'function' ? prevWorkerMonth : function () { };
  window.nextWorkerMonth = typeof nextWorkerMonth === 'function' ? nextWorkerMonth : function () { };
  window.selectWorkerCalDay = typeof selectWorkerCalDay === 'function' ? selectWorkerCalDay : function () { };
  window.openWorkerApptDetail = typeof openWorkerApptDetail === 'function' ? openWorkerApptDetail : function () { };
  window.toggleWorkerHorarioDay = typeof toggleWorkerHorarioDay === 'function' ? toggleWorkerHorarioDay : function () { };
  window.selectWorker = typeof selectWorker === 'function' ? selectWorker : function () { };
  window.cancelApptByToken = typeof cancelApptByToken === 'function' ? cancelApptByToken : function () { };
  window.confirmOk = typeof confirmOk === 'function' ? confirmOk : function () { };
  window.confirmCancel = typeof confirmCancel === 'function' ? confirmCancel : function () { };
  window.REG = REG;

  /* ARRANQUE CONECTADO A LA NUBE */
  (async function startup() {
    if (typeof bootComponents === 'function') {
      try { await bootComponents(); } catch (e) {}
    }
    const hash = window.location.hash;

    // ─────────────────────────────────────────────────────────────
    // [NUEVO] INTERCEPTAR REDIRECCIÓN DE GOOGLE (SUPABASE AUTH)
    // ─────────────────────────────────────────────────────────────
    if (hash && hash.includes('access_token=') && typeof supabase !== 'undefined') {
      try {
        const supabaseClient = supabase.createClient(window.AppEnv.SUPABASE_URL, window.AppEnv.SUPABASE_ANON_KEY);
        const { data: { session } } = await supabaseClient.auth.getSession();
        
        if (session && session.user) {
          const email = session.user.email;
          const name = session.user.user_metadata?.full_name || '';
          
          // Limpiar hash rápido para que no quede feo en la URL
          window.location.hash = '';

          // Llamar al backend enviando el access_token real de Supabase Auth para verificación criptográfica
          const res = await fetch('/api/google-login', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer ' + (session.access_token || '')
            },
            body: JSON.stringify({ access_token: session.access_token || '', email, name })
          });
          
          if (res.ok) {
            const data = await res.json();
            if (data.token && typeof setAuthToken === 'function') setAuthToken(data.token);
            if (data.type === 'business') {
              syncBizToLocal(data.biz);
              DB.currentWorker = null;
              saveDB();
            } else if (data.type === 'worker') {
              DB.currentWorker = { bizId: data.worker.business_id, workerId: data.worker.id };
              DB.currentBiz = null;
              saveDB();
            } else if (data.type === 'new') {
              // Abrir el modal de registro directamente en la app
              window.location.hash = '';
              goTo('s-portal');
              
              // Esperar a que los modales carguen si aún no lo han hecho (máx 10s)
              let modalWaitAttempts = 0;
              const checkModal = setInterval(() => {
                modalWaitAttempts++;
                const em = document.getElementById('rm-email');
                const modal = document.getElementById('ov-registro');
                if (em && modal) {
                  clearInterval(checkModal);
                  em.value = email;
                  em.readOnly = true;
                  em.style.opacity = '0.7';
                  
                  const pass1 = document.getElementById('rm-pass');
                  if (pass1) pass1.closest('.field').style.display = 'none';
                  const pass2 = document.getElementById('rm-pass2');
                  if (pass2) pass2.closest('.field').style.display = 'none';
                  
                  // Ocultar botón de Google y enlace de Login ya que ya están logueados con Google
                  const googleBtn = document.getElementById('rm-btn-google');
                  if (googleBtn) googleBtn.style.display = 'none';
                  const divider = modal.querySelector('.divider-text');
                  if (divider) divider.style.display = 'none';
                  const loginLink = document.getElementById('rm-go-login');
                  if (loginLink && loginLink.parentElement) loginLink.parentElement.style.display = 'none';

                  window.isGoogleReg = true;
                  modal.classList.add('on');
                } else if (modalWaitAttempts >= 100) {
                  clearInterval(checkModal);
                }
              }, 100);
              return;
            }
          }
        }
      } catch (err) {
        console.error('Error procesando Google Auth:', err);
      }
    }
    // ─────────────────────────────────────────────────────────────

    if (hash && hash.startsWith('#b/')) {
      goTo('s-booking-portal');
      const targetBizId = hash.split('/')[1];

      if (targetBizId) {
        try {
          const cloudBiz = await fetchBizFromCloud(targetBizId);
          if (cloudBiz) {
            syncBizToLocal(cloudBiz);
            DB.currentWorker = null;
            saveDB();
            loadBizDirect(targetBizId);
            return;
          } else {
            toast('el negocio no existe.', '#EF4444');
          }
        } catch (e) {
          if (getBizById(targetBizId)) {
            loadBizDirect(targetBizId);
            return;
          }
        }
      }
      window.location.hash = '';
      goTo('s-portal');
      return;
    }

    if (typeof checkLinkAccess === 'function') {
      const handled = await checkLinkAccess();
      if (handled) return;
    }

    // NUEVO: Detectar enlace de reseteo de contraseña
    if (hash && hash.startsWith('#reset-password/')) {
      const token = hash.split('/')[1];
      if (token && typeof showResetPasswordScreen === 'function') showResetPasswordScreen(token);
      return;
    }

    if (DB.admin && DB.admin.auth) {
      goTo('s-admin');
      showAdminPanel();
      if (typeof connectRealtimeForCurrentUser === 'function') connectRealtimeForCurrentUser();
    } else if (DB.currentWorker) {
      if (typeof showWorkerPanel === 'function') showWorkerPanel();
      else goTo('s-portal');
      if (typeof connectRealtimeForCurrentUser === 'function') connectRealtimeForCurrentUser();
    } else if (DB.currentBiz) {
      if (typeof showBizPanel === 'function') showBizPanel();
      else goTo('s-portal');
      if (typeof connectRealtimeForCurrentUser === 'function') connectRealtimeForCurrentUser();
    } else {
      goTo('s-portal');
    }
  })();

  /* Escuchar cambios de hash */
  window.addEventListener('hashchange', async function () {
    let newHash = window.location.hash;
    if (newHash.startsWith('#b/')) {
      let id = newHash.split('/')[1];
      const freshData = await fetchBizFromCloud(id);
      if (freshData) syncBizToLocal(freshData);
    }
    // NUEVO: Detectar enlace de reseteo de contraseña al cambiar el hash
    if (newHash && newHash.startsWith('#reset-password/')) {
      const token = newHash.split('/')[1];
      if (token && typeof showResetPasswordScreen === 'function') showResetPasswordScreen(token);
      return;
    }
    if (typeof checkLinkAccess === 'function') checkLinkAccess();
  });

  // ══════════════════════════════════════════════════
  // GESTOR DE HISTORIAL DE NAVEGACIÓN GLOBAL
  // ══════════════════════════════════════════════════
  window.addEventListener('popstate', function(event) {
    if (!event.state) return;

    const { view, tab, step } = event.state;

    if (view === 'biz' && tab) {
      if (G('s-biz').classList.contains('on')) {
        navigateToBizState(tab, true);
      }
    } 
    else if (view === 'worker' && tab) {
      if (G('s-worker').classList.contains('on')) {
        navigateToWorkerState(tab, true);
      }
    }
    else if (view === 'admin' && tab) {
      if (G('s-admin').classList.contains('on')) {
        navigateToAdminState(tab, true);
      }
    }
    else if (view === 'booking' && step) {
       if (G('s-client').classList.contains('on')) {
        navigateToClientStep(step, true);
      }
    }
  });

  // Establecer estado inicial al cargar la app sin sobrescribir la pestaña activa
  setTimeout(() => {
    if (G('s-biz').classList.contains('on')) {
      if (!document.querySelector('#s-biz .pane.on')) navigateToBizState('home', true);
    } else if (G('s-worker').classList.contains('on')) {
      if (!document.querySelector('#s-worker .pane.on')) navigateToWorkerState('home', true);
    } else if (G('s-admin').classList.contains('on')) {
      if (!document.querySelector('#s-admin .pane.on')) navigateToAdminState('dashboard', true);
    }
  }, 500);

}; // <-- cierre del window.onload