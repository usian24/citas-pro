'use strict';
// admin.js

async function dotsLogin() {
  const email = V('dots-email').trim().toLowerCase();
  const pass = V('dots-pass');
  hideErr('dots-err');

  if (!email || !pass) {
    showErr('dots-err', 'Completa todos los campos.');
    return;
  }

  const key = 'dots_' + email;
  if (!checkRateLimit(key)) {
    showErr('dots-err', 'Demasiados intentos. Espera 5 minutos.');
    return;
  }

  try {
    let res = await fetch('/api/admin-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: email, password: pass })
    });

    if (res.ok) {
      const data = await res.json();
      if (data.token) {
        localStorage.setItem('citaspro_admin_token', data.token);
        if (typeof setAuthToken === 'function') setAuthToken(data.token);
      }
      resetRateLimit(key);
      DB.admin.auth = true;
      saveDB();
      hideErr('dots-err');
      closeOv('ov-admin');
      goTo('s-admin');
      showAdminPanel();
      if (typeof connectRealtimeForCurrentUser === 'function') connectRealtimeForCurrentUser();
      toast('Bienvenido/a, Admin', '#2855C8');
    } else {
      showErr('dots-err', 'Credenciales incorrectas.');
      const p = G('dots-pass');
      if (p) { p.value = ''; p.focus(); }
    }
  } catch (error) {
    showErr('dots-err', 'Error de conexión con el servidor.');
  }
}

async function doAdminLogin() {
  const email = V('adm-email').trim().toLowerCase();
  const pass = V('adm-pass');
  hideErr('adm-err');

  if (!email || !pass) {
    showErr('adm-err', 'Escribe email y contraseña.');
    return;
  }

  const key = 'admin_' + email;
  if (!checkRateLimit(key)) {
    showErr('adm-err', 'Demasiados intentos. Espera 5 minutos.');
    return;
  }

  try {
    let res = await fetch('/api/admin-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: email, password: pass })
    });

    if (res.ok) {
      const data = await res.json();
      if (data.token) {
        localStorage.setItem('citaspro_admin_token', data.token);
        if (typeof setAuthToken === 'function') setAuthToken(data.token);
      }
      resetRateLimit(key);
      DB.admin.auth = true;
      saveDB();
      hideErr('adm-err');
      showAdminPanel();
      if (typeof connectRealtimeForCurrentUser === 'function') connectRealtimeForCurrentUser();
    } else {
      showErr('adm-err', 'Credenciales incorrectas.');
      const p = G('adm-pass');
      if (p) { p.value = ''; p.focus(); }
    }
  } catch (error) {
    showErr('adm-err', 'Error de conexión con el servidor.');
  }
}

function doAdminLogout() {
  if (typeof clearAuthToken === 'function') clearAuthToken();
  DB.admin.auth = false; saveDB();
  const l = G('adm-login'), p = G('adm-panel');
  if (l) l.style.display = 'flex';
  if (p) p.style.display = 'none';
}

function showAdminPanel() {
  goTo('s-admin');
  const l = G('adm-login'), p = G('adm-panel');
  if (l) l.style.display = 'none';
  if (p) p.style.display = 'block';

  // Inyectar pestaña de Países si no existe
  const bnav = document.querySelector('#s-admin .bnav');
  if (bnav && !G('at-paises')) {
    bnav.insertAdjacentHTML('beforeend', '<div class="bn" id="at-paises" onclick="admTab(\'paises\')">Países</div>');
  }
  const container = document.querySelector('#s-admin > div:last-child');
  if (container && !G('ap-paises')) {
    container.insertAdjacentHTML('beforeend', '<div class="pane" id="ap-paises"></div>');
  }

  renderDash();
  checkNotifications();
}

/* ══════════════════════════
   ADMIN TABS
══════════════════════════ */
function navigateToAdminState(state, replace = false) {
  const newUrl = `/app#admin/${state}`;
  if (replace) {
    history.replaceState({ view: 'admin', tab: state }, '', newUrl);
  } else {
    if (window.location.hash !== `#admin/${state}`) {
      history.pushState({ view: 'admin', tab: state }, '', newUrl);
    }
  }

  const tabs = ['dashboard', 'negocios', 'suscripciones', 'ingresos', 'afiliados', 'notificaciones', 'config', 'paises'];
  for (let i = 0; i < tabs.length; i++) {
    const t = tabs[i];
    const pa = G('ap-' + t), bt = G('at-' + t);
    if (pa) pa.classList[t === state ? 'add' : 'remove']('on');
    if (bt) bt.classList[t === state ? 'add' : 'remove']('on');
  }

  if (state === 'negocios') renderBizListAdmin(filterBiz());
  if (state === 'suscripciones') renderSubs();
  if (state === 'ingresos') renderRevenue();
  if (state === 'notificaciones') renderNotifications();
  if (state === 'paises') renderAdminPaises();
  if (state === 'afiliados') renderAfiliadosAdmin();
}

function admTab(tab) {
  navigateToAdminState(tab);
}

function filterBiz() {
  const q = (V('biz-search') || '').toLowerCase();
  const f = (V('biz-filter') || 'all');
  return DB.businesses.filter(function (b) {
    const mq = !q || (b.name || '').toLowerCase().indexOf(q) >= 0 || (b.city || '').toLowerCase().indexOf(q) >= 0 || (b.owner || '').toLowerCase().indexOf(q) >= 0;
    const mf = f === 'all' || (b.plan || '') == f;
    return mq && mf;
  });
}

function filterClientBiz() { renderBizListAdmin(filterBiz()); }

/* ══════════════════════════
   DASHBOARD
══════════════════════════ */
function _admBizAllAppts(b) {
  const all = [];
  (b && b.workers || []).forEach(function (w) {
    (w.appointments || []).forEach(function (a) { all.push(a); });
  });
  (b && b.appointments || []).forEach(function (a) { all.push(a); });
  return all;
}

function _admBizIsActive(b) {
  return Boolean(b && (b.plan === 'active' || b.plan === 'pro'));
}

function _admBizPlanPrice(b) {
  const cod = (b && b.country) ? String(b.country).toUpperCase() : 'DEFAULT';
  if (typeof PRECIO_SUSCRIPCION_USD !== 'undefined' && PRECIO_SUSCRIPCION_USD) {
    return PRECIO_SUSCRIPCION_USD[cod] || PRECIO_SUSCRIPCION_USD.DEFAULT || 11.50;
  }
  const fallback = { US: 11.5, ES: 11.5, MX: 7, CL: 6.5, PE: 6, CO: 5, AR: 4, EC: 6, DO: 6, VE: 6, BR: 6 };
  return fallback[cod] || 11.5;
}

function _admUsd(n) {
  const v = Math.round((parseFloat(n) || 0) * 100) / 100;
  return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' USD';
}

function renderDash() {
  const bizs = DB.businesses;
  let active = 0, trial = 0, appts = 0, mrr = 0, ctry = {};
  for (let i = 0; i < bizs.length; i++) {
    const b = bizs[i];
    if (_admBizIsActive(b)) {
      active++;
      mrr += _admBizPlanPrice(b);
    } else if (b.plan === 'trial') {
      trial++;
    }
    appts += _admBizAllAppts(b).length;
    if (b.country) ctry[b.country] = 1;
  }
  const now = new Date();
  T('adm-date', MONTHS[now.getMonth()] + ' ' + now.getDate() + ', ' + now.getFullYear());
  T('ds-total', bizs.length);
  T('ds-sub', active + ' activos · ' + trial + ' en prueba');
  T('ds-mrr', _admUsd(mrr));
  T('ds-trial', trial);
  T('ds-appts', appts);
  T('ds-arr', _admUsd(mrr * 12));
  const cl = Object.keys(ctry);
  T('ds-countries', cl.length);
  T('ds-flags', cl.map(function (c) { return FLAGS[c] || '🌍'; }).join(' '));
  T('neg-badge', bizs.length);
  const vals = [0, 0, 0, 0, mrr > 0 ? Math.round(mrr * .4) : 0, mrr];
  const max = Math.max.apply(null, vals.concat([10]));
  const mns = ['Oct', 'Nov', 'Dic', 'Ene', 'Feb', MONTHS_SHORT[now.getMonth()]];
  const ch = G('ds-chart');
  if (ch) ch.innerHTML = vals.map(function (v, i) {
    return '<div class="bar' + (i === vals.length - 1 ? ' hi' : '') + '" style="height:' + Math.max(4, Math.round(v / max * 100)) + '%" title="' + _admUsd(v) + '"></div>';
  }).join('');
  const ml = G('ds-months');
  if (ml) ml.innerHTML = mns.map(function (m, i) {
    return '<div style="flex:1;text-align:center;font-size:9px;color:' + (i === mns.length - 1 ? 'var(--blue)' : 'var(--muted)') + ';font-weight:700">' + m + '</div>';
  }).join('');
  const recent = bizs.slice().sort(function (a, b) { return (b.joinDate || b.join_date || '').localeCompare(a.joinDate || a.join_date || ''); }).slice(0, 5);
  H('ds-recent', recent.map(bizCardH).join(''));
}

function planTag(plan) { 
  const m = {
    active: { c: '#22C55E', l: 'Activo' },
    pro: { c: '#22C55E', l: 'Activo' },
    lifetime: { c: '#4A7FD4', l: 'Vitalicio' },
    trial: { c: '#F59E0B', l: 'Prueba' },
    expired: { c: '#EF4444', l: 'Vencido' },
    suspended: { c: '#EF4444', l: 'Suspendido' }
  };
  const x = m[plan] || { c: '#475569', l: '—' };
  return '<span style="background:' + x.c + '22;color:' + x.c + ';border:1px solid ' + x.c + '44;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700">' + x.l + '</span>';
}

function bizCardH(b) {
  const allAppts = _admBizAllAppts(b);
  const rev = allAppts.reduce(function (s, a) { return s + (parseFloat(a.price) || 0); }, 0);
  const workersCount = (b.workers || []).length;
  const av = b.logo ? '<img src="' + sanitizeImageDataURL(b.logo) + '" style="width:100%;height:100%;object-fit:cover" alt="Logo">' : '<span>' + san((b.name || '?').charAt(0)) + '</span>';
  return '<div style="border-bottom:1px solid var(--border);padding:14px 10px;margin-bottom:0;cursor:pointer;transition:opacity .15s" onclick="openBizProfile(\'' + sanitizeText(b.id) + '\')" onmouseover="this.style.opacity=0.7" onmouseout="this.style.opacity=1">'
    + '<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">'
    + '<div style="width:40px;height:40px;border-radius:10px;background:var(--bg2);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:700;color:var(--text);flex-shrink:0;overflow:hidden">' + av + '</div>'
    + '<div style="flex:1"><div style="font-size:15px;font-weight:700">' + san(b.name) + '</div><div style="font-size:12px;color:var(--muted);margin-top:2px">' + san(b.owner) + ' · ' + (FLAGS[b.country] || '🌍') + ' ' + san(b.city || '') + '</div></div>'
    + planTag(b.plan) + '</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">'
    + '<div style="background:transparent;text-align:left"><div style="font-size:15px;font-weight:700;color:var(--text)">' + workersCount + '</div><div style="font-size:11px;color:var(--muted);margin-top:2px">Profesionales</div></div>'
    + '<div style="background:transparent;text-align:left"><div style="font-size:15px;font-weight:700;color:var(--text)">' + allAppts.length + '</div><div style="font-size:11px;color:var(--muted);margin-top:2px">Citas</div></div>'
    + '<div style="background:transparent;text-align:left"><div style="font-size:15px;font-weight:700;color:var(--text)">' + money(rev) + '</div><div style="font-size:11px;color:var(--muted);margin-top:2px">Ganancia</div></div>'
    + '</div></div>';
}

function renderAdminPaises() {
  let html = '<div class="sec-hdr"><span class="sec-ttl">Inteligencia Regional y Monedas</span></div>';
  html += '<div class="tip-box">Lista de países soportados, sus monedas y el precio de suscripción local que cobras como plataforma.</div>';
  html += '<div style="background:var(--card);border:1px solid var(--b);border-radius:16px;overflow:hidden;overflow-x:auto;">';
  html += '<table style="width:100%;border-collapse:collapse;font-size:13px;text-align:left;min-width:650px;">';
  html += '<thead style="background:var(--bblue);color:var(--blue);font-size:11px;text-transform:uppercase;"><tr><th style="padding:14px 16px">País</th><th style="padding:14px 16px">Moneda</th><th style="padding:14px 16px">Suscripción</th><th style="padding:14px 16px">Tiendas Registradas</th><th style="padding:14px 16px">Tiendas Activas</th><th style="padding:14px 16px">MRR Estimado</th></tr></thead>';
  html += '<tbody>';

  const bizCount = {};
  const activeCount = {};
  (DB.businesses || []).forEach(function (b) {
    const c = b.country || 'ES';
    bizCount[c] = (bizCount[c] || 0) + 1;
    if (_admBizIsActive(b)) {
      activeCount[c] = (activeCount[c] || 0) + 1;
    }
  });

 // Precios sincronizados con config-pais.js (PRECIO_SUSCRIPCION_USD)
 const ppp = (typeof PRECIO_SUSCRIPCION_USD !== 'undefined' && PRECIO_SUSCRIPCION_USD) ? PRECIO_SUSCRIPCION_USD : {};
 const countryData = {
  'US': { name: 'Estados Unidos', currency: 'USD', symbol: '$', price: ppp.US || 11.50 },
  'ES': { name: 'España', currency: 'USD', symbol: '$', price: ppp.ES || 11.50 },
  'MX': { name: 'México', currency: 'USD', symbol: '$', price: ppp.MX || 7.00 },
  'CL': { name: 'Chile', currency: 'USD', symbol: '$', price: ppp.CL || 6.50 },
  'PE': { name: 'Perú', currency: 'USD', symbol: '$', price: ppp.PE || 6.00 },
  'CO': { name: 'Colombia', currency: 'USD', symbol: '$', price: ppp.CO || 5.00 },
  'AR': { name: 'Argentina', currency: 'USD', symbol: '$', price: ppp.AR || 4.00 },
  'EC': { name: 'Ecuador', currency: 'USD', symbol: '$', price: ppp.EC || 6.00 },
  'DO': { name: 'Rep. Dominicana', currency: 'USD', symbol: '$', price: ppp.DO || 6.00 },
  'VE': { name: 'Venezuela', currency: 'USD', symbol: '$', price: ppp.VE || 6.00 },
  'BR': { name: 'Brasil', currency: 'USD', symbol: '$', price: ppp.BR || 6.00 },
  'DE': { name: 'Alemania', currency: 'USD', symbol: '$', price: ppp.DEFAULT || 11.50 },
  'NL': { name: 'Holanda', currency: 'USD', symbol: '$', price: ppp.DEFAULT || 11.50 },
  'FR': { name: 'Francia', currency: 'USD', symbol: '$', price: ppp.DEFAULT || 11.50 }
 };

  const flags = {
    'ES': '🇪🇸', 'CO': '🇨🇴', 'MX': '🇲🇽', 'AR': '🇦🇷', 'DE': '🇩🇪',
    'NL': '🇳🇱', 'FR': '🇫🇷', 'CL': '🇨🇱', 'PE': '🇵🇪', 'US': '🇺🇸',
    'DO': '🇩🇴', 'VE': '🇻🇪', 'EC': '🇪🇨', 'BR': '🇧🇷'
  };

  const paises = Object.keys(countryData);

  paises.forEach(function (codigo) {
      const cfg = countryData[codigo];
      const flag = flags[codigo] || '🌍';
      const count = bizCount[codigo] || 0;
      const activos = activeCount[codigo] || 0;

      const mrrTotal = activos * cfg.price;
      const mrrStr = cfg.symbol + ' ' + mrrTotal.toLocaleString('en-US');

      html += '<tr style="border-bottom:1px solid var(--b)">';
      html += '<td style="padding:14px 16px;font-weight:800;font-size:14px">' + flag + ' ' + codigo + '</td>';
      html += '<td style="padding:14px 16px;color:var(--t2)">' + san(cfg.name) + ' <strong style="color:var(--text)">(' + san(cfg.currency) + ')</strong></td>';
      html += '<td style="padding:14px 16px;font-weight:900;color:var(--green)">' + cfg.symbol + cfg.price.toLocaleString('en-US') + '<span style="font-size:10px;font-weight:normal;color:var(--muted)">/mes</span></td>';
      html += '<td style="padding:14px 16px;">' + (count > 0 ? '<span style="background:rgba(74,127,212,.15);color:var(--blue);padding:4px 10px;border-radius:12px;font-weight:800;font-size:11px">' + count + ' total</span>' : '<span style="color:var(--muted)">0</span>') + '</td>';
      html += '<td style="padding:14px 16px;">' + (activos > 0 ? '<span style="background:rgba(34,197,94,.15);color:var(--green);padding:4px 10px;border-radius:12px;font-weight:800;font-size:11px">' + activos + ' activas</span>' : '<span style="color:var(--muted)">0</span>') + '</td>';
      html += '<td style="padding:14px 16px;font-weight:800;color:var(--gold)">' + mrrStr + '</td>';
      html += '</tr>';
  });
  html += '</tbody></table></div>';
  const pane = G('ap-paises');
  if (pane) pane.innerHTML = html;
}

function openBizProfile(bizId) {
  const b = DB.businesses.filter(function (x) { return x.id === bizId; })[0]; if (!b) return;

  const allAppts = [];
  (b.workers || []).forEach(function (w) {
    (w.appointments || []).forEach(function (a) { allAppts.push(a); });
  });
  (b.appointments || []).forEach(function (a) { allAppts.push(a); });

  const rev = allAppts.reduce(function (s, a) { return s + (a.price || 0); }, 0);
  const todayA = allAppts.filter(function (a) { return a.date === new Date().toISOString().split('T')[0]; });
  const av = b.logo ? '<img src="' + sanitizeImageDataURL(b.logo) + '" style="width:100%;height:100%;object-fit:cover" alt="Logo">' : san((b.name || '?').charAt(0));

  let workersHtml = '';
  if (b.workers && b.workers.length > 0) {
    workersHtml = b.workers.map(function(w) {
      const wAv = w.photo ? '<img src="'+sanitizeImageDataURL(w.photo)+'" style="width:36px;height:36px;border-radius:10px;object-fit:cover">' : '<div style="width:36px;height:36px;border-radius:10px;background:var(--blue);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:14px">'+san((w.name||'?').charAt(0).toUpperCase())+'</div>';
      const apptsCount = w.appointments ? w.appointments.length : 0;
      const wRev = (w.appointments || []).reduce(function(s, a) { return s + (parseFloat(a.price) || 0); }, 0);
      return '<div onclick="openAdminWorkerProfile(\'' + bizId + '\', \'' + w.id + '\')" style="display:flex;align-items:center;gap:12px;background:var(--bg);border:1px solid var(--b);border-radius:12px;padding:10px;margin-bottom:8px;cursor:pointer;transition:border-color 0.2s" onmouseover="this.style.borderColor=\'var(--blue)\'" onmouseout="this.style.borderColor=\'var(--b)\'">' +
             wAv +
             '<div style="flex:1"><div style="font-weight:700;font-size:13px;color:var(--text)">'+san(w.name)+'</div><div style="font-size:11px;color:var(--muted)">'+san(w.spec || w.role || 'Profesional')+'</div></div>' +
             '<div style="text-align:right"><div style="font-size:12px;font-weight:800;color:var(--green)">'+money(wRev)+'</div><div style="font-size:10px;color:var(--t2)">'+apptsCount+' citas</div></div>' +
             '<div style="color:var(--muted);font-size:18px;margin-left:4px">›</div>' +
             '</div>';
    }).join('');
  } else {
    workersHtml = '<div style="font-size:12px;color:var(--muted);text-align:center;padding:14px;background:var(--bg);border-radius:12px;border:1px solid var(--b);">No hay profesionales registrados.</div>';
  }

  // Acordeón desplegable
  const accordionHtml = '<div style="border-bottom:1px solid var(--border);margin-bottom:14px;padding-bottom:14px;">' +
    '<div onclick="var el=document.getElementById(\'wk-list-' + b.id + '\'); var icon=document.getElementById(\'wk-icon-' + b.id + '\'); if(el.style.display===\'none\'){el.style.display=\'block\';icon.style.transform=\'rotate(180deg)\'}else{el.style.display=\'none\';icon.style.transform=\'rotate(0deg)\'}" style="padding:10px 0;display:flex;justify-content:space-between;align-items:center;cursor:pointer;font-weight:600;color:var(--text);font-size:14px;">' +
    '<div style="display:flex;align-items:center;gap:8px"><span style="font-size:16px">💈</span> Ver Equipo de Trabajo (' + (b.workers ? b.workers.length : 0) + ')</div>' +
    '<span id="wk-icon-' + b.id + '" style="transition:transform 0.3s;font-size:10px">▼</span>' +
    '</div>' +
    '<div id="wk-list-' + b.id + '" style="display:none;padding-top:14px;">' +
    workersHtml +
    '</div>' +
    '</div>';

  H('adm-biz-profile',
    '<div style="display:flex;align-items:center;gap:14px;border-bottom:1px solid var(--border);padding-bottom:16px;margin-bottom:16px">'
    + '<div style="width:56px;height:56px;border-radius:12px;background:var(--bg2);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;color:var(--text);overflow:hidden;flex-shrink:0">' + av + '</div>'
    + '<div style="flex:1"><div style="font-size:18px;font-weight:800">' + san(b.name) + '</div>'
    + '<div style="font-size:12px;color:var(--t2);margin-top:4px;line-height:2"> ' + san(b.owner) + '<br> ' + san(b.phone || '—') + '<br> ' + san(b.email || '—') + '<br> ' + san((b.addr || '') + ' ' + (b.city || '')) + '<br> ' + san(b.type || '—') + '</div>'
    + '<div style="margin-top:8px">' + planTag(b.plan) + '</div></div></div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px">'
    + '<div class="sbox"><div class="slbl">Profesionales</div><div class="snum" style="color:var(--blue)">' + (b.workers ? b.workers.length : 0) + '</div></div>'
    + '<div class="sbox"><div class="slbl">Citas totales</div><div class="snum">' + allAppts.length + '</div></div>'
    + '<div class="sbox"><div class="slbl">Ingresos Generados</div><div class="snum" style="color:var(--green)">' + money(rev) + '</div></div>'
    + '<div class="sbox"><div class="slbl">Citas hoy</div><div class="snum" style="color:var(--blue)">' + todayA.length + '</div></div></div>'
    + (b.desc ? '<div style="margin-bottom:14px;font-size:13px;color:var(--muted);line-height:1.6">' + san(b.desc) + '</div>' : '')
    + '<div style="background:var(--bg3);border-radius:11px;padding:12px;margin-bottom:14px;display:flex;align-items:center;gap:10px">'
    + '<span style="font-size:13px;color:var(--blue);font-weight:600;word-break:break-all;flex:1;display:flex;align-items:center;gap:4px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg> ' + window.location.host + '/app#b/' + sanitizeText(b.id) + '</span>'
    + '<button onclick="copyText(\'' + window.location.origin + '/app#b/' + sanitizeText(b.id) + '\')" style="flex-shrink:0;padding:6px 12px;border-radius:8px;background:var(--bblue);color:var(--blue);font-size:12px;font-weight:700;border:1px solid rgba(74,127,212,.25);cursor:pointer;font-family:var(--font)">Copiar</button></div>'
    + accordionHtml
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">'
    + '<button onclick="extendTrial(\'' + sanitizeText(b.id) + '\')" class="btn btn-ghost btn-sm" style="flex:1">Extender prueba</button>'
    + '<button onclick="activateBiz(\'' + sanitizeText(b.id) + '\')" class="btn btn-green btn-sm" style="flex:1"> Activar</button>'
    + '<button onclick="suspendBiz(\'' + sanitizeText(b.id) + '\')" class="btn btn-red btn-sm" style="flex:1"> Suspender</button></div>'
  );
  openOv('ov-biz-profile');
}

function openAdminWorkerProfile(bizId, workerId) {
  const b = DB.businesses.filter(function (x) { return x.id === bizId; })[0]; if (!b) return;
  const w = (b.workers || []).filter(function (x) { return x.id === workerId; })[0]; if (!w) return;

  const appts = w.appointments || [];
  const rev = appts.reduce(function (s, a) { return s + (parseFloat(a.price) || 0); }, 0);
  const servicesCount = w.services ? w.services.length : 0;

  const av = w.photo ? '<img src="' + sanitizeImageDataURL(w.photo) + '" style="width:100%;height:100%;object-fit:cover" alt="Foto">' : '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:24px;color:#fff;font-weight:900">'+san((w.name||'?').charAt(0).toUpperCase())+'</div>';

  let servicesHtml = '';
  if (w.services && w.services.length > 0) {
     servicesHtml = w.services.map(function(s) {
       return '<div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--b);font-size:13px"><span style="color:var(--text);font-weight:600">'+san(s.name)+'</span><span style="color:var(--green);font-weight:800">'+money(parseFloat(s.price)||0)+'</span></div>';
     }).join('');
  } else {
     servicesHtml = '<div style="color:var(--muted);font-size:12px;text-align:center;padding:10px">No tiene servicios registrados.</div>';
  }

  const html = '<div style="display:flex;flex-direction:column;align-items:center;text-align:center;margin-bottom:24px;border-bottom:1px solid var(--border);padding-bottom:20px;">'
    + '<div style="width:70px;height:70px;border-radius:16px;background:var(--bg2);border:1px solid var(--border);color:var(--text);margin-bottom:12px;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;">' + av + '</div>'
    + '<div style="font-size:18px;font-weight:700;color:var(--text);">' + san(w.name) + '</div>'
    + '<div style="font-size:13px;color:var(--muted);margin-top:4px;">' + san(w.spec || w.role || 'Profesional') + '</div>'
    + '<div style="font-size:12px;color:var(--muted);margin-top:12px;line-height:1.6;display:flex;flex-direction:column;gap:4px;">' + (w.email ? '<div style="display:flex;align-items:center;gap:4px;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg> ' + san(w.email) + '</div>' : '') + (w.phone ? '<div style="display:flex;align-items:center;gap:4px;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg> ' + san(w.phone) + '</div>' : '') + '</div>'
    + '</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:20px">'
    + '<div class="sbox" style="padding:16px;text-align:center"><div class="slbl">Citas Completadas</div><div class="snum" style="font-size:24px">' + appts.length + '</div></div>'
    + '<div class="sbox" style="padding:16px;text-align:center"><div class="slbl">Ingresos Generados</div><div class="snum" style="font-size:24px;color:var(--green)">' + money(rev) + '</div></div>'
    + '</div>'
    + '<div class="card" style="padding:18px">'
    + '<div style="font-size:12px;font-weight:800;color:var(--muted);text-transform:uppercase;margin-bottom:14px;letter-spacing:0.5px">Catálogo de Servicios ('+servicesCount+')</div>'
    + '<div style="max-height:180px;overflow-y:auto;padding-right:6px">' + servicesHtml + '</div>'
    + '</div>'
    + '<div style="margin-top:20px"><button class="btn btn-dark" onclick="closeOv(\'ov-worker-profile\')" style="width:100%;font-size:14px">Volver al negocio</button></div>';

  H('worker-profile-content', html);
  openOv('ov-worker-profile');
}

function renderBizListAdmin(bizs) {
  H('adm-biz-list', bizs.length ? bizs.map(bizCardH).join('') : '<div style="text-align:center;color:var(--muted);padding:40px"><svg style="opacity:0.3;margin-bottom:12px" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg><div>No se encontraron negocios</div></div>');
}

function renderSubs() {
  H('adm-subs', DB.businesses.length
    ? DB.businesses.map(function (b) {
      return '<div style="background:var(--card);border:1px solid var(--b);border-radius:20px;padding:14px;margin-bottom:8px;display:flex;align-items:center;gap:12px"><div style="flex:1"><div style="font-weight:700;font-size:14px">' + san(b.name) + '</div><div style="font-size:12px;color:var(--t2);margin-top:3px">' + san(b.email) + '</div><div style="font-size:11px;color:var(--muted);margin-top:3px">Desde ' + san(b.joinDate || '—') + '</div></div>' + planTag(b.plan) + '</div>';
    }).join('')
    : '<div style="text-align:center;color:var(--muted);padding:40px">Sin negocios registrados</div>');
}

function renderRevenue() {
  const activeBizs = DB.businesses.filter(_admBizIsActive);
  const active = activeBizs.length;
  const m = activeBizs.reduce(function (sum, b) { return sum + _admBizPlanPrice(b); }, 0);
  T('rev-m', _admUsd(m)); T('rev-y', _admUsd(m * 12)); T('rev-p6', _admUsd(m * 1.8)); T('rev-p12', _admUsd(m * 2.5));
  H('adm-proj', [
    { l: 'Mes actual (' + active + ' activos)', v: m, c: 'var(--green)' },
    { l: 'En 3 meses (estimado)', v: m * 1.3, c: 'var(--blue)' },
    { l: 'En 6 meses (estimado)', v: m * 1.8, c: 'var(--gold)' },
    { l: 'En 1 año (estimado)', v: m * 2.5, c: 'var(--green)' }
  ].map(function (r) {
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:13px 0;border-bottom:1px solid var(--b)"><span style="font-size:13px;color:var(--t2)">' + r.l + '</span><span style="font-weight:800;font-size:17px;color:' + r.c + '">' + _admUsd(r.v) + '</span></div>';
  }).join(''));
}

function checkNotifications() {
  const notifs = [];
  DB.businesses.forEach(function (b) {
    if (b.plan === 'trial') notifs.push({ type: 'trial', msg: b.name + ' está en período de prueba', biz: b.id, color: '#F59E0B' });
    if (b.plan === 'expired') notifs.push({ type: 'expired', msg: b.name + ' tiene la suscripción vencida', biz: b.id, color: '#EF4444' });
  });
  const week = new Date(); week.setDate(week.getDate() - 7);
  DB.businesses.forEach(function (b) {
    if (b.joinDate && new Date(b.joinDate) >= week) notifs.push({ type: 'new', msg: 'Nuevo: ' + b.name + ' de ' + (b.city || b.country || '—'), biz: b.id, color: '#22C55E' });
  });
  const dot = G('notif-dot');
  if (dot) dot.classList[notifs.length > 0 ? 'add' : 'remove']('on');
  window._notifs = notifs;
}

function renderNotifications() {
  const notifs = window._notifs || [];
  H('notif-content', notifs.length
    ? notifs.map(function (n) {
      return '<div style="background:var(--card);border:1px solid var(--b);border-radius:20px;padding:14px;margin-bottom:8px;display:flex;align-items:center;gap:12px;cursor:pointer" onclick="openBizProfile(\'' + sanitizeText(n.biz) + '\')">'
        + '<div style="width:36px;height:36px;border-radius:10px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:var(--bg2);border:1px solid var(--border);color:var(--text);"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg></div>'
        + '<div style="flex:1"><div style="font-size:13px;font-weight:600">' + san(n.msg) + '</div><div style="font-size:11px;color:var(--muted);margin-top:3px">Toca para ver detalles</div></div>'
        + '<span style="color:var(--muted);font-size:16px">›</span></div>';
    }).join('')
    : '<div style="text-align:center;color:var(--muted);padding:36px"><svg style="opacity:0.3;margin-bottom:12px;" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg><div>Sin notificaciones</div></div>');
}

/* ══════════════════════════════════════════════════════════════
   FUNCIONES DE SUPABASE Y ACTIVACIÓN (ANTI-CACHÉ Y MODAL)
══════════════════════════════════════════════════════════════ */
async function updateBizOnCloud(biz) {
  try {
    const res = await fetch('/api/update-biz?t=' + Date.now(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(biz)
    });

    const data = await res.json();

    if (!data.success) {
      console.error('Error exacto de Supabase:', data);
      toast('Error en Base de Datos: ' + (data.error || 'Desconocido'), '#EF4444');
      alert('❌ ALERTA: Supabase rechazó el guardado.\nMotivo: ' + (data.error || 'Desconocido') + '\nRevisa que todas las columnas existan en tu tabla.');
    } else {
      toast('¡Guardado en Supabase exitoso!', '#22C55E');
    }
  } catch (e) {
    console.error('Error de red:', e);
    toast('Error de conexión al guardar en la nube', '#EF4444');
  }
}

async function updateBizStatusOnly(id, plan, expires_at) {
  try {
    const res = await fetch('/api/update-biz?t=' + Date.now(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id, plan: plan, expires_at: expires_at })
    });

    const data = await res.json();
    if (!data.success) {
      alert("❌ Supabase rechazó el guardado: " + data.error);
    }
  } catch (e) {
    alert("❌ Error de red, no se pudo conectar.");
  }
}

async function extendTrial(id) {
  const b = DB.businesses.filter(function (x) { return x.id === id; })[0];
  if (b) {
    const d = new Date(); d.setDate(d.getDate() + 15);
    b.expires_at = d.toISOString().split('T')[0];
    b.plan = 'trial';
    saveDB();
    toast('Guardando en la nube... ⏳', '#F59E0B');

    await updateBizStatusOnly(id, 'trial', b.expires_at);

    toast('Prueba extendida 15 días', '#22C55E');
    checkNotifications(); closeOv('ov-biz-profile'); renderBizListAdmin(filterBiz());
  }
}

// LÓGICA DE ACTIVACIÓN (Ventana Elegante)
let _activateBizId = null;

function activateBiz(id) {
  window._activateBizId = id;
  closeOv('ov-biz-profile');

  setTimeout(function () {
    const inp = G('act-months');
    if (inp) inp.value = '1';
    openOv('ov-activate');
  }, 150);
}

async function confirmActivateBiz() {
  const id = window._activateBizId;
  if (!id) return;

  const b = DB.businesses.filter(function (x) { return x.id === id; })[0];
  if (!b) return;

  const mesesStr = G('act-months').value;
  const meses = parseInt(mesesStr);
  if (isNaN(meses) || meses <= 0) { toast('Número de meses inválido', '#EF4444'); return; }

  closeOv('ov-activate');
  closeOv('ov-biz-profile');
  
  const baseDate = (b.plan === 'active' && b.expires_at && new Date(b.expires_at) > new Date()) ? new Date(b.expires_at) : new Date();
  baseDate.setMonth(baseDate.getMonth() + meses);
  b.expires_at = baseDate.toISOString().split('T')[0];
  b.plan = 'active';

  if (!b.notifications) b.notifications = [];
  b.notifications.unshift({
    id: Date.now(), type: 'system', title: 'Suscripción Activada',
    msg: 'Suscripción Activada', body: 'Tu cuenta ha sido activada hasta el ' + b.expires_at + '. ¡Gracias por confiar en Citas Pro!',
    read: false, date: new Date().toISOString()
  });

  saveDB();
  toast('Activando y guardando...', '#F59E0B');

  await updateBizStatusOnly(id, 'active', b.expires_at);

  toast('Negocio activado por ' + meses + ' mes(es)', '#22C55E');
  checkNotifications(); renderBizListAdmin(filterBiz()); renderDash();
  openBizProfile(id);
}

async function suspendBiz(id) {
  const b = DB.businesses.filter(function (x) { return x.id === id; })[0];
  if (b) {
    b.plan = 'expired';
    saveDB();
    toast('Suspendiendo en la nube...', '#F59E0B');

    await updateBizStatusOnly(id, 'expired', b.expires_at || null);

    toast('Negocio suspendido', '#EF4444');
    checkNotifications(); closeOv('ov-biz-profile'); renderBizListAdmin(filterBiz()); renderDash();
  }
}

function copyText(txt) {
  try { navigator.clipboard.writeText(txt); } catch (e) { }
  toast('Copiado', '#4A7FD4');
}

function deleteBiz(id) {
  if (typeof closeOv === 'function') {
    closeOv('ov-biz-profile');
  }

  setTimeout(function () {
    openConfirmModal(
      'Eliminar negocio',
      '¿Estás seguro? Se eliminarán todos los datos, citas y trabajadores de este negocio de la base de datos.',
      function () {
        DB.businesses = DB.businesses.filter(function (b) { return b.id !== id; });
        saveDB();
        renderBizListAdmin(filterBiz());
        renderDash();
        checkNotifications();

        toast('Eliminando de la nube...', '#F59E0B');

        fetch('/api/delete-biz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: id })
        })
          .then(function (res) {
            if (res.ok) {
              toast('Negocio eliminado por completo', '#EF4444');
            } else {
              toast('Error al borrar de la base de datos', '#EF4444');
            }
          })
          .catch(function (e) {
            console.error('Error de red al eliminar en Supabase:', e);
          });
      }
    );

  }, 300);
}

/* ══════════════════════════
   AFILIADOS (VENDEDORES)
══════════════════════════ */
async function renderAfiliadosAdmin() {
  const c = G('adm-affiliate-list');
  if (!c) return;
  c.innerHTML = '<div style="text-align:center; padding:20px; color:var(--muted); font-size:13px;">Cargando vendedores...</div>';

  try {
    const res = await fetch('/api/admin-affiliates');
    if (!res.ok) throw new Error('Error de conexión');
    const affiliates = await res.json();

    if (!affiliates || affiliates.length === 0) {
      c.innerHTML = '<div style="text-align:center; padding:20px; color:var(--muted); font-size:13px;">No hay afiliados creados aún.</div>';
      return;
    }

    let h = '';
    affiliates.forEach(af => {
      // Contar negocios traídos con MRR real por país
      const bizs = DB.businesses.filter(b => (b.referred_by_code || '').toUpperCase() === af.code.toUpperCase());
      const activeBizs = bizs.filter(_admBizIsActive);
      const mrr = activeBizs.reduce((sum, b) => sum + _admBizPlanPrice(b), 0);

      h += `
        <div style="padding:14px 10px; display:flex; align-items:center; gap:14px; border-bottom:1px solid var(--border); cursor:pointer;" onclick="window.openAffiliateDetails('${san(af.code)}', '${san(af.name)}')">
          <div style="width:38px; height:38px; border-radius:10px; background:var(--bg2); border:1px solid var(--border); color:var(--text); display:flex; align-items:center; justify-content:center; font-weight:700; font-size:14px;">
            ${(af.name || '?').charAt(0).toUpperCase()}
          </div>
          <div style="flex:1;">
            <div style="font-weight:600; font-size:15px; color:var(--text);">${san(af.name)}</div>
            <div style="font-size:12px; color:var(--muted); margin-top:3px;">Código: <span style="font-family:monospace; background:var(--bg2); padding:2px 6px; border-radius:4px; font-size:11px; color:var(--text);">${san(af.code)}</span></div>
          </div>
          <div style="text-align:right;">
            <div style="font-weight:700; font-size:14px; color:var(--text);">${_admUsd(mrr)}/mes</div>
            <div style="font-size:11px; color:var(--muted); margin-top:3px;">${bizs.length} negocios</div>
          </div>
        </div>
      `;
    });
    c.innerHTML = h;

  } catch (error) {
    c.innerHTML = '<div style="text-align:center; padding:20px; color:var(--red); font-size:13px;">Error al cargar afiliados.</div>';
  }
}

window.crearAfiliado = function() {
  if (!G('ov-afiliado')) {
    const html = `
      <div class="ov" id="ov-afiliado">
        <div class="modal" style="max-width: 400px;">
          <div class="mhdr">
            <span class="mttl">Nuevo Vendedor</span>
            <div class="xbtn" onclick="closeOv('ov-afiliado')">×</div>
          </div>
          <div class="field">
            <label>Nombre del Vendedor</label>
            <input type="text" id="af-name" class="inp" placeholder="Ej: Carlos Ventas">
          </div>
          <div class="field">
            <label>Código Único (para referir)</label>
            <input type="text" id="af-code" class="inp" placeholder="Ej: CARLOSPRO" style="text-transform:uppercase;">
            <div style="font-size:11px; color:var(--muted); margin-top:4px;">Este código es el que los negocios deberán poner al registrarse.</div>
          </div>
          <div class="field">
            <label>Correo Electrónico (Opcional)</label>
            <input type="email" id="af-email" class="inp" placeholder="Ej: carlos@ventas.com">
          </div>
          <div id="af-err" class="err-box"></div>
          <button class="btn btn-blue" id="af-btn-save" style="width:100%; margin-top:10px;" onclick="window.guardarAfiliado()">Crear Vendedor</button>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', html);
  }
  
  hideErr('af-err');
  G('af-name').value = '';
  G('af-code').value = '';
  G('af-email').value = '';
  openOv('ov-afiliado');
  setTimeout(() => { const i = G('af-name'); if (i) i.focus(); }, 200);
};

window.guardarAfiliado = async function() {
  const n = V('af-name');
  const c = V('af-code').toUpperCase();
  const e = V('af-email');
  hideErr('af-err');

  if (!n || !c) { showErr('af-err', 'Nombre y código son obligatorios.'); return; }
  
  const btn = G('af-btn-save');
  const originalText = btn.textContent;
  btn.textContent = 'Guardando...';
  btn.disabled = true;

  try {
    const res = await fetch('/api/admin-create-affiliate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: n, code: c, email: e })
    });
    
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Error al guardar');
    
    toast('Vendedor creado con éxito', '#22C55E');
    closeOv('ov-afiliado');
    renderAfiliadosAdmin();
  } catch (error) {
    showErr('af-err', error.message);
  } finally {
    btn.textContent = originalText;
    btn.disabled = false;
  }
};

window.openAffiliateDetails = function(code, name) {
  const bizs = DB.businesses.filter(b => (b.referred_by_code || '').toUpperCase() === code.toUpperCase());
  
  if (!G('ov-affiliate-details')) {
    const html = `
      <div class="ov" id="ov-affiliate-details">
        <div class="modal" style="max-width: 450px; padding: 24px;">
          <div class="mhdr" style="border-bottom:1px solid var(--border); padding-bottom:14px; margin-bottom:14px;">
            <span class="mttl" id="ad-ttl" style="font-size:16px;"></span>
            <div class="xbtn" onclick="closeOv('ov-affiliate-details')">×</div>
          </div>
          <div id="ad-list" style="max-height:60vh; overflow-y:auto;"></div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', html);
  }

  G('ad-ttl').textContent = 'Referidos por ' + name;
  const listEl = G('ad-list');
  
  if (bizs.length === 0) {
    listEl.innerHTML = '<div style="text-align:center; padding:30px; color:var(--muted); font-size:13px;">Este vendedor aún no ha referido ningún negocio.</div>';
  } else {
    let lh = '';
    bizs.forEach(b => {
      const planStr = _admBizIsActive(b)
        ? '<span style="color:#22C55E; font-weight:600">Activo</span>'
        : (b.plan === 'trial' ? '<span style="color:#F59E0B">Prueba</span>' : '<span style="color:var(--muted)">Vencido</span>');

      const dateStr = b.join_date || b.joinDate || 'Sin fecha';
      lh += `
        <div style="padding:14px 0; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-weight:600; font-size:15px; color:var(--text);">${san(b.name)}</div>
            <div style="font-size:12px; color:var(--muted); margin-top:4px;">Se registró el ${dateStr}</div>
          </div>
          <div style="font-size:12px; background:var(--bg2); padding:4px 10px; border-radius:12px; border:1px solid var(--border);">
            ${planStr}
          </div>
        </div>
      `;
    });
    listEl.innerHTML = lh;
  }
  
  openOv('ov-affiliate-details');
};