'use strict';

/* ══════════════════════════════════════════════════
   DIRECTORY-MAP.JS — Mapa personalizado y buscador de negocios activos AI Booking
   Conectado a /api/public-directory (solo membresías vigentes)
   ══════════════════════════════════════════════════ */
(function () {
  var COUNTRIES = [
    { code: 'ALL', name: 'Todos los países', viewBox: '0 0 1000 500' },
    { code: 'ES',  name: 'España',           viewBox: '410 86 145 92' },
    { code: 'PE',  name: 'Perú',             viewBox: '215 215 150 115' },
    { code: 'MX',  name: 'México',           viewBox: '140 135 160 110' },
    { code: 'CO',  name: 'Colombia',         viewBox: '215 190 140 105' },
    { code: 'AR',  name: 'Argentina',        viewBox: '230 285 160 135' },
    { code: 'CL',  name: 'Chile',            viewBox: '220 275 150 135' },
    { code: 'EC',  name: 'Ecuador',          viewBox: '205 205 140 100' },
    { code: 'US',  name: 'Estados Unidos',   viewBox: '125 90 220 120' },
    { code: 'BR',  name: 'Brasil',           viewBox: '250 205 180 140' },
    { code: 'FR',  name: 'Francia',          viewBox: '425 74 140 90' },
    { code: 'DE',  name: 'Alemania',         viewBox: '445 64 140 90' },
    { code: 'PL',  name: 'Polonia',          viewBox: '470 62 140 90' },
    { code: 'PT',  name: 'Portugal',         viewBox: '405 90 135 88' },
    { code: 'GB',  name: 'Reino Unido',      viewBox: '420 60 135 88' },
    { code: 'IE',  name: 'Irlanda',          viewBox: '412 62 130 85' },
    { code: 'ZA',  name: 'Sudáfrica',        viewBox: '485 270 165 115' },
    { code: 'DO',  name: 'Rep. Dominicana',  viewBox: '220 155 130 88' },
    { code: 'VE',  name: 'Venezuela',        viewBox: '230 185 135 95' },
    { code: 'NL',  name: 'Países Bajos',     viewBox: '440 65 130 85' }
  ];

  // Regiones continentales en proyección equirectangular (1000 x 500)
  var CONTINENTS = [
    // América del Norte & Centroamérica
    'M 62 58 L 128 45 L 210 42 L 265 55 L 298 78 L 285 110 L 258 128 L 244 152 L 228 175 L 248 202 L 268 214 L 258 226 L 236 210 L 208 188 L 185 162 L 154 134 L 116 98 L 78 86 Z',
    // Caribe (Cuba / RD)
    'M 255 165 L 286 164 L 292 174 L 264 176 Z',
    // Groenlandia
    'M 328 24 L 395 22 L 412 48 L 368 68 L 332 54 Z',
    // América del Sur
    'M 272 222 L 322 222 L 368 242 L 402 272 L 392 315 L 352 365 L 322 418 L 304 452 L 288 446 L 282 396 L 264 335 L 248 274 L 256 238 Z',
    // Europa (incluye Iberia, Francia, Alemania, Polonia, Italia)
    'M 456 122 L 474 106 L 492 98 L 510 76 L 548 56 L 598 54 L 618 78 L 606 106 L 575 118 L 552 132 L 534 128 L 516 144 L 498 134 L 474 148 L 456 144 Z',
    // Reino Unido & Irlanda
    'M 452 84 L 468 82 L 472 104 L 456 106 Z M 436 92 L 448 92 L 448 106 L 436 106 Z',
    // África
    'M 458 162 L 522 158 L 578 170 L 616 205 L 635 232 L 602 288 L 584 345 L 556 382 L 530 374 L 514 316 L 495 270 L 452 246 L 438 205 Z',
    // Asia
    'M 596 58 L 718 46 L 842 54 L 912 78 L 892 122 L 856 146 L 844 185 L 814 218 L 784 242 L 750 226 L 718 248 L 682 214 L 638 212 L 608 175 L 586 136 Z',
    // Japón / Islas Asia Oriental
    'M 874 108 L 892 106 L 888 138 L 870 134 Z',
    // Oceanía / Australia
    'M 812 312 L 886 308 L 916 344 L 896 388 L 844 388 L 808 358 Z'
  ];

  var state = {
    allBusinesses: [],
    countriesCount: {},
    selectedCountry: 'ALL',
    searchQuery: '',
    selectedBizId: null,
    currentVB: [0, 0, 1000, 500],
    loaded: false,
    error: ''
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeImg(url) {
    var s = String(url || '').trim();
    if (/^(https?:\/\/|\/assets\/)/i.test(s)) return s;
    return '/assets/img/barber-hands.jpg';
  }

  function normText(str) {
    return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function countryLabel(code) {
    var c = COUNTRIES.find(function (x) { return x.code === code; });
    return c ? c.name : code;
  }

  function projectCoords(lat, lng) {
    var x = ((parseFloat(lng) || 0) + 180) / 360 * 1000;
    var y = (90 - (parseFloat(lat) || 0)) / 180 * 500;
    return { x: Math.max(8, Math.min(992, x)), y: Math.max(8, Math.min(492, y)) };
  }

  function parseHorarioRows(rawHorario) {
    var weekOrder = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    var arr = Array.isArray(rawHorario) ? rawHorario : [];
    if (!arr.length && rawHorario && typeof rawHorario === 'object') {
      var mapKeys = { lun: 'Lunes', mar: 'Martes', mie: 'Miércoles', jue: 'Jueves', vie: 'Viernes', sab: 'Sábado', dom: 'Domingo' };
      Object.keys(mapKeys).forEach(function (k) {
        var d = rawHorario[k];
        if (!d) return;
        var r0 = Array.isArray(d.ranges) && d.ranges[0] ? d.ranges[0] : {};
        arr.push({
          day: mapKeys[k],
          open: !!(d.open || d.on),
          from1: d.from1 || d.from || r0.open || '09:00',
          to1: d.to1 || d.to || r0.close || '20:00',
          hasBreak: !!d.hasBreak,
          from2: d.from2 || '',
          to2: d.to2 || ''
        });
      });
    }
    var byDay = {};
    arr.forEach(function (h) { if (h && h.day) byDay[h.day] = h; });
    return weekOrder.map(function (day) {
      var h = byDay[day];
      if (!h || !h.open) return { day: day, open: false, text: 'Cerrado' };
      var t = (h.from1 || h.from || '09:00') + ' – ' + (h.to1 || h.to || '20:00');
      if (h.hasBreak && h.from2 && h.to2) t += ' · ' + h.from2 + ' – ' + h.to2;
      return { day: day, open: true, text: t };
    });
  }

  function getFilteredBusinesses() {
    var q = normText(state.searchQuery);
    return state.allBusinesses.filter(function (b) {
      if (state.selectedCountry !== 'ALL' && b.country !== state.selectedCountry) return false;
      if (q) {
        var hay = normText((b.name || '') + ' ' + (b.city || '') + ' ' + (b.type || '') + ' ' + (b.addr || '') + ' ' + countryLabel(b.country));
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function setMapViewBox(vbStr) {
    var svg = document.getElementById('dir-svg-map');
    if (!svg) return;
    var parts = String(vbStr || '0 0 1000 500').split(/\s+/).map(Number);
    if (parts.length === 4 && parts.every(function (n) { return !isNaN(n); })) {
      state.currentVB = parts;
      svg.setAttribute('viewBox', parts.join(' '));
    }
  }

  function zoomMap(factor) {
    var vb = state.currentVB.slice();
    var cx = vb[0] + vb[2] / 2;
    var cy = vb[1] + vb[3] / 2;
    var nw = Math.max(85, Math.min(1000, vb[2] * factor));
    var nh = nw * 0.5;
    var nx = Math.max(0, Math.min(1000 - nw, cx - nw / 2));
    var ny = Math.max(0, Math.min(500 - nh, cy - nh / 2));
    setMapViewBox([Math.round(nx), Math.round(ny), Math.round(nw), Math.round(nh)].join(' '));
  }

  function focusCountry(code) {
    var c = COUNTRIES.find(function (x) { return x.code === code; });
    setMapViewBox(c ? c.viewBox : '0 0 1000 500');
  }

  function focusBusiness(biz) {
    if (!biz) return;
    var pt = projectCoords(biz.lat, biz.lng);
    var w = 150;
    var h = 75;
    var nx = Math.max(0, Math.min(1000 - w, pt.x - w / 2));
    var ny = Math.max(0, Math.min(500 - h, pt.y - h / 2));
    setMapViewBox([Math.round(nx), Math.round(ny), w, h].join(' '));
  }

  function renderCountrySelectAndChips() {
    var selectEl = document.getElementById('dir-country-select');
    var chipsEl = document.getElementById('dir-country-chips');
    var totalActive = state.allBusinesses.length;

    if (selectEl) {
      selectEl.innerHTML = COUNTRIES.map(function (c) {
        var count = c.code === 'ALL' ? totalActive : (state.countriesCount[c.code] || 0);
        var suffix = count > 0 ? ' (' + count + ')' : '';
        return '<option value="' + esc(c.code) + '"' + (state.selectedCountry === c.code ? ' selected' : '') + '>' + esc(c.name + suffix) + '</option>';
      }).join('');
    }

    if (chipsEl) {
      // Mostrar "Todos", países con negocios activos y países principales
      var featuredCodes = ['ALL'];
      Object.keys(state.countriesCount).sort(function (a, b) {
        return (state.countriesCount[b] || 0) - (state.countriesCount[a] || 0);
      }).forEach(function (c) {
        if (featuredCodes.indexOf(c) === -1) featuredCodes.push(c);
      });
      ['ES', 'PE', 'MX', 'CO', 'US', 'BR', 'FR', 'DE'].forEach(function (c) {
        if (featuredCodes.indexOf(c) === -1 && featuredCodes.length < 7) featuredCodes.push(c);
      });

      chipsEl.innerHTML = featuredCodes.map(function (code) {
        var count = code === 'ALL' ? totalActive : (state.countriesCount[code] || 0);
        var active = state.selectedCountry === code;
        return '<button type="button" class="dir-chip' + (active ? ' is-active' : '') + '" data-dir-country="' + esc(code) + '">'
          + '<span>' + esc(code === 'ALL' ? 'Todos' : countryLabel(code)) + '</span>'
          + (count > 0 ? '<span class="dir-chip-cnt">' + count + '</span>' : '')
          + '</button>';
      }).join('');

      chipsEl.querySelectorAll('.dir-chip').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var code = btn.getAttribute('data-dir-country') || 'ALL';
          state.selectedCountry = code;
          state.selectedBizId = null;
          focusCountry(code);
          renderAll();
        });
      });
    }
  }

  function renderMapPins(matches) {
    var layer = document.getElementById('dir-map-pins');
    if (!layer) return;
    var scaleFactor = Math.max(0.28, Math.min(1, state.currentVB[2] / 1000));
    var r = +(6.5 * scaleFactor).toFixed(2);
    var ringR = +(13 * scaleFactor).toFixed(2);
    var fontSize = +(11 * scaleFactor).toFixed(2);
    var sw = +(1.6 * scaleFactor).toFixed(2);

    layer.innerHTML = matches.map(function (b) {
      var pt = projectCoords(b.lat, b.lng);
      var selected = state.selectedBizId === b.id;
      return '<g class="dir-pin' + (selected ? ' is-selected' : '') + '" data-biz-id="' + esc(b.id) + '" style="cursor:pointer">'
        + (selected ? '<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="' + ringR + '" fill="rgba(37,99,235,0.25)"/>' : '')
        + '<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="' + (selected ? (r * 1.25).toFixed(2) : r) + '" fill="' + (selected ? '#2563EB' : '#111318') + '" stroke="#FFFFFF" stroke-width="' + sw + '"/>'
        + (selected ? '<text x="' + (pt.x + r * 1.6).toFixed(1) + '" y="' + (pt.y + fontSize * 0.35).toFixed(1) + '" font-size="' + fontSize + '" font-weight="700" class="dir-pin-label">' + esc(b.name) + '</text>' : '')
        + '</g>';
    }).join('');

    layer.querySelectorAll('.dir-pin').forEach(function (pin) {
      pin.addEventListener('click', function () {
        var id = pin.getAttribute('data-biz-id');
        selectBusiness(id, true);
      });
    });
  }

  function renderResultsList(matches) {
    var listEl = document.getElementById('dir-results-list');
    var countEl = document.getElementById('dir-results-count');
    if (!listEl) return;

    if (countEl) {
      var countryTxt = state.selectedCountry === 'ALL' ? 'todo el mundo' : countryLabel(state.selectedCountry);
      countEl.textContent = matches.length + ' local' + (matches.length === 1 ? '' : 'es') + ' activo' + (matches.length === 1 ? '' : 's') + ' en ' + countryTxt;
    }

    if (!state.loaded) {
      listEl.innerHTML = '<div class="dir-empty">Cargando locales activos con membresía vigente...</div>';
      return;
    }

    if (state.error) {
      listEl.innerHTML = '<div class="dir-empty">' + esc(state.error) + '</div>';
      return;
    }

    if (!matches.length) {
      listEl.innerHTML = '<div class="dir-empty">'
        + '<div style="font-weight:700;color:var(--aib-ink);margin-bottom:6px">Sin locales activos para esta búsqueda</div>'
        + '<div>Solo aparecen negocios con membresía activa vigente. ¿Tienes una barbería o estudio aquí? <a href="/app?action=register" style="color:var(--aib-blue);font-weight:700;text-decoration:underline">Activa tu prueba gratis</a>.</div>'
        + '</div>';
      return;
    }

    listEl.innerHTML = matches.map(function (b) {
      var selected = state.selectedBizId === b.id;
      var thumb = safeImg(b.cover || b.logo);
      var loc = [b.city, countryLabel(b.country)].filter(Boolean).join(', ');
      return '<button type="button" class="dir-biz-row' + (selected ? ' is-selected' : '') + '" data-biz-id="' + esc(b.id) + '">'
        + '<img class="dir-biz-thumb" src="' + esc(thumb) + '" alt="' + esc(b.name) + '" loading="lazy"/>'
        + '<div class="dir-biz-meta">'
        + '  <div class="dir-biz-title">' + esc(b.name) + '</div>'
        + '  <div class="dir-biz-sub">' + esc(b.type || 'Barbería & Estudio') + (loc ? ' · ' + esc(loc) : '') + '</div>'
        + '</div>'
        + '<span class="dir-active-tag">Activo</span>'
        + '</button>';
    }).join('');

    listEl.querySelectorAll('.dir-biz-row').forEach(function (row) {
      row.addEventListener('click', function () {
        selectBusiness(row.getAttribute('data-biz-id'), true);
      });
    });
  }

  function renderBusinessDetail(matches) {
    var box = document.getElementById('dir-detail-card');
    if (!box) return;

    var biz = matches.find(function (b) { return b.id === state.selectedBizId; }) || null;
    if (!biz) {
      box.innerHTML = '<div class="dir-detail-empty">'
        + '<div style="font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--aib-blue);margin-bottom:6px">Vista previa del local</div>'
        + '<div style="font-size:15px;font-weight:700;color:var(--aib-ink);margin-bottom:6px">Selecciona un negocio de la lista o del mapa</div>'
        + '<p style="margin:0;font-size:13.5px;color:var(--aib-muted);line-height:1.55">Al tocar una barbería o estudio activo verás su foto principal, los días que opera, sus horarios disponibles y el acceso directo a su mini-página web.</p>'
        + '</div>';
      return;
    }

    var heroPhoto = safeImg(biz.cover || biz.logo);
    var loc = [biz.addr, biz.city, countryLabel(biz.country)].filter(Boolean).join(', ');
    var rows = parseHorarioRows(biz.horario);
    var openDays = rows.filter(function (r) { return r.open; }).map(function (r) { return r.day.slice(0, 3); });
    var daysLine = openDays.length ? openDays.join(' · ') : 'Consultar horarios en el portal';

    box.innerHTML = '<div class="dir-detail-inner">'
      + '<div class="dir-detail-media">'
      + '  <img src="' + esc(heroPhoto) + '" alt="' + esc(biz.name) + '"/>'
      + '  <span class="dir-detail-badge">Membresía activa</span>'
      + '</div>'
      + '<div class="dir-detail-body">'
      + '  <div style="font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--aib-blue)">' + esc(biz.type || 'Barbería & Estudio') + '</div>'
      + '  <h3 class="dir-detail-name">' + esc(biz.name) + '</h3>'
      + (loc ? '  <div class="dir-detail-loc">' + esc(loc) + '</div>' : '')
      + '  <div class="dir-hours-title">Días de operación: <span>' + esc(daysLine) + '</span></div>'
      + '  <div class="dir-hours-grid">'
      +      rows.map(function (r) {
        return '<div class="dir-hour-item' + (r.open ? '' : ' is-closed') + '">'
          + '<span>' + esc(r.day) + '</span>'
          + '<strong>' + esc(r.text) + '</strong>'
          + '</div>';
      }).join('')
      + '  </div>'
      + '  <div class="dir-detail-actions">'
      + '    <a href="/app#b/' + encodeURIComponent(biz.id) + '" class="aib-btn-crystal-blue" style="flex:1;justify-content:center;text-align:center">Ver mini-web y reservar →</a>'
      + '  </div>'
      + '</div>'
      + '</div>';
  }

  function selectBusiness(id, shouldZoomPin) {
    state.selectedBizId = id || null;
    var matches = getFilteredBusinesses();
    var target = matches.find(function (b) { return b.id === id; });
    if (shouldZoomPin && target) focusBusiness(target);
    renderMapPins(matches);
    renderResultsList(matches);
    renderBusinessDetail(matches);
  }

  function renderAll() {
    var matches = getFilteredBusinesses();
    if (state.selectedBizId && !matches.some(function (b) { return b.id === state.selectedBizId; })) {
      state.selectedBizId = null;
    }
    renderCountrySelectAndChips();
    renderMapPins(matches);
    renderResultsList(matches);
    renderBusinessDetail(matches);
  }

  async function loadDirectory() {
    try {
      var res = await fetch('/api/public-directory', { cache: 'no-store' });
      if (!res.ok) throw new Error('No se pudo cargar el directorio');
      var payload = await res.json();
      state.allBusinesses = Array.isArray(payload.businesses) ? payload.businesses : [];
      state.countriesCount = (payload.countries && typeof payload.countries === 'object') ? payload.countries : {};
      state.loaded = true;
      renderAll();
    } catch (e) {
      state.loaded = true;
      state.error = 'Directorio disponible al conectar con el servidor.';
      renderAll();
    }
  }

  function initMapSvg() {
    var worldLayer = document.getElementById('dir-world-paths');
    if (worldLayer) {
      worldLayer.innerHTML = CONTINENTS.map(function (d) {
        return '<path d="' + d + '"/>';
      }).join('');
    }

    var countrySelect = document.getElementById('dir-country-select');
    if (countrySelect) {
      countrySelect.addEventListener('change', function () {
        state.selectedCountry = countrySelect.value || 'ALL';
        state.selectedBizId = null;
        focusCountry(state.selectedCountry);
        renderAll();
      });
    }

    var searchInput = document.getElementById('dir-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.searchQuery = searchInput.value || '';
        var matches = getFilteredBusinesses();
        // Si todas las coincidencias pertenecen a un país y se buscó texto, centrar el mapa rápido ahí
        if (state.searchQuery.trim() && matches.length > 0) {
          var firstCountry = matches[0].country;
          if (matches.length === 1) {
            focusBusiness(matches[0]);
          } else if (matches.every(function (m) { return m.country === firstCountry; })) {
            focusCountry(firstCountry);
          }
        } else if (!state.searchQuery.trim()) {
          focusCountry(state.selectedCountry);
        }
        renderAll();
      });
    }

    var btnZoomIn = document.getElementById('dir-zoom-in');
    var btnZoomOut = document.getElementById('dir-zoom-out');
    var btnReset = document.getElementById('dir-zoom-reset');
    if (btnZoomIn) btnZoomIn.addEventListener('click', function () { zoomMap(0.65); renderMapPins(getFilteredBusinesses()); });
    if (btnZoomOut) btnZoomOut.addEventListener('click', function () { zoomMap(1.5); renderMapPins(getFilteredBusinesses()); });
    if (btnReset) btnReset.addEventListener('click', function () {
      state.selectedCountry = 'ALL';
      state.selectedBizId = null;
      if (searchInput) searchInput.value = '';
      state.searchQuery = '';
      focusCountry('ALL');
      renderAll();
    });

    renderAll();
    loadDirectory();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMapSvg);
  } else {
    initMapSvg();
  }
})();
