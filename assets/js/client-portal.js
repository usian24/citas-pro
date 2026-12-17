'use strict';
// client-portal.js — bugs corregidos:
// 1. COUNTRY_TIMEZONES definido aquí (no depende de config-pais.js)
// 2. getNowInBizTimezone usa el diccionario local como fallback seguro
// 3. Botón "Registrar cita" — un solo click

window._cloudApptCache = window._cloudApptCache || null;
var _cloudApptCache = null;

// ─── Diccionario local de timezones (independiente de config-pais.js) ───
var COUNTRY_TIMEZONES = {
  ES: 'Europe/Madrid', CO: 'America/Bogota',
  MX: 'America/Mexico_City', AR: 'America/Argentina/Buenos_Aires',
  PE: 'America/Lima', CL: 'America/Santiago',
  VE: 'America/Caracas', EC: 'America/Guayaquil',
  DO: 'America/Santo_Domingo', US: 'America/New_York',
  BR: 'America/Sao_Paulo', DE: 'Europe/Berlin',
  NL: 'Europe/Amsterdam', FR: 'Europe/Paris'
};

function getNowInBizTimezone(country) {
  // Usar ahoraEnNegocio de config-pais.js si está disponible
  if (typeof ahoraEnNegocio === 'function') return ahoraEnNegocio(country);
  // Fallback propio (no depende de ningún otro archivo)
  var tz = COUNTRY_TIMEZONES[country] || 'Europe/Madrid';
  try {
    var now = new Date();
    var formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false
    });
    var parts = formatter.formatToParts(now);
    var p = {};
    parts.forEach(function (x) { p[x.type] = x.value; });
    return new Date(p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute + ':00');
  } catch (e) { return new Date(); }
}

function loadBizDirect(bizId) {
  var biz = getBizById(bizId);
  if (!biz) { toast('Negocio no encontrado', '#EF4444'); return; }

  // 🛡️ ESCUDO: Si la barbería está suspendida o expirada, bloquear la entrada a los clientes
  if (typeof isBizExpired === 'function' ? isBizExpired(biz) : (biz.plan === 'expired' || biz.plan === 'suspended')) {
    var bp = G('s-booking-portal');
    if (bp) {
      var rawPhone = biz.phone || '';
      var cleanPhone = rawPhone.replace(/\D/g, '');
      var countryPfx = {
        ES: '34', PE: '51', CO: '57', MX: '52', AR: '54', CL: '56',
        EC: '593', VE: '58', DO: '1', US: '1', BR: '55', DE: '49', FR: '33', NL: '31'
      };
      var pfx = countryPfx[biz.country] || '';
      if (pfx && !cleanPhone.startsWith(pfx) && cleanPhone.length <= 10) {
        cleanPhone = pfx + cleanPhone;
      }

      var waBtnHtml = '';
      if (cleanPhone) {
        var bizName = biz.name || 'su negocio';
        var waMsg = 'Hola ' + bizName + ', quise reservar una cita desde su enlace de Citas Pro pero me dice que no está habilitada o disponible temporalmente. ¿Tienen citas disponibles?';
        var waUrl = 'https://wa.me/' + cleanPhone + '?text=' + encodeURIComponent(waMsg);
        waBtnHtml = '<div style="margin-top:24px;width:100%;max-width:340px;">' +
          '<a href="' + waUrl + '" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;justify-content:center;gap:10px;width:100%;box-sizing:border-box;background:#25D366;color:#ffffff;padding:16px 20px;border-radius:14px;font-size:15px;font-weight:800;text-decoration:none;box-shadow:0 6px 20px rgba(37,211,102,0.35);transition:transform .15s ease,box-shadow .15s ease;">' +
            '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm.01 1.67c4.54 0 8.24 3.7 8.24 8.24 0 2.2-.86 4.28-2.42 5.84a8.18 8.18 0 0 1-5.83 2.41c-1.42 0-2.82-.37-4.06-1.07l-.29-.17-3.03.8 0.81-2.96-.19-.3a8.15 8.15 0 0 1-1.25-4.38c0-4.54 3.7-8.24 8.24-8.24zm4.52 11.64c-.25-.13-1.48-.73-1.71-.81-.23-.08-.39-.13-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.02-1.25-.75-.67-1.26-1.5-1.4-1.75-.15-.25-.02-.39.11-.51.11-.11.25-.29.38-.44.13-.14.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.13-.56-1.35-.77-1.85-.2-.49-.4-.42-.56-.43h-.47c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.61.13.17 1.78 2.72 4.31 3.81.6.26 1.07.42 1.44.53.61.2 1.16.17 1.6.1.49-.07 1.48-.61 1.69-1.2.21-.58.21-1.08.15-1.2-.06-.11-.21-.18-.46-.3z"/></svg>' +
            'Contactar por WhatsApp' +
          '</a>' +
        '</div>';
      }

      bp.innerHTML = '<div style="min-height:75vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:40px 20px;text-align:center;">' +
        '<div style="font-size:52px;margin-bottom:16px;">🛑</div>' +
        '<h2 style="font-size:24px;font-weight:900;color:var(--text);margin-bottom:12px;">Página no disponible</h2>' +
        '<p style="color:var(--t2);font-size:15px;line-height:1.6;max-width:380px;margin:0 auto 6px;">Este negocio se encuentra suspendido temporalmente.<br>Por favor, comunícate directamente con ellos.</p>' +
        waBtnHtml +
      '</div>';
    }
    goTo('s-booking-portal');
    return;
  }

  DB.currentBiz = null;
  DB.currentWorker = null;
  initCSEL();
  CSEL.bizId = bizId;

  var bpCover = G('bp-cover');
  if (bpCover) {
    if (biz.cover) bpCover.style.backgroundImage = 'url(' + sanitizeImageDataURL(biz.cover) + ')';
    else bpCover.style.backgroundImage = 'none';
  }
  var bpLogo = G('bp-logo');
  if (bpLogo) {
    if (biz.logo) bpLogo.innerHTML = '<img src="' + sanitizeImageDataURL(biz.logo) + '" style="width:100%;height:100%;object-fit:cover" alt="Logo"/>';
    else bpLogo.textContent = (biz.name || '?').charAt(0).toUpperCase();
  }
  T('bp-name', biz.name);
  T('bp-desc', (biz.addr || '') + (biz.city ? ', ' + biz.city : '') + (biz.type ? ' · ' + biz.type : ''));
  if (typeof renderBizMiniSite === 'function') renderBizMiniSite(biz);

  var coverBg = G('cl-cover-bg');
  if (coverBg) {
    if (biz.cover) coverBg.style.backgroundImage = 'url(' + sanitizeImageDataURL(biz.cover) + ')';
    else coverBg.style.backgroundImage = 'none';
  }
  var av = G('ch-av');
  if (av) {
    if (biz.logo) av.innerHTML = '<img src="' + sanitizeImageDataURL(biz.logo) + '" style="width:100%;height:100%;object-fit:cover" alt="Logo"/>';
    else av.textContent = (biz.name || '?').charAt(0).toUpperCase();
  }
  T('ch-nm', biz.name);
  T('ch-meta', (biz.addr || '') + (biz.city ? ', ' + biz.city : '') + (biz.type ? ' · ' + biz.type : ''));

  var socialsHtml = '';

  if (biz.insta) {
    var rawInsta = biz.insta.split('?')[0];
    var cleanInsta = rawInsta.replace(/(https?:)?(\/\/)?(www\.)?instagram\.com\/?/i, '').replace(/[@/]/g, '').trim();
    var igUrl = 'https://www.instagram.com/' + cleanInsta;

    socialsHtml += '<a href="' + igUrl + '" target="_blank" style="color:var(--blue);transition:opacity 0.2s;" onmouseover="this.style.opacity=0.7" onmouseout="this.style.opacity=1"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg></a>';
  }

  if (biz.facebook) {
    var rawFb = biz.facebook.split('?')[0];
    var cleanFb = rawFb.replace(/(https?:)?(\/\/)?(www\.)?facebook\.com\/?/i, '').replace(/^\//, '').trim();
    var fbUrl = 'https://www.facebook.com/' + cleanFb;

    socialsHtml += '<a href="' + fbUrl + '" target="_blank" style="color:var(--blue);transition:opacity 0.2s;" onmouseover="this.style.opacity=0.7" onmouseout="this.style.opacity=1"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg></a>';
  }

  if (biz.x_url) {
    var rawX = biz.x_url.split('?')[0];
    var cleanX = rawX.replace(/(https?:)?(\/\/)?(www\.)?(x\.com|twitter\.com)\/?/i, '').replace(/[@/]/g, '').trim();
    var xUrl = 'https://x.com/' + cleanX;

    socialsHtml += '<a href="' + xUrl + '" target="_blank" style="color:var(--blue);transition:opacity 0.2s;" onmouseover="this.style.opacity=0.7" onmouseout="this.style.opacity=1"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l11.733 16h4.267l-11.733-16z"></path><path d="M4 20l6.768-6.768m2.46-2.46l6.772-6.772"></path></svg></a>';
  }

  if (biz.tiktok) {
    var rawTk = biz.tiktok.split('?')[0];
    var cleanTk = rawTk.replace(/(https?:)?(\/\/)?(www\.)?tiktok\.com\/?@?/i, '').replace(/[@/]/g, '').trim();
    var tkUrl = 'https://www.tiktok.com/@' + cleanTk;

    socialsHtml += '<a href="' + tkUrl + '" target="_blank" style="color:var(--blue);transition:opacity 0.2s;" onmouseover="this.style.opacity=0.7" onmouseout="this.style.opacity=1"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.2 8.2 0 0 0 4.79 1.52V6.76a4.84 4.84 0 0 1-1.02-.07z"/></svg></a>';
  }

  var bpSocials = G('bp-socials');
  if (bpSocials) bpSocials.innerHTML = socialsHtml;
  var bpFooterSocials = G('bp-footer-socials');
  if (bpFooterSocials) {
    bpFooterSocials.innerHTML = socialsHtml;
    bpFooterSocials.style.display = socialsHtml ? 'flex' : 'none';
  }
  var chSocials = G('ch-socials');
  if (chSocials) chSocials.innerHTML = socialsHtml;

  // ── Botón "Registrar cita" — un solo click, sin doble pulsación ──
  var btnBook = G('bp-btn-book');
  if (btnBook) {
    // Clonar para eliminar listeners anteriores acumulados
    var newBtnBook = btnBook.cloneNode(true);
    btnBook.parentNode.replaceChild(newBtnBook, btnBook);
    newBtnBook.addEventListener('click', function () {
      bpStartQuickBooking('', '');
    });
  }

  var btnShop = G('bp-btn-shop');
  if (btnShop) {
    btnShop.onclick = function () {
      T('bs-name', biz.name);
      goTo('s-booking-portal');
    };
  }

  if (typeof subscribeClientRealtime === 'function') subscribeClientRealtime(bizId);

  goTo('s-booking-portal');
  window.scrollTo(0, 0);
}

function navigateToClientStep(step, replace = false) {
  const newUrl = `/app#booking/step${step}`;
  if (replace) {
    history.replaceState({ view: 'booking', step: step }, '', newUrl);
  } else {
    if (window.location.hash !== `#booking/step${step}`) {
      history.pushState({ view: 'booking', step: step }, '', newUrl);
    }
  }

  document.querySelectorAll('.bstep').forEach(function (s) { s.classList.remove('on'); });
  var s = G('cs-' + step); if (s) s.classList.add('on');
  updateBookingProgress(step);
  window.scrollTo(0, 0);
}
function clGoStep(n) {
  navigateToClientStep(n);
}

function updateBookingProgress(step) {
  for (var i = 1; i <= 5; i++) {
    var bar = G('bk-p' + i), lbl = G('bk-lbl' + i);
    if (bar) bar.style.background = i <= step ? 'var(--blue)' : 'var(--b)';
    if (lbl) lbl.style.color = i <= step ? 'var(--blue)' : 'var(--muted)';
  }
}

function clStep2() {
  var name = sanitizeText(V('cl-name'));
  var phone = sanitizeText(V('cl-phone'));
  var email = V('cl-email').trim().toLowerCase();
  var err = G('cl-err1');
  if (!name || name.length < 2) { if (err) { err.textContent = 'Introduce tu nombre completo.'; err.style.display = 'block'; } return; }
  if (!phone || !validPhone(phone)) { if (err) { err.textContent = 'Introduce un número de teléfono válido.'; err.style.display = 'block'; } return; }
  if (!email || !validEmail(email)) { if (err) { err.textContent = 'Introduce un correo electrónico válido para registrar tu Racha.'; err.style.display = 'block'; } return; }
  if (err) err.style.display = 'none';
  CSEL.clientName = name; CSEL.clientPhone = phone; CSEL.clientEmail = email;
  buildWorkerCards();
  if (window._prebookTarget && window._prebookTarget.workerId) {
    var targetWid = window._prebookTarget.workerId;
    var hasWorker = (targetWid === '__GENERAL__' && (getBizById(CSEL.bizId).services || []).some(function (s) { return s.active !== false; }))
      || (getBizById(CSEL.bizId).workers || []).some(function (w) { return w.active && w.id === targetWid; });
    if (hasWorker) {
      selectWorker(targetWid);
      return;
    }
  }
  clGoStep(2);
}

function buildWorkerCards() {
  var biz = getBizById(CSEL.bizId); if (!biz) return;

  var loyaltyHtml = '';
  if (typeof buildClientLoyaltyHtml === 'function') {
    loyaltyHtml = buildClientLoyaltyHtml(CSEL.bizId, CSEL.clientPhone, CSEL.clientEmail, CSEL.clientName);
  }

  var loyaltyContainer = G('cl-loyalty-container');
  if (!loyaltyContainer) {
    loyaltyContainer = document.createElement('div');
    loyaltyContainer.id = 'cl-loyalty-container';
    var wl = G('cl-workers-list');
    if (wl && wl.parentNode) wl.parentNode.insertBefore(loyaltyContainer, wl);
  }
  if (loyaltyContainer) loyaltyContainer.innerHTML = loyaltyHtml;

  // Consultar saldo real del cliente actual desde el endpoint público seguro (sin exponer otros clientes)
  if (CSEL.bizId && (CSEL.clientEmail || CSEL.clientPhone) && typeof renderLoyaltyCardHtml === 'function') {
    fetch('/api/public-client-loyalty?business_id=' + encodeURIComponent(CSEL.bizId)
      + '&email=' + encodeURIComponent(CSEL.clientEmail || '')
      + '&phone=' + encodeURIComponent(CSEL.clientPhone || ''), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.found) return;
        var box = G('cl-loyalty-container');
        if (!box) return;
        var firstName = CSEL.clientName ? String(CSEL.clientName).trim().split(' ')[0] : 'Cliente';
        box.innerHTML = renderLoyaltyCardHtml({
          loyalty: biz.loyalty,
          points: d.points || 0,
          title: 'Hola, ' + firstName + ' · Tu Tarjeta'
        });
      }).catch(function () {});
  }

  var workers = (biz.workers || []).filter(function (w) { return w.active; });
  var genSvcs = (biz.services || []).filter(function (s) { return s.active !== false; });
  var cardsHtml = '';

  if (genSvcs.length > 0) {
    var storeAv = biz.logo
      ? '<img src="' + san(sanitizeImageDataURL(biz.logo)) + '" style="width:100%;height:100%;object-fit:cover;border-radius:50%" alt="' + san(biz.name) + '"/>'
      : '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>';
    cardsHtml += '<div class="worker-card" data-wid="__GENERAL__" onclick="selectWorker(\'__GENERAL__\')">'
      + '<div style="width:72px;height:72px;border-radius:50%;background:linear-gradient(135deg,#4A7FD4,#2855C8);display:flex;align-items:center;justify-content:center;margin:0 auto 12px;overflow:hidden;box-shadow:0 4px 16px rgba(74,127,212,.3)">' + storeAv + '</div>'
      + '<div style="font-weight:700;font-size:15px;margin-bottom:4px;text-align:center">Servicios Generales</div>'
      + '<div style="font-size:12px;color:var(--t2);text-align:center;margin-bottom:6px">Cualquier profesional</div>'
      + '<div style="font-size:11px;color:var(--muted);text-align:center">' + genSvcs.length + ' servicio' + (genSvcs.length !== 1 ? 's' : '') + '</div>'
      + '</div>';
  }

  cardsHtml += workers.map(function (w) {
    var av = w.photo
      ? '<img src="' + san(sanitizeImageDataURL(w.photo)) + '" style="width:100%;height:100%;object-fit:cover;border-radius:50%" alt="Foto"/>'
      : '<span style="font-size:28px;font-weight:900;color:#fff">' + san((w.name || '?').charAt(0).toUpperCase()) + '</span>';
    var svcCount = (w.services || []).length;
    return '<div class="worker-card" data-wid="' + sanitizeText(w.id) + '" onclick="selectWorker(\'' + sanitizeText(w.id) + '\')">'
      + '<div style="width:72px;height:72px;border-radius:50%;background:linear-gradient(135deg,#4A7FD4,#2855C8);display:flex;align-items:center;justify-content:center;margin:0 auto 12px;overflow:hidden;box-shadow:0 4px 16px rgba(74,127,212,.3)">' + av + '</div>'
      + '<div style="font-weight:700;font-size:15px;margin-bottom:4px;text-align:center">' + san(w.name) + '</div>'
      + '<div style="font-size:12px;color:var(--t2);text-align:center;margin-bottom:6px">' + san(w.spec || '') + '</div>'
      + '<div style="font-size:11px;color:var(--muted);text-align:center">' + svcCount + ' servicio' + (svcCount !== 1 ? 's' : '') + '</div>'
      + '</div>';
  }).join('');

  H('cl-workers-list', cardsHtml || '<div style="text-align:center;padding:28px;color:var(--muted)"><div style="font-size:13px">No hay trabajadores ni servicios disponibles</div></div>');
}

function selectWorker(workerId) {
  CSEL.workerId = workerId;
  CSEL.svc = null;
  CSEL.time = null;
  document.querySelectorAll('.worker-card').forEach(function (c) { c.classList.remove('sel'); });
  var card = document.querySelector('.worker-card[data-wid="' + workerId + '"]');
  if (card) card.classList.add('sel');
  buildServicesList(workerId); clGoStep(3);
}

function buildServicesList(workerId) {
  var biz = getBizById(CSEL.bizId); if (!biz) return;
  var isGeneral = (workerId === '__GENERAL__');
  var svcs = [];
  if (isGeneral) {
    T('cl-worker-name', 'Servicios Generales (' + (biz.name || 'Tienda') + ')');
    svcs = (biz.services || []).filter(function (s) { return s.active !== false; });
  } else {
    var worker = (biz.workers || []).filter(function (w) { return w.id === workerId; })[0]; if (!worker) return;
    T('cl-worker-name', worker.name);
    svcs = (worker.services || []).filter(function (s) { return s.active !== false; });
  }
  var defaultSvcSvg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--blue)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>';
  H('cl-svc-list', svcs.length
    ? svcs.map(function (s) {
      var thumb = s.photo
        ? '<img src="' + san(sanitizeImageDataURL(s.photo)) + '" style="width:50px;height:50px;border-radius:12px;object-fit:cover;flex-shrink:0" alt="Servicio">'
        : '<div style="width:50px;height:50px;border-radius:12px;background:var(--bblue);display:flex;align-items:center;justify-content:center;flex-shrink:0">' + defaultSvcSvg + '</div>';
      return '<div class="svcitem" data-sn="' + san(s.name) + '" data-sp="' + (parseFloat(s.price) || 0) + '" data-dur="' + (parseInt(s.dur, 10) || 30) + '">'
        + thumb
        + '<div style="flex:1"><div style="font-weight:700;font-size:15px;margin-bottom:2px">' + san(s.name) + '</div>'
        + '<div style="font-size:12px;color:var(--t2)">' + (parseInt(s.dur, 10) || 30) + ' min' + (s.desc ? ' · ' + san(s.desc) : '') + '</div></div>'
        + '<div style="font-weight:800;font-size:17px;color:var(--blue);font-variant-numeric:tabular-nums">' + money(s.price) + '</div>'
        + '</div>';
    }).join('')
    : '<div style="text-align:center;padding:28px;color:var(--muted)"><div style="font-size:13px">No hay servicios disponibles aún</div></div>');
  document.querySelectorAll('.svcitem').forEach(function (item) {
    item.addEventListener('click', function () {
      document.querySelectorAll('.svcitem').forEach(function (x) { x.classList.remove('sel'); });
      item.classList.add('sel');
      CSEL.svc = item.getAttribute('data-sn');
      CSEL.svcPrice = parseFloat(item.getAttribute('data-sp'));
      CSEL.svcDur = parseInt(item.getAttribute('data-dur')) || 30;
    });
  });
  if (window._prebookTarget && window._prebookTarget.svcName) {
    var preName = window._prebookTarget.svcName.toLowerCase().trim();
    var matchedItem = Array.prototype.slice.call(document.querySelectorAll('#cl-svc-list .svcitem')).find(function (el) {
      return (el.getAttribute('data-sn') || '').toLowerCase().trim() === preName;
    });
    if (matchedItem) matchedItem.click();
    window._prebookTarget = null;
  }
}

function clStep4() {
  var err = G('cl-err2');
  if (!CSEL.svc) { if (err) { err.textContent = 'Selecciona un servicio.'; err.style.display = 'block'; } return; }
  if (err) err.style.display = 'none';
  buildDates(CSEL.bizId, CSEL.workerId); clGoStep(4);
}

function buildDates(bizId, workerId, startDateStr) {
  var biz = getBizById(bizId); if (!biz) return;
  var isGeneral = (workerId === '__GENERAL__');
  var worker = isGeneral ? null : (biz.workers || []).filter(function (w) { return w.id === workerId; })[0];
  var horario = (worker && worker.horario && worker.horario.length) ? worker.horario : (biz.horario && biz.horario.length ? biz.horario : DEFAULT_HORARIO);
  
  var today = getNowInBizTimezone(biz.country || 'ES');
  var now = startDateStr ? new Date(startDateStr + 'T00:00:00') : new Date(today);
  // Ensure "now" is not strictly before today (ignoring time)
  if (now.setHours(0,0,0,0) < today.setHours(0,0,0,0)) now = new Date(today);

  var dates = [], dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  // Look ahead up to 30 days to find 7 open days
  for (var i = 0; i < 30; i++) {
    var d = new Date(now); d.setDate(now.getDate() + i);
    var hn = dayNames[d.getDay()], hd = horario.filter(function (h) { return h.day === hn; })[0];
    if (!hd || hd.open) dates.push(d);
    if (dates.length >= 7) break;
  }
  var days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  H('cl-dates', dates.map(function (d, i) {
    var ds = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return '<div class="dateopt' + (i === 0 ? ' sel' : '') + '" data-dt="' + ds + '">'
      + '<div style="font-size:10px;color:var(--muted);font-weight:700;text-transform:uppercase">' + days[d.getDay()] + '</div>'
      + '<div style="font-size:20px;font-weight:900">' + d.getDate() + '</div>'
      + '<div style="font-size:9px;color:var(--muted)">' + MONTHS_SHORT[d.getMonth()] + '</div>'
      + '</div>';
  }).join(''));
  
  var firstDs = dates.length
    ? dates[0].getFullYear() + '-' + String(dates[0].getMonth() + 1).padStart(2, '0') + '-' + String(dates[0].getDate()).padStart(2, '0')
    : today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  
  CSEL.date = firstDs; CSEL.bizCountry = biz.country || 'ES';
  document.querySelectorAll('.dateopt').forEach(function (o) {
    o.addEventListener('click', function () {
      document.querySelectorAll('.dateopt').forEach(function (x) { x.classList.remove('sel'); });
      o.classList.add('sel'); CSEL.date = o.getAttribute('data-dt'); buildTimes(bizId, workerId);
    });
  });

  // Configurar Date Picker del Calendario
  var datePicker = document.getElementById('cl-calendar-picker');
  if (datePicker) {
    var maxDate = new Date(today);
    maxDate.setDate(today.getDate() + 30); // Maximo 30 dias en el futuro
    var minDateStr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    var maxDateStr = maxDate.getFullYear() + '-' + String(maxDate.getMonth() + 1).padStart(2, '0') + '-' + String(maxDate.getDate()).padStart(2, '0');
    
    datePicker.min = minDateStr;
    datePicker.max = maxDateStr;
    
    // Solo agregar el listener si no tiene uno para evitar duplicados,
    // o remover el viejo clonando (aunque al cambiar la vista no importa mucho porque el elemento no se destruye)
    datePicker.onchange = function(e) {
        var selected = e.target.value;
        if (selected && selected >= minDateStr && selected <= maxDateStr) {
            buildDates(bizId, workerId, selected);
        } else {
            toast('Por favor selecciona una fecha válida (hasta 30 días).', '#EF4444');
            e.target.value = '';
        }
    };
  }

  buildTimes(bizId, workerId);
}

function buildTimes(bizId, workerId) {
  var biz = getBizById(bizId); if (!biz || !CSEL.date) return;
  CSEL.time = null;
  var isGeneral = (workerId === '__GENERAL__');
  var worker = isGeneral ? null : (biz.workers || []).filter(function (w) { return w.id === workerId; })[0];
  var horario = (worker && worker.horario && worker.horario.length) ? worker.horario : (biz.horario && biz.horario.length ? biz.horario : DEFAULT_HORARIO);
  var d = new Date(CSEL.date + 'T12:00');
  var dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  var horDay = horario.filter(function (h) { return h.day === dayNames[d.getDay()]; })[0] || { open: true, from1: '09:00', to1: '20:00' };
  var times = [];
  function addInterval(startStr, endStr) {
    if (!startStr || !endStr) return;
    var fp = startStr.split(':').map(Number), tp = endStr.split(':').map(Number);
    var fm = fp[0] * 60 + fp[1], tm = tp[0] * 60 + tp[1];
    for (var m = fm; m < tm; m += 30) {
      var h = Math.floor(m / 60), mn = m % 60;
      times.push(String(h).padStart(2, '0') + ':' + String(mn).padStart(2, '0'));
    }
  }
  if (horDay.open) {
    addInterval(horDay.from1 || horDay.from || '09:00', horDay.to1 || horDay.to || '20:00');
    if (horDay.hasBreak && horDay.from2 && horDay.to2) addInterval(horDay.from2, horDay.to2);
  }
  var svcDur = CSEL.svcDur || 30, slotsNeeded = Math.ceil(svcDur / 30);
  var blockedMinutes = {};
  var occupiedCountByMin = {};
  var activeWorkers = (biz.workers || []).filter(function (w) { return w.active !== false; });
  var teamCapacity = Math.max(1, activeWorkers.length);

  function markApptsOnMap(apptsList, svcsList, targetMap, isCounter) {
    (apptsList || []).forEach(function (a) {
      if (a.date === CSEL.date && a.status !== 'cancelled' && a.time) {
        if (CSEL.editingToken && a.token === CSEL.editingToken) return;
        var existingDur = 30;
        if (svcsList) {
          var existingSvc = svcsList.find(function (s) { return s.name === a.svc; });
          if (existingSvc) existingDur = existingSvc.dur || 30;
        }
        var existingSlots = Math.ceil(existingDur / 30);
        var pts = a.time.split(':').map(Number), startMin = pts[0] * 60 + pts[1];
        for (var i = 0; i < existingSlots; i++) {
          var slotMin = startMin + (i * 30);
          if (isCounter) targetMap[slotMin] = (targetMap[slotMin] || 0) + 1;
          else targetMap[slotMin] = true;
        }
      }
    });
  }

  if (isGeneral) {
    activeWorkers.forEach(function (w) { markApptsOnMap(w.appointments, w.services, occupiedCountByMin, true); });
    markApptsOnMap(biz.appointments, biz.services, occupiedCountByMin, true);
  } else if (worker && worker.appointments) {
    markApptsOnMap(worker.appointments, worker.services, blockedMinutes, false);
  }

  function isSlotAvailable(timeStr) {
    var pts = timeStr.split(':').map(Number), startMin = pts[0] * 60 + pts[1];
    for (var i = 0; i < slotsNeeded; i++) {
      var checkMin = startMin + (i * 30);
      if (isGeneral) {
        if ((occupiedCountByMin[checkMin] || 0) >= teamCapacity) return false;
      } else {
        if (blockedMinutes[checkMin]) return false;
      }
      if (i > 0) {
        var checkH = Math.floor(checkMin / 60), checkM = checkMin % 60;
        var checkStr = String(checkH).padStart(2, '0') + ':' + String(checkM).padStart(2, '0');
        if (times.indexOf(checkStr) < 0) return false;
      }
    }
    return true;
  }
  var currentNow = getNowInBizTimezone(biz.country || 'ES');
  var todayLocalStr = currentNow.getFullYear() + '-' + String(currentNow.getMonth() + 1).padStart(2, '0') + '-' + String(currentNow.getDate()).padStart(2, '0');
  var isToday = (CSEL.date === todayLocalStr);
  var currentMinutes = currentNow.getHours() * 60 + currentNow.getMinutes();
  var validTimes = times.filter(function (t) {
    var pts = t.split(':').map(Number), startMin = pts[0] * 60 + pts[1], endMin = startMin + svcDur;
    if (isToday && startMin <= currentMinutes) return false;
    var turnoEnd = 0;
    if (horDay.open) {
      var tp1 = (horDay.to1 || horDay.to || '20:00').split(':').map(Number); turnoEnd = tp1[0] * 60 + tp1[1];
      if (horDay.hasBreak && horDay.from2 && horDay.to2) {
        var fp2 = horDay.from2.split(':').map(Number), tp2 = horDay.to2.split(':').map(Number);
        var from2Min = fp2[0] * 60 + fp2[1], to2Min = tp2[0] * 60 + tp2[1];
        if (startMin >= from2Min) turnoEnd = to2Min;
      }
    }
    return endMin <= turnoEnd;
  });
  var available = validTimes.filter(function (t) { return isSlotAvailable(t); }).length;
  var availEl = G('cl-time-available');
  if (availEl) availEl.textContent = validTimes.length ? (available > 0 ? available + ' horarios disponibles' : 'Sin horarios disponibles') : '';
  if (!validTimes.length) {
    H('cl-times', '<div style="text-align:center;padding:24px;color:var(--muted);background:var(--card);border-radius:var(--r);border:1px solid var(--b)"><div style="font-size:13px">Cerrado este día</div></div>');
    return;
  }
  H('cl-times', validTimes.map(function (t) {
    var busy = !isSlotAvailable(t);
    return '<div class="topt' + (busy ? ' busy' : '') + '" data-tm="' + t + '">' + t + '</div>';
  }).join(''));
  document.querySelectorAll('.topt:not(.busy)').forEach(function (o) {
    o.addEventListener('click', function () {
      document.querySelectorAll('.topt').forEach(function (x) { x.classList.remove('sel'); });
      o.classList.add('sel'); CSEL.time = o.getAttribute('data-tm');
    });
  });
}

function clStep5() {
  var err = G('cl-err3');
  if (!CSEL.date) { if (err) { err.textContent = 'Selecciona una fecha.'; err.style.display = 'block'; } return; }
  if (!CSEL.time) { if (err) { err.textContent = 'Selecciona una hora disponible.'; err.style.display = 'block'; } return; }
  if (err) err.style.display = 'none';
  buildSummary(); clGoStep(5);
}

function buildSummary() {
  var biz = getBizById(CSEL.bizId);
  var isGeneral = (CSEL.workerId === '__GENERAL__');
  var worker = (!isGeneral && biz) ? (biz.workers || []).filter(function (w) { return w.id === CSEL.workerId; })[0] : null;
  var proLabel = isGeneral ? 'Cualquier profesional disponible' : (worker ? worker.name : '');
  H('cl-summary',
    '<div style="font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:12px">Resumen de tu reserva</div>'
    + '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--b)"><span style="font-size:13px;color:var(--t2)">Negocio</span><span style="font-size:13px;font-weight:700">' + san(biz ? biz.name : '') + '</span></div>'
    + '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--b)"><span style="font-size:13px;color:var(--t2)">Profesional</span><span style="font-size:13px;font-weight:700">' + san(proLabel) + '</span></div>'
    + '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--b)"><span style="font-size:13px;color:var(--t2)">Cliente</span><span style="font-size:13px;font-weight:700">' + san(CSEL.clientName || '') + '</span></div>'
    + '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--b)"><span style="font-size:13px;color:var(--t2)">Servicio</span><span style="font-size:13px;font-weight:700">' + san(CSEL.svc || '') + '</span></div>'
    + '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--b)"><span style="font-size:13px;color:var(--t2)">Fecha</span><span style="font-size:13px;font-weight:700">' + sanitizeText(CSEL.date || '—') + '</span></div>'
    + '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--b)"><span style="font-size:13px;color:var(--t2)">Hora</span><span style="font-size:13px;font-weight:700">' + sanitizeText(CSEL.time || '—') + '</span></div>'
    + '<div style="display:flex;justify-content:space-between;align-items:center;padding:14px 0"><span style="font-size:15px;font-weight:800">Total</span><span style="font-weight:900;font-size:22px;color:var(--blue)">' + money(CSEL.svcPrice) + '</span></div>'
  );
}

window._isBookingProcessing = false;

async function confirmBooking() {
  if (window._isBookingProcessing) return;
  window._isBookingProcessing = true;

  var name = CSEL.clientName || sanitizeText(V('cl-name'));
  var phone = CSEL.clientPhone || sanitizeText(V('cl-phone'));
  var email = CSEL.clientEmail || sanitizeText(V('cl-email'));
  if (!name || !phone || !email || !CSEL.svc || !CSEL.date || !CSEL.time || !CSEL.workerId) {
    window._isBookingProcessing = false;
    toast('Faltan datos. Vuelve atrás y completa todo.', '#EF4444'); return;
  }
  var biz = getBizById(CSEL.bizId);
  if (!biz) { window._isBookingProcessing = false; return; }
  var isGeneral = (CSEL.workerId === '__GENERAL__');
  var worker = isGeneral ? null : (biz.workers || []).filter(function (w) { return w.id === CSEL.workerId; })[0];
  if (!isGeneral && !worker) { window._isBookingProcessing = false; return; }
  var isModifying = !!CSEL.editingToken;
  var dup = false;

  if (!isGeneral) {
    (worker.appointments || []).forEach(function (a) {
      if (a.date === CSEL.date && a.time === CSEL.time && a.status !== 'cancelled') {
        if (isModifying && a.token === CSEL.editingToken) return;
        dup = true;
      }
    });
  }
  if (dup) {
    window._isBookingProcessing = false;
    toast('Esa hora ya está ocupada. Elige otra.', '#EF4444'); clGoStep(4); return;
  }

  var token = isModifying ? CSEL.editingToken : 'tk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  var apptId = String(Date.now());
  var apptStatus = isModifying ? 'rescheduled' : 'confirmed';
  var displayWorkerName = isGeneral ? 'Servicios Generales' : worker.name;

  var appt = {
    id: apptId, client: name, phone: phone, email: email,
    date: CSEL.date, time: CSEL.time, svc: CSEL.svc,
    workerName: displayWorkerName, workerId: isGeneral ? '' : worker.id,
    price: CSEL.svcPrice || 0, status: apptStatus, notes: isGeneral ? 'Servicio General' : '', token: token
  };

  try {
    var syncRes = await fetch('/api/sync', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'appointments', business_id: biz.id,
        appointments: [{
          id: apptId, business_id: biz.id, worker_id: isGeneral ? null : worker.id,
          client_id: '', client_name: name, client_phone: phone, client_email: email,
          token: token, notes: isGeneral ? 'Servicio General' : '', service_name: CSEL.svc,
          service_price: CSEL.svcPrice || 0, date: CSEL.date, time: CSEL.time,
          status: apptStatus
        }]
      })
    });
    if (!syncRes.ok) {
      var syncErr = await syncRes.json().catch(function () { return {}; });
      var errMsg = (syncErr.errors && syncErr.errors[0] && syncErr.errors[0].msg) || syncErr.error || 'No se pudo guardar la cita.';
      toast(errMsg, '#EF4444');
      window._isBookingProcessing = false;
      clGoStep(4);
      return;
    }
  } catch (e) {
    console.error('Error sync appointment:', e);
    toast('Error de conexión al confirmar tu cita. Intenta nuevamente.', '#EF4444');
    window._isBookingProcessing = false;
    return;
  }

  if (isGeneral) {
    if (!biz.appointments) biz.appointments = [];
    if (isModifying) {
      biz.appointments = biz.appointments.filter(function (a) { return a.token !== token; });
      CSEL.editingToken = null;
    }
    biz.appointments.push(appt);
  } else {
    if (!worker.appointments) worker.appointments = [];
    if (isModifying) {
      worker.appointments = worker.appointments.filter(function (a) { return a.token !== token; });
      CSEL.editingToken = null;
    }
    worker.appointments.push(appt);
  }

  if (typeof syncClientToCloud === 'function') syncClientToCloud(CSEL.bizId, { name: name, phone: phone, email: email });

  try { localStorage.setItem(DBKEY, JSON.stringify(DB)); } catch (e) { }

  var notifyEmail = isGeneral ? biz.email : (worker && worker.email);
  if (notifyEmail) {
    fetch('/api/send-email', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'new_booking_biz', to: notifyEmail,
        data: { clientName: name, clientPhone: phone, service: CSEL.svc, date: CSEL.date, time: CSEL.time, workerName: displayWorkerName }
      })
    }).catch(function (e) { console.error(e); });
  }
  if (email) {
    fetch('/api/send-email', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'booking_confirmed', to: email,
        data: { bizName: biz.name, workerName: displayWorkerName, service: CSEL.svc, date: CSEL.date, time: CSEL.time, price: money(CSEL.svcPrice) }
      })
    }).catch(function (e) { console.error(e); });
  }

  var exitoTexto = isModifying ? 'ha sido modificada' : 'ha sido confirmada';
  T('cl-confirm-txt', 'Hola ' + sanitizeText(name) + ', tu cita en ' + sanitizeText(biz.name) + ' (' + sanitizeText(displayWorkerName) + ') ' + exitoTexto + '.');
  H('cl-confirm-card',
    '<div style="display:flex;flex-direction:column;gap:10px">'
    + '<div style="display:flex;justify-content:space-between"><span style="color:var(--t2);font-size:13px">Negocio</span><span style="font-weight:700;font-size:13px">' + san(biz.name) + '</span></div>'
    + '<div style="display:flex;justify-content:space-between"><span style="color:var(--t2);font-size:13px">Profesional</span><span style="font-weight:700;font-size:13px">' + san(displayWorkerName) + '</span></div>'
    + '<div style="display:flex;justify-content:space-between"><span style="color:var(--t2);font-size:13px">Servicio</span><span style="font-weight:700;font-size:13px">' + san(CSEL.svc || '') + '</span></div>'
    + '<div style="display:flex;justify-content:space-between"><span style="color:var(--t2);font-size:13px">Fecha</span><span style="font-weight:700;font-size:13px">' + sanitizeText(CSEL.date) + '</span></div>'
    + '<div style="display:flex;justify-content:space-between"><span style="color:var(--t2);font-size:13px">Hora</span><span style="font-weight:700;font-size:13px">' + sanitizeText(CSEL.time) + '</span></div>'
    + '<div style="display:flex;justify-content:space-between;border-top:1px solid var(--b);padding-top:10px;margin-top:4px"><span style="font-weight:800;font-size:14px">Total</span><span style="font-weight:900;color:var(--blue);font-size:20px">' + money(CSEL.svcPrice) + '</span></div>'
    + '</div>'
  );
  var wa = G('cl-wa-btn');
  if (wa) {
    var waMsg = isModifying ? 'Mi cita fue modificada en ' + biz.name + '\n' : 'Cita confirmada en ' + biz.name + '\n';
    waMsg += 'Profesional: ' + displayWorkerName + '\nServicio: ' + CSEL.svc + '\nFecha: ' + CSEL.date + ' a las ' + CSEL.time
      + '\nTotal: ' + money(CSEL.svcPrice) + '\n\nPara gestionar o cancelar tu cita visita:\n' + window.location.origin + '/app#manage/' + biz.id + '/' + token;
    wa.href = 'https://wa.me/' + phone.replace(/\D/g, '') + '?text=' + encodeURIComponent(waMsg);
  }
  CSEL.bookingToken = token;
  window._isBookingProcessing = false;
  clGoStep(6);
}

/* ══════════════════════════
   GESTIÓN DE CITA
══════════════════════════ */
async function checkManageAccess() {
  var hash = window.location.hash;
  if (!(hash && hash.indexOf('#manage/') === 0)) return false;
  var parts = hash.split('/');
  var token = parts.length === 3 ? parts[2] : parts[1];
  var found = null;
  if (token) {
    found = findApptByToken(token);
    if (!found && window._cloudApptCache && window._cloudApptCache.appt && window._cloudApptCache.appt.token === token) {
      found = window._cloudApptCache;
    }
  }
  if (!found && token) {
    try {
      var resp = await fetch('/api/get-appointment-by-token?token=' + encodeURIComponent(token));
      var data = await resp.json();
      if (data && data.already_cancelled) {
        toast('Esta cita ya fue cancelada', '#F59E0B');
        setTimeout(function () { window.location.hash = ''; }, 2500);
        return true;
      }
      if (data && data.appointment) {
        var a = data.appointment;

        var biz = getBizById(a.business_id);
        if (!biz && typeof fetchBizFromCloud === 'function') {
          biz = await fetchBizFromCloud(a.business_id);
          if (biz && typeof syncBizToLocal === 'function') syncBizToLocal(biz);
        }
        if (!biz) biz = { id: a.business_id, name: 'Tu negocio', workers: [] };

        var worker = (biz.workers || []).find(function (w) { return w.id === a.worker_id; }) || null;
        var normalizedAppt = {
          id: a.id, token: a.token, client: a.client_name, phone: a.client_phone,
          email: a.client_email || '', svc: a.service_name,
          price: parseFloat(a.service_price) || 0, date: a.date, time: a.time,
          status: a.status, notes: a.notes || ''
        };
        found = { biz: biz, worker: worker, appt: normalizedAppt };
        window._cloudApptCache = found;
        _cloudApptCache = found;
      }
    } catch (e) { console.error('Error buscando cita por token:', e); }
  }
  if (found) { openManageModal(found.biz, found.worker, found.appt); return true; }
  toast('Cita no encontrada o ya expirada', '#EF4444');
  return false;
}

function findApptByToken(token) {
  var result = null;
  DB.businesses.forEach(function (biz) {
    (biz.workers || []).forEach(function (w) {
      (w.appointments || []).forEach(function (a) {
        if (a.token === token && a.status !== 'cancelled') result = { biz: biz, worker: w, appt: a };
      });
    });
    (biz.appointments || []).forEach(function (a) {
      if (a.token === token && a.status !== 'cancelled') result = { biz: biz, worker: null, appt: a };
    });
  });
  return result;
}

window._manageToken = null;

function openManageModal(biz, worker, appt) {
  window._manageToken = appt.token;
  H('manage-content',
    '<div style="text-align:center;margin-bottom:20px">'
    + '<div style="font-size:18px;font-weight:800;margin-bottom:6px">Gestionar tu cita</div>'
    + '<div style="font-size:13px;color:var(--t2)">en ' + san(biz.name) + '</div>'
    + '</div>'
    + '<div style="background:var(--card);border:1px solid var(--b);border-radius:16px;padding:16px;margin-bottom:20px">'
    + '<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--b)"><span style="color:var(--t2);font-size:13px">Servicio</span><span style="font-weight:700;font-size:13px">' + san(appt.svc) + '</span></div>'
    + '<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--b)"><span style="color:var(--t2);font-size:13px">Fecha</span><span style="font-weight:700;font-size:13px">' + san(appt.date) + '</span></div>'
    + '<div style="display:flex;justify-content:space-between;padding:8px 0"><span style="color:var(--t2);font-size:13px">Hora</span><span style="font-weight:700;font-size:13px">' + san(appt.time) + '</span></div>'
    + '</div>'
    + '<div style="display:flex;flex-direction:column;gap:10px">'
    + '<button onclick="reprogramarCita(window._manageToken)" style="width:100%;padding:14px;border-radius:var(--rpill);background:var(--bblue);border:1px solid rgba(74,127,212,.2);color:var(--blue);font-weight:700;cursor:pointer;font-family:var(--font)">Modificar fecha/hora</button>'
    + '<button onclick="cancelApptByToken(window._manageToken)" style="width:100%;padding:14px;border-radius:var(--rpill);background:rgba(239,68,68,.1);border:1px solid rgba(239,68,68,.2);color:var(--red);font-weight:700;cursor:pointer;font-family:var(--font)">Cancelar cita</button>'
    + '</div>'
  );
  openOv('ov-manage');
}

function reprogramarCita(token) {
  var found = findApptByToken(token);
  if (!found && window._cloudApptCache && window._cloudApptCache.appt && window._cloudApptCache.appt.token === token) {
    found = window._cloudApptCache;
  }
  if (!found) { toast('No se pudo cargar la cita', '#EF4444'); return; }
  var savedToken = token, savedBizId = found.biz.id;
  var savedWorker = found.worker ? found.worker.id : null;
  var savedName = found.appt.client, savedPhone = found.appt.phone, savedEmail = found.appt.email;
  var savedSvc = found.appt.svc, savedPrice = found.appt.price, savedDur = 30;
  if (found.worker && found.worker.services) {
    var sObj = found.worker.services.find(function (s) { return s.name === found.appt.svc; });
    if (sObj) savedDur = sObj.dur || 30;
  }
  var savedFoundBiz = found.biz, savedFoundWorker = found.worker;
  window._cloudApptCache = null; _cloudApptCache = null;
  closeOv('ov-manage');
  var localBiz = getBizById(savedBizId);
  if (!localBiz) { DB.businesses.push(savedFoundBiz); localBiz = savedFoundBiz; }
  var coverBg = G('cl-cover-bg');
  if (coverBg) {
    if (localBiz.cover) coverBg.style.backgroundImage = 'url(' + sanitizeImageDataURL(localBiz.cover) + ')';
    else coverBg.style.backgroundImage = 'none';
  }
  var av = G('ch-av');
  if (av) {
    if (localBiz.logo) av.innerHTML = '<img src="' + sanitizeImageDataURL(localBiz.logo) + '" style="width:100%;height:100%;object-fit:cover" alt="Logo"/>';
    else av.textContent = (localBiz.name || '?').charAt(0).toUpperCase();
  }
  T('ch-nm', localBiz.name);
  T('ch-meta', (localBiz.addr || '') + (localBiz.city ? ', ' + localBiz.city : '') + (localBiz.type ? ' · ' + localBiz.type : ''));
  goTo('s-client');
  CSEL.editingToken = savedToken; CSEL.bizId = savedBizId; CSEL.workerId = savedWorker;
  CSEL.clientName = savedName; CSEL.clientPhone = savedPhone; CSEL.clientEmail = savedEmail;
  CSEL.svc = savedSvc; CSEL.svcPrice = savedPrice; CSEL.svcDur = savedDur;
  if (savedFoundWorker) buildDates(savedBizId, savedFoundWorker.id);
  clGoStep(4);
}

function cancelApptByToken(token) {
  // 1. Buscar en local (puede no existir si es otro dispositivo)
  var found = findApptByToken(token);
  if (!found && window._cloudApptCache &&
    window._cloudApptCache.appt &&
    window._cloudApptCache.appt.token === token) {
    found = window._cloudApptCache;
  }

  // 2. Actualizar localStorage SI tenemos los datos locales
  if (found) {
    found.appt.status = 'cancelled';
    DB.businesses.forEach(function (biz) {
      (biz.workers || []).forEach(function (w) {
        (w.appointments || []).forEach(function (a) {
          if (a.token === token) a.status = 'cancelled';
        });
      });
      (biz.appointments || []).forEach(function (a) {
        if (a.token === token) a.status = 'cancelled';
      });
    });
    try { localStorage.setItem(DBKEY, JSON.stringify(DB)); } catch (e) { }
  }

  // 3. Cancelar en Supabase — SIEMPRE, aunque found sea null
  //    El token es suficiente para que el servidor encuentre la cita
  var bizId = found ? found.biz.id : '';

  fetch('/api/cancel-appointment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: token, business_id: bizId })
  })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (d.already_cancelled) {
        toast('Esta cita ya fue cancelada anteriormente', '#F59E0B');
        window._cloudApptCache = null; _cloudApptCache = null;
        closeOv('ov-manage');
        setTimeout(function () { window.location.hash = ''; }, 1500);
        return;
      }
      if (!d.success) {
        console.error('Error cancelando en servidor:', d.error);
        toast('Error al cancelar. Intenta de nuevo.', '#EF4444');
        return;
      }

      // 4. Cerrar y confirmar
      window._cloudApptCache = null;
      _cloudApptCache = null;
      closeOv('ov-manage');
      toast('Tu cita ha sido cancelada', '#22C55E');
      setTimeout(function () { window.location.hash = ''; }, 1500);
    })
    .catch(function (e) {
      console.error('Error de red al cancelar:', e);
      toast('Error de conexión. Intenta de nuevo.', '#EF4444');
    });
}

async function checkLinkAccess() {
  var hash = window.location.hash;
  if (hash && hash.indexOf('#manage/') === 0) return await checkManageAccess();
  if (hash && hash.indexOf('#b/') === 0) {
    goTo('s-booking-portal');
    var bizId = hash.slice(3);
    if (bizId) {
      DB = loadDB();
      var biz = getBizById(bizId);
      if ((!biz || !biz.workers) && typeof fetchBizFromCloud === 'function') {
        biz = await fetchBizFromCloud(bizId);
        if (biz && typeof syncBizToLocal === 'function') syncBizToLocal(biz);
      }
      if (biz) { loadBizDirect(bizId); return true; }
      else { toast('Negocio no encontrado', '#EF4444'); }
    }
  }
  return false;
}

function resetBooking() {
  var savedBizId = CSEL.bizId; initCSEL();
  if (savedBizId) { CSEL.bizId = savedBizId; loadBizDirect(savedBizId); } else goTo('s-portal');
}

function goClientFromBiz() {
  if (CUR) loadBizDirect(CUR.id); else goTo('s-portal');
}

window.checkLinkAccess = checkLinkAccess;
window.checkManageAccess = checkManageAccess;
window.findApptByToken = findApptByToken;
window.openManageModal = openManageModal;
window.reprogramarCita = reprogramarCita;
window.cancelApptByToken = cancelApptByToken;

/* ══════════════════════════════════════════════════
   MINI-WEB EDITORIAL POR NEGOCIO (#s-booking-portal)
   ══════════════════════════════════════════════════ */
function bpScrollTo(sectionId) {
  var el = G(sectionId);
  if (el && typeof el.scrollIntoView === 'function') {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
window.bpScrollTo = bpScrollTo;

function bpStartQuickBooking(svcName, workerId) {
  if (svcName || workerId) {
    window._prebookTarget = { svcName: svcName || '', workerId: workerId || '' };
  } else {
    window._prebookTarget = null;
  }
  var hint = G('cl-prebook-hint');
  if (hint) {
    if (svcName) {
      hint.textContent = 'Servicio elegido: ' + svcName + ' — Ingresa tus datos para continuar.';
      hint.style.display = 'block';
    } else if (workerId) {
      hint.textContent = 'Especialista seleccionado — Ingresa tus datos para agendar.';
      hint.style.display = 'block';
    } else {
      hint.style.display = 'none';
    }
  }
  clGoStep(1);
  goTo('s-client');
  window.scrollTo(0, 0);
}
window.bpStartQuickBooking = bpStartQuickBooking;

function _bpParseProdImages(imgField) {
  if (!imgField) return [];
  if (Array.isArray(imgField)) return imgField.filter(Boolean);
  var str = String(imgField).trim();
  if (str.charAt(0) === '[') {
    try {
      var parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed.filter(Boolean);
    } catch (e) {}
  }
  return str ? [str] : [];
}

function _bpMoneyForBiz(amount, country) {
  if (typeof window.formatMoney === 'function') {
    return window.formatMoney(amount, country || 'ES');
  }
  return typeof money === 'function' ? money(amount) : ((parseFloat(amount) || 0).toFixed(2) + ' €');
}

function bpToggleHoursPanel() {
  var panel = G('bp-hours-panel');
  var btn = G('bp-hours-toggle');
  var chev = G('bp-hours-chev');
  if (!panel || !btn) return;
  var isOpen = panel.classList.toggle('on');
  btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  if (chev) chev.style.transform = isOpen ? 'rotate(180deg)' : 'rotate(0deg)';
}
window.bpToggleHoursPanel = bpToggleHoursPanel;

function bpSummarizeHorario(horario) {
  var weekOrder = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  var byDay = {};
  (horario || []).forEach(function (h) { if (h && h.day) byDay[h.day] = h; });
  var groups = [];
  weekOrder.forEach(function (day, idx) {
    var h = byDay[day];
    if (!h || !h.open) return;
    var range = (h.from1 || h.from || '09:00') + ' – ' + (h.to1 || h.to || '20:00')
      + ((h.hasBreak && h.from2 && h.to2) ? (' · ' + h.from2 + '–' + h.to2) : '');
    var last = groups[groups.length - 1];
    if (last && last.endIdx === idx - 1 && last.range === range) {
      last.endDay = day;
      last.endIdx = idx;
    } else {
      groups.push({ startDay: day, endDay: day, startIdx: idx, endIdx: idx, range: range });
    }
  });
  if (!groups.length) return { main: 'Consultar horarios disponibles', extra: '' };
  var fmt = function (g) {
    var span = (g.startDay === g.endDay) ? g.startDay : (g.startDay + ' a ' + g.endDay);
    return span + ' · ' + g.range;
  };
  var mainText = 'Abierto de ' + fmt(groups[0]);
  if (groups[0].startDay === groups[0].endDay) mainText = 'Abierto ' + fmt(groups[0]);
  var extraText = groups.slice(1).map(fmt).join('  |  ');
  return { main: mainText, extra: extraText };
}

function renderBizMiniSite(biz) {
  if (!biz) return;

  var portalEl = G('s-booking-portal');
  if (portalEl) {
    var syncScrollState = function () {
      var top = Math.max(window.scrollY || 0, portalEl.scrollTop || 0);
      portalEl.classList.toggle('is-scrolled', top > 20);
    };
    if (!portalEl._bpScrollBound) {
      portalEl._bpScrollBound = true;
      window.addEventListener('scroll', syncScrollState, { passive: true });
      portalEl.addEventListener('scroll', syncScrollState, { passive: true });
    }
    syncScrollState();
  }

  T('bp-collab-title-biz', biz.name || 'Negocio');
  T('bp-footer-biz', biz.name || 'Negocio');
  var trustEl = G('bp-trust-line');
  if (trustEl) trustEl.textContent = sanitizeText(biz.name || 'Este negocio') + ' confía y usa AI Booking para brindar reservas online 24/7, gestión real de equipo y compras directas en su tienda.';
  var footerTrustEl = G('bp-footer-trust');
  if (footerTrustEl) footerTrustEl.textContent = sanitizeText(biz.name || 'Este negocio') + ' confía y usa AI Booking para reservas online 24/7, gestión de equipo y tienda de productos.';

  var bgImgEl = G('bp-hero-bg-img');
  if (bgImgEl) {
    var safeBg = (biz.photos && biz.photos[0]) ? sanitizeImageDataURL(biz.photos[0]) : (biz.cover ? sanitizeImageDataURL(biz.cover) : '');
    bgImgEl.src = safeBg || '/assets/img/hero-bg.jpg';
  }

  var bioEl = G('bp-bio');
  if (bioEl) {
    if (biz.desc && String(biz.desc).trim()) {
      bioEl.textContent = biz.desc;
      bioEl.style.display = 'block';
    } else {
      bioEl.style.display = 'none';
    }
  }

  // Resumen inteligente de horarios (click para abrir panel completo)
  var dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  var nowBiz = getNowInBizTimezone(biz.country || 'ES');
  var todayName = dayNames[nowBiz.getDay()];
  var horario = (biz.horario && biz.horario.length) ? biz.horario : (typeof DEFAULT_HORARIO !== 'undefined' ? DEFAULT_HORARIO : []);

  var schedSummary = bpSummarizeHorario(horario);
  T('bp-hours-summary-main', schedSummary.main);
  var schedSub = G('bp-hours-summary-sub');
  if (schedSub) {
    schedSub.textContent = (schedSummary.extra ? (schedSummary.extra + ' · ') : '') + 'Toca para ver el detalle semanal';
  }
  var hoursPanel = G('bp-hours-panel');
  if (hoursPanel) {
    hoursPanel.classList.remove('on');
    hoursPanel.innerHTML = horario.map(function (h) {
      var isToday = h.day === todayName;
      var rangeText = h.open
        ? ((h.from1 || h.from || '09:00') + ' – ' + (h.to1 || h.to || '20:00') + ((h.hasBreak && h.from2 && h.to2) ? (' · ' + h.from2 + '–' + h.to2) : ''))
        : 'Cerrado';
      return '<div class="bp-hour-row' + (isToday ? ' is-today' : '') + '">'
        + '<span>' + san(h.day) + (isToday ? ' (Hoy)' : '') + '</span>'
        + '<span>' + san(rangeText) + '</span>'
        + '</div>';
    }).join('');
  }
  var hoursChev = G('bp-hours-chev');
  if (hoursChev) hoursChev.style.transform = 'rotate(0deg)';

  // Contar popularidad real de citas por servicio (sin PII)
  var apptCounts = {};
  var totalAppts = 0;
  function tallyAppts(list) {
    (list || []).forEach(function (a) {
      if (!a || a.status === 'cancelled' || !a.svc) return;
      totalAppts++;
      var k = String(a.svc).toLowerCase().trim();
      apptCounts[k] = (apptCounts[k] || 0) + 1;
    });
  }
  tallyAppts(biz.appointments);
  var activeWorkers = (biz.workers || []).filter(function (w) { return w && w.active !== false; });
  activeWorkers.forEach(function (w) { tallyAppts(w.appointments); });

  // Unificar servicios activos con su preferencia real
  var svcMap = {};
  function registerSvcs(list, workerId) {
    (list || []).forEach(function (s) {
      if (!s || s.active === false || !s.name) return;
      var k = String(s.name).toLowerCase().trim();
      var bookings = apptCounts[k] || 0;
      if (!svcMap[k]) {
        svcMap[k] = {
          name: s.name,
          price: parseFloat(s.price) || 0,
          dur: parseInt(s.dur, 10) || 30,
          desc: s.desc || '',
          photo: s.photo || '',
          primaryWorkerId: workerId,
          bookings: bookings
        };
      } else {
        if (!svcMap[k].photo && s.photo) svcMap[k].photo = s.photo;
        if (!svcMap[k].desc && s.desc) svcMap[k].desc = s.desc;
      }
    });
  }
  registerSvcs(biz.services, '__GENERAL__');
  activeWorkers.forEach(function (w) { registerSvcs(w.services, w.id); });

  var allSvcs = Object.keys(svcMap).map(function (k) { return svcMap[k]; }).sort(function (a, b) {
    if (b.bookings !== a.bookings) return b.bookings - a.bookings;
    return a.price - b.price;
  });

  // Banda resumen editorial sin cajas
  H('bp-stats-grid',
    '<div><div class="bp-metric-num">' + allSvcs.length + '</div><div class="bp-metric-lbl">Servicios activos</div></div>' +
    '<div><div class="bp-metric-num">' + Math.max(1, activeWorkers.length) + '</div><div class="bp-metric-lbl">Especialistas</div></div>' +
    '<div><div class="bp-metric-num">' + (totalAppts > 0 ? (totalAppts + '+') : '24/7') + '</div><div class="bp-metric-lbl">' + (totalAppts > 0 ? 'Citas gestionadas' : 'Agenda online') + '</div></div>' +
    '<div><div class="bp-metric-num">100%</div><div class="bp-metric-lbl">Reserva directa</div></div>'
  );

  function bpCloseDetail() {
    var ov = G('ov-bp-detail');
    if (ov) ov.classList.remove('on');
    document.querySelectorAll('#bp-team-reel .bp-reel-item').forEach(function (b) { b.classList.remove('is-selected'); });
    var tReel = document.querySelector('#bp-team-reel .bp-reel-track');
    if (tReel) tReel.classList.remove('is-paused');
    var sTrain = document.querySelector('#bp-services-grid .bp-svc-train');
    if (sTrain) sTrain.classList.remove('is-paused');
  }
  window.bpCloseDetail = bpCloseDetail;

  function bpOpenDetailHtml(html) {
    var ov = G('ov-bp-detail');
    var body = G('bp-detail-body');
    if (!ov || !body) return;
    body.innerHTML = html;
    ov.classList.add('on');
  }

  // Servicios en carrusel continuo tipo tren (ocultar si no hay servicios)
  var svcSec = G('bp-services-section');
  if (svcSec) {
    var svcGridEl = G('bp-services-grid');
    if (!allSvcs.length || !svcGridEl) {
      svcSec.style.display = 'none';
    } else {
      svcSec.style.display = 'block';
      var isMultiSvc = allSvcs.length > 1;
      svcGridEl.classList.toggle('is-static', !isMultiSvc);
      var svcFeed = isMultiSvc ? allSvcs.concat(allSvcs) : allSvcs;
      var defaultSvcSvg = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="var(--blue)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>';
      var cardsMarkup = svcFeed.map(function (s, idx) {
        var realIdx = idx % allSvcs.length;
        var imgUrl = s.photo ? sanitizeImageDataURL(s.photo) : '';
        var media = imgUrl
          ? '<img src="' + san(imgUrl) + '" alt="' + san(s.name) + '" loading="lazy"/>'
          : '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center">' + defaultSvcSvg + '</div>';
        var popLabel = s.bookings > 0
          ? ('★ ' + s.bookings + ' cliente' + (s.bookings === 1 ? ' lo elige' : 's lo eligen'))
          : (realIdx === 0 ? '★ Recomendado' : (s.dur + ' min'));
        return '<button type="button" class="bp-train-item" data-bp-sidx="' + realIdx + '">'
          + '<div class="bp-train-photo">' + media + '<span class="bp-photo-tag">' + san(popLabel) + '</span></div>'
          + '<div class="bp-train-body">'
          + '  <div>'
          + '    <div class="bp-item-top-line"><span class="bp-item-title">' + san(s.name) + '</span><span class="bp-item-price">' + san(_bpMoneyForBiz(s.price, biz.country)) + '</span></div>'
          + '    <div class="bp-item-sub">' + s.dur + ' min' + (s.desc ? ' · ' + san(s.desc) : '') + '</div>'
          + '  </div>'
          + '  <span class="bp-item-cta">Ver detalle →</span>'
          + '</div>'
          + '</button>';
      }).join('');
      svcGridEl.innerHTML = '<div class="bp-svc-train' + (isMultiSvc ? ' is-animated' : '') + '">' + cardsMarkup + '</div>';

      var svcTrain = svcGridEl.querySelector('.bp-svc-train');
      svcGridEl.querySelectorAll('.bp-train-item').forEach(function (item) {
        item.addEventListener('click', function () {
          var s = allSvcs[parseInt(item.getAttribute('data-bp-sidx'), 10)];
          if (!s) return;
          if (svcTrain) svcTrain.classList.add('is-paused');
          var sImg = s.photo ? sanitizeImageDataURL(s.photo) : '';
          var hero = sImg
            ? '<img src="' + san(sImg) + '" alt="' + san(s.name) + '"/>'
            : defaultSvcSvg;
          var pop = s.bookings > 0
            ? ('★ ' + s.bookings + ' cliente' + (s.bookings === 1 ? ' lo elige' : 's lo eligen'))
            : 'Servicio disponible';
          bpOpenDetailHtml(
            '<div class="mhdr" style="margin-bottom:12px"><span class="mttl">' + san(s.name) + '</span><button type="button" class="xbtn" onclick="bpCloseDetail()">×</button></div>'
            + '<div class="bp-det-hero">' + hero + '<span class="bp-photo-tag">' + san(pop) + '</span></div>'
            + '<div class="bp-det-chips">'
            + '  <span class="bp-det-chip">' + san(_bpMoneyForBiz(s.price, biz.country)) + '</span>'
            + '  <span class="bp-det-chip">' + s.dur + ' minutos</span>'
            + '</div>'
            + '<p style="font-size:13.5px;color:var(--t2);line-height:1.6;margin:0 0 18px">' + san(s.desc || ('Atención profesional en ' + (biz.name || 'nuestro local') + ' con reserva directa y confirmación al instante.')) + '</p>'
            + '<button type="button" id="bp-det-book-svc" class="btn btn-blue" style="font-size:15px;padding:15px">Reservar este servicio →</button>'
          );
          var bookBtn = G('bp-det-book-svc');
          if (bookBtn) {
            bookBtn.onclick = function () {
              bpCloseDetail();
              bpStartQuickBooking(s.name, s.primaryWorkerId);
            };
          }
        });
      });
    }
  }

  // Ruleta circular de trabajadores (al tocar abre ventana modal encima sin bajar contenido)
  var teamWrap = G('bp-team-wrap');
  var teamReel = G('bp-team-reel');
  if (teamWrap && teamReel) {
    if (!activeWorkers.length) {
      teamWrap.style.display = 'none';
    } else {
      teamWrap.style.display = 'block';
      var isMulti = activeWorkers.length > 1;
      teamReel.classList.toggle('is-static', !isMulti);
      var reelSource = isMulti ? activeWorkers.concat(activeWorkers) : activeWorkers;
      var itemsHtml = reelSource.map(function (w) {
        var av = w.photo
          ? '<img src="' + san(sanitizeImageDataURL(w.photo)) + '" style="width:100%;height:100%;object-fit:cover" alt="' + san(w.name) + '"/>'
          : '<span style="font-size:24px;font-weight:900;color:#fff">' + san((w.name || '?').charAt(0).toUpperCase()) + '</span>';
        return '<button type="button" class="bp-reel-item" data-reel-wid="' + san(w.id) + '">'
          + '<div class="bp-reel-av">' + av + '</div>'
          + '<span class="bp-reel-name">' + san(w.name) + '</span>'
          + '</button>';
      }).join('');
      teamReel.innerHTML = '<div class="bp-reel-track' + (isMulti ? ' is-animated' : '') + '">' + itemsHtml + '</div>';

      var track = teamReel.querySelector('.bp-reel-track');
      teamReel.querySelectorAll('.bp-reel-item').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var wid = btn.getAttribute('data-reel-wid');
          var worker = activeWorkers.find(function (x) { return String(x.id) === String(wid); });
          if (!worker) return;
          teamReel.querySelectorAll('.bp-reel-item').forEach(function (b) {
            b.classList.toggle('is-selected', b.getAttribute('data-reel-wid') === String(wid));
          });
          if (track) track.classList.add('is-paused');

          var wAv = worker.photo
            ? '<img src="' + san(sanitizeImageDataURL(worker.photo)) + '" style="width:100%;height:100%;object-fit:cover" alt="' + san(worker.name) + '"/>'
            : '<span style="font-size:28px;font-weight:900;color:#fff">' + san((worker.name || '?').charAt(0).toUpperCase()) + '</span>';
          var wSvcs = (worker.services || []).filter(function (s) { return s && s.active !== false && s.name; });
          var tagsHtml = (worker.spec ? '<span class="bp-spot-tag" data-spot-svc="">' + san(worker.spec) + '</span>' : '')
            + wSvcs.map(function (s) {
              return '<button type="button" class="bp-spot-tag" data-spot-svc="' + san(s.name) + '">'
                + san(s.name) + ' · ' + san(_bpMoneyForBiz(s.price, biz.country))
                + '</button>';
            }).join('');

          bpOpenDetailHtml(
            '<div class="mhdr" style="margin-bottom:14px"><span class="mttl">Perfil del especialista</span><button type="button" class="xbtn" onclick="bpCloseDetail()">×</button></div>'
            + '<div style="display:flex;align-items:center;gap:14px;margin-bottom:16px">'
            + '  <div class="bp-spot-av" style="width:74px;height:74px">' + wAv + '</div>'
            + '  <div style="min-width:0">'
            + '    <div style="font-size:19px;font-weight:900;color:var(--text)">' + san(worker.name) + '</div>'
            + '    <div style="font-size:13px;color:var(--t2);margin-top:2px">' + san(worker.spec || ('Especialista en ' + (biz.name || ''))) + '</div>'
            + '  </div>'
            + '</div>'
            + (tagsHtml ? '<div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-bottom:8px">Especialidades y servicios</div><div class="bp-spot-tags" style="margin-bottom:18px">' + tagsHtml + '</div>' : '')
            + '<button type="button" id="bp-det-book-worker" class="btn btn-blue" style="font-size:15px;padding:15px">Agendar con ' + san(worker.name) + ' →</button>'
          );

          var bookW = G('bp-det-book-worker');
          if (bookW) {
            bookW.onclick = function () {
              bpCloseDetail();
              bpStartQuickBooking('', worker.id);
            };
          }
          var detailBody = G('bp-detail-body');
          if (detailBody) {
            detailBody.querySelectorAll('.bp-spot-tag[data-spot-svc]').forEach(function (tag) {
              var svcN = tag.getAttribute('data-spot-svc');
              tag.addEventListener('click', function () {
                bpCloseDetail();
                bpStartQuickBooking(svcN || '', worker.id);
              });
            });
          }
        });
      });
    }
  }

  // Galería del local (oculta si no tiene fotos)
  var galSec = G('bp-gallery-section');
  var photos = (biz.photos || []).filter(Boolean);
  if (galSec) {
    if (photos.length > 0) {
      galSec.style.display = 'block';
      H('bp-gallery-grid', photos.slice(0, 8).map(function (ph) {
        return '<div class="bp-gal-photo"><img src="' + san(sanitizeImageDataURL(ph)) + '" alt="' + san(biz.name) + '" loading="lazy"/></div>';
      }).join(''));
    } else {
      galSec.style.display = 'none';
    }
  }

  // Ubicación en mapa estilo web (Leaflet + Pin Booksy) + WhatsApp
  var fullAddr = [biz.addr, biz.city].filter(Boolean).join(', ');
  var mapQuery = fullAddr || (biz.name + (biz.country ? ', ' + biz.country : ''));
  T('bp-loc-addr', fullAddr || (biz.name || 'Dirección disponible al confirmar'));
  T('bp-loc-note', 'Explora la ubicación del local directamente en el mapa interactivo o abre la ruta en Google Maps.');
  var mapLink = G('bp-loc-map-link');
  if (mapLink) mapLink.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(mapQuery);
  renderBpLeafletMap(biz, fullAddr);

  var waLink = G('bp-loc-wa-link');
  if (waLink) {
    var cleanWa = String(biz.phone || '').replace(/\D/g, '');
    if (cleanWa) {
      waLink.href = 'https://wa.me/' + cleanWa + '?text=' + encodeURIComponent('Hola ' + (biz.name || '') + ', vi su web en AI Booking y quiero consultar por una cita.');
      waLink.style.display = 'inline-flex';
    } else {
      waLink.style.display = 'none';
    }
  }

  // Productos de tienda: ocultar sección por completo si no tiene productos activos
  renderBizShopPreview(biz);
}

function renderBizShopPreview(biz) {
  var sec = G('bp-products-section');
  var grid = G('bp-products-grid');
  if (!sec || !grid || !biz || !biz.id) return;
  sec.style.display = 'none';
  grid.innerHTML = '';

  fetch('/api/public-shop?id=' + encodeURIComponent(biz.id), { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      var prods = (data && Array.isArray(data.products)) ? data.products.filter(function (p) { return p && p.active !== false; }) : [];
      if (!prods.length) {
        sec.style.display = 'none';
        return;
      }
      sec.style.display = 'block';
      H('bp-products-grid', prods.slice(0, 8).map(function (p) {
        var fotos = _bpParseProdImages(p.image);
        var thumb = fotos.length ? sanitizeImageDataURL(fotos[0]) : '';
        var precio = parseFloat(p.price) || 0;
        var desc = parseFloat(p.discount_percent) || 0;
        var finalPrice = desc > 0 ? precio * (1 - desc / 100) : precio;
        return '<button type="button" class="bp-item-clean" data-bp-prod="' + san(p.id) + '">'
          + '<div class="bp-shop-photo">'
          + (thumb ? '<img src="' + san(thumb) + '" alt="' + san(p.name) + '" loading="lazy"/>' : '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;opacity:0.5;font-size:12px">Producto</div>')
          + (desc > 0 ? '<span class="bp-photo-tag" style="background:var(--blue)">-' + Math.round(desc) + '%</span>' : '')
          + '</div>'
          + '<div style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--blue);margin-bottom:2px">' + san(p.category || 'Tienda') + '</div>'
          + '<div style="font-size:14px;font-weight:800;line-height:1.3;margin-bottom:4px">' + san(p.name) + '</div>'
          + '<div style="font-size:13.5px">' + (desc > 0 ? '<span style="font-size:11.5px;text-decoration:line-through;opacity:0.55;margin-right:5px">' + san(_bpMoneyForBiz(precio, biz.country)) + '</span>' : '') + '<strong>' + san(_bpMoneyForBiz(finalPrice, biz.country)) + '</strong></div>'
          + '<span class="bp-item-cta">Ver producto →</span>'
          + '</button>';
      }).join(''));

      document.querySelectorAll('#bp-products-grid .bp-item-clean').forEach(function (item) {
        item.addEventListener('click', function () {
          if (typeof abrirTiendaSegura === 'function') {
            abrirTiendaSegura(item.getAttribute('data-bp-prod'));
          }
        });
      });
    })
    .catch(function () {
      sec.style.display = 'none';
    });
}

function _bpResolveCoords(biz) {
  var lat = parseFloat(biz && biz.lat);
  var lng = parseFloat(biz && biz.lng);
  if (!Number.isNaN(lat) && !Number.isNaN(lng) && (lat !== 0 || lng !== 0)) {
    return [lat, lng];
  }
  var CITIES = {
    huanuco: [-9.9306, -76.2422], lima: [-12.0464, -77.0428], arequipa: [-16.4090, -71.5375],
    cusco: [-13.5319, -71.9675], trujillo: [-8.1116, -79.0287], madrid: [40.4168, -3.7038],
    barcelona: [41.3874, 2.1686], valencia: [39.4699, -0.3763], sevilla: [37.3891, -5.9845],
    bogota: [4.7110, -74.0721], medellin: [6.2442, -75.5812], ciudaddemexico: [19.4326, -99.1332],
    cdmx: [19.4326, -99.1332], monterrey: [25.6866, -100.3161], buenosaires: [-34.6037, -58.3816],
    santiago: [-33.4489, -70.6693], quito: [-0.1807, -78.4678], miami: [25.7617, -80.1918],
    paris: [48.8566, 2.3522], london: [51.5072, -0.1276], saopaulo: [-23.5505, -46.6333]
  };
  var COUNTRIES = {
    PE: [-9.9306, -76.2422], ES: [40.4168, -3.7038], MX: [19.4326, -99.1332], CO: [4.7110, -74.0721],
    AR: [-34.6037, -58.3816], CL: [-33.4489, -70.6693], EC: [-0.1807, -78.4678], US: [40.7128, -74.0060],
    BR: [-23.5505, -46.6333], FR: [48.8566, 2.3522], DE: [52.5200, 13.4050], PL: [52.2297, 21.0122],
    PT: [38.7223, -9.1393], GB: [51.5072, -0.1276]
  };
  var normCity = String((biz && biz.city) || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
  var country = String((biz && biz.country) || 'PE').toUpperCase();
  return CITIES[normCity] || COUNTRIES[country] || [-9.9306, -76.2422];
}

function renderBpLeafletMap(biz, fullAddr) {
  var mapEl = G('bp-leaflet-map');
  if (!mapEl || typeof window.L === 'undefined' || !biz) return;

  var coords = _bpResolveCoords(biz);
  if (window._bpLeafletMap && window._bpLeafletEl !== mapEl) {
    try { window._bpLeafletMap.remove(); } catch (e) {}
    window._bpLeafletMap = null;
    window._bpLeafletLayer = null;
  }

  if (!window._bpLeafletMap) {
    window._bpLeafletEl = mapEl;
    window._bpLeafletMap = window.L.map(mapEl, {
      center: coords,
      zoom: 15,
      zoomControl: false,
      scrollWheelZoom: false
    });
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(window._bpLeafletMap);
    window._bpLeafletLayer = window.L.layerGroup().addTo(window._bpLeafletMap);
  } else {
    window._bpLeafletMap.setView(coords, 15, { animate: false });
  }

  window._bpLeafletCoords = coords;
  window._bpLeafletLayer.clearLayers();

  var rawThumb = sanitizeImageDataURL(biz.logo || biz.cover || '');
  var thumbUrl = /^(https?:\/\/|\/assets\/|data:image\/)/i.test(rawThumb) ? rawThumb : '/assets/img/barber-hands.jpg';
  var cityNice = biz.city ? String(biz.city).trim().replace(/\S+/g, function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }) : '';
  var niceLoc = [cityNice, biz.country].filter(Boolean).join(', ') || fullAddr;
  var pinHtml = '<div class="bp-pin-anchor">'
    + '  <div class="bp-pin-drop">'
    + '    <div class="bp-pin-drop-photo"><img src="' + san(thumbUrl) + '" alt="' + san(biz.name) + '"/></div>'
    + '  </div>'
    + '  <div class="bp-pin-tag">'
    + '    <div class="bp-pin-tag-name">' + san(biz.name || 'Local') + '</div>'
    + (niceLoc ? '    <div class="bp-pin-tag-loc">' + san(niceLoc) + '</div>' : '')
    + '  </div>'
    + '</div>';

  var icon = window.L.divIcon({
    className: 'bp-leaflet-pin-wrap',
    html: pinHtml,
    iconSize: [0, 0],
    iconAnchor: [0, 0]
  });
  window.L.marker(coords, { icon: icon }).addTo(window._bpLeafletLayer);

  var btnIn = G('bp-zoom-in');
  var btnOut = G('bp-zoom-out');
  var btnCtr = G('bp-zoom-center');
  if (btnIn && !btnIn._bpBound) {
    btnIn._bpBound = true;
    btnIn.addEventListener('click', function () { if (window._bpLeafletMap) window._bpLeafletMap.zoomIn(); });
  }
  if (btnOut && !btnOut._bpBound) {
    btnOut._bpBound = true;
    btnOut.addEventListener('click', function () { if (window._bpLeafletMap) window._bpLeafletMap.zoomOut(); });
  }
  if (btnCtr && !btnCtr._bpBound) {
    btnCtr._bpBound = true;
    btnCtr.addEventListener('click', function () {
      if (window._bpLeafletMap && window._bpLeafletCoords) {
        window._bpLeafletMap.flyTo(window._bpLeafletCoords, 15, { duration: 0.6 });
      }
    });
  }

  setTimeout(function () { if (window._bpLeafletMap) window._bpLeafletMap.invalidateSize(); }, 250);
  setTimeout(function () { if (window._bpLeafletMap) window._bpLeafletMap.invalidateSize(); }, 800);
}
window.renderBizMiniSite = renderBizMiniSite;