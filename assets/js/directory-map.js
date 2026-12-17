'use strict';

/* ══════════════════════════════════════════════════
   DIRECTORY-MAP.JS — Mapa real tipo Google Maps / Booksy con Leaflet
   Pines tipo gota con foto circular de la barbería + etiqueta de ubicación
   Conectado a /api/public-directory (solo membresías vigentes)
   ══════════════════════════════════════════════════ */
(function () {
  var COUNTRIES = [
    { code: 'ALL', name: 'Todos los países', lat: 14, lng: -32, zoom: 2 },
    { code: 'ES',  name: 'España',           lat: 40.2, lng: -3.7, zoom: 6 },
    { code: 'PE',  name: 'Perú',             lat: -9.8, lng: -75.2, zoom: 6 },
    { code: 'MX',  name: 'México',           lat: 22.8, lng: -101.8, zoom: 5 },
    { code: 'CO',  name: 'Colombia',         lat: 4.8, lng: -74.1, zoom: 6 },
    { code: 'AR',  name: 'Argentina',        lat: -35.8, lng: -64.5, zoom: 5 },
    { code: 'CL',  name: 'Chile',            lat: -34.2, lng: -71.0, zoom: 5 },
    { code: 'EC',  name: 'Ecuador',          lat: -1.8, lng: -78.4, zoom: 7 },
    { code: 'US',  name: 'Estados Unidos',   lat: 38.5, lng: -97.0, zoom: 4 },
    { code: 'BR',  name: 'Brasil',           lat: -14.5, lng: -51.0, zoom: 4 },
    { code: 'FR',  name: 'Francia',          lat: 46.5, lng: 2.3, zoom: 6 },
    { code: 'DE',  name: 'Alemania',         lat: 51.1, lng: 10.4, zoom: 6 },
    { code: 'PL',  name: 'Polonia',          lat: 52.0, lng: 19.3, zoom: 6 },
    { code: 'PT',  name: 'Portugal',         lat: 39.6, lng: -8.1, zoom: 7 },
    { code: 'GB',  name: 'Reino Unido',      lat: 54.0, lng: -2.4, zoom: 6 },
    { code: 'IE',  name: 'Irlanda',          lat: 53.3, lng: -7.9, zoom: 7 },
    { code: 'ZA',  name: 'Sudáfrica',        lat: -29.0, lng: 24.5, zoom: 5 },
    { code: 'DO',  name: 'Rep. Dominicana',  lat: 18.8, lng: -70.2, zoom: 8 },
    { code: 'VE',  name: 'Venezuela',        lat: 7.5, lng: -66.2, zoom: 6 },
    { code: 'NL',  name: 'Países Bajos',     lat: 52.2, lng: 5.3, zoom: 7 }
  ];

  var state = {
    allBusinesses: [],
    countriesCount: {},
    selectedCountry: 'ALL',
    searchQuery: '',
    selectedBizId: null,
    loaded: false,
    error: ''
  };

  var map = null;
  var tileLayer = null;
  var markersLayer = null;
  var currentTileTheme = null;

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

  function formatNicePlace(b) {
    var cityRaw = String(b.city || '').trim();
    var cityFmt = cityRaw
      ? cityRaw.replace(/\S+/g, function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); })
      : '';
    var cName = countryLabel(b.country);
    return [cityFmt, cName].filter(Boolean).join(', ');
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

  function isDarkMode() {
    return document.documentElement.classList.contains('dark') || document.documentElement.getAttribute('data-theme') === 'dark';
  }

  function syncTileTheme() {
    if (!map || typeof window.L === 'undefined') return;
    if (tileLayer) return;

    tileLayer = window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
  }

  function flyToCountry(code) {
    if (!map) return;
    var c = COUNTRIES.find(function (x) { return x.code === code; }) || COUNTRIES[0];
    map.setView([c.lat, c.lng], c.zoom, { animate: true });
  }

  function flyToBusiness(biz) {
    if (!map || !biz) return;
    map.setView([parseFloat(biz.lat) || 0, parseFloat(biz.lng) || 0], 15, { animate: true });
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
          flyToCountry(code);
          renderAll();
        });
      });
    }
  }

  function renderMapPins(matches) {
    if (!map || !markersLayer || typeof window.L === 'undefined') return;
    markersLayer.clearLayers();

    matches.forEach(function (b) {
      var selected = state.selectedBizId === b.id;
      var thumb = safeImg(b.logo || b.cover);
      var nicePlace = formatNicePlace(b);
      var pinHtml = '<div class="aib-pin-anchor' + (selected ? ' is-selected' : '') + '">'
        + '  <div class="aib-pin-drop">'
        + '    <div class="aib-pin-drop-photo"><img src="' + esc(thumb) + '" alt="' + esc(b.name) + '"/></div>'
        + '  </div>'
        + '  <div class="aib-pin-tag">'
        + '    <div class="aib-pin-tag-name">' + esc(b.name) + '</div>'
        + (nicePlace ? '    <div class="aib-pin-tag-loc">' + esc(nicePlace) + '</div>' : '')
        + '  </div>'
        + '</div>';

      var icon = window.L.divIcon({
        className: 'aib-leaflet-pin-wrap',
        html: pinHtml,
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });

      var marker = window.L.marker([parseFloat(b.lat) || 0, parseFloat(b.lng) || 0], {
        icon: icon,
        zIndexOffset: selected ? 500 : 100
      });
      marker.on('click', function () {
        selectBusiness(b.id, true);
      });
      marker.addTo(markersLayer);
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
      var thumb = safeImg(b.logo || b.cover);
      var loc = formatNicePlace(b);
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
        + '<div style="font-size:15px;font-weight:700;color:var(--aib-ink);margin-bottom:6px">Selecciona un indicador en el mapa o de la lista</div>'
        + '<p style="margin:0;font-size:13.5px;color:var(--aib-muted);line-height:1.55">Al tocar cualquier barbería o estudio activo verás su foto principal, su ubicación, los días que opera y sus horarios disponibles.</p>'
        + '</div>';
      return;
    }

    var heroPhoto = safeImg(biz.cover || biz.logo);
    var nicePlace = formatNicePlace(biz);
    var fullLoc = [biz.addr, nicePlace].filter(Boolean).join(' · ');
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
      + (fullLoc ? '  <div class="dir-detail-loc">' + esc(fullLoc) + '</div>' : '')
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

  function selectBusiness(id, shouldFocusPin) {
    state.selectedBizId = id || null;
    var matches = getFilteredBusinesses();
    var target = matches.find(function (b) { return b.id === id; });
    if (shouldFocusPin && target) flyToBusiness(target);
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
      // Si todos los locales iniciales pertenecen a un solo país, centrar suavemente ahí
      if (state.allBusinesses.length > 0 && state.selectedCountry === 'ALL') {
        var uniqCountries = Array.from(new Set(state.allBusinesses.map(function (b) { return b.country; })));
        if (uniqCountries.length === 1) {
          flyToCountry(uniqCountries[0]);
        }
      }
    } catch (e) {
      state.loaded = true;
      state.error = 'Directorio disponible al conectar con el servidor.';
      renderAll();
    }
  }

  function initLeafletMap() {
    var container = document.getElementById('dir-leaflet-map');
    if (container && typeof window.L !== 'undefined' && !map) {
      map = window.L.map(container, {
        center: [-9.8, -75.2],
        zoom: 3,
        zoomControl: false,
        scrollWheelZoom: false
      });
      markersLayer = window.L.layerGroup().addTo(map);
      syncTileTheme();

      if (typeof MutationObserver === 'function') {
        var obs = new MutationObserver(syncTileTheme);
        obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
      }
    }

    var countrySelect = document.getElementById('dir-country-select');
    if (countrySelect) {
      countrySelect.addEventListener('change', function () {
        state.selectedCountry = countrySelect.value || 'ALL';
        state.selectedBizId = null;
        flyToCountry(state.selectedCountry);
        renderAll();
      });
    }

    var searchInput = document.getElementById('dir-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.searchQuery = searchInput.value || '';
        var matches = getFilteredBusinesses();
        if (state.searchQuery.trim() && matches.length > 0) {
          if (matches.length === 1) {
            flyToBusiness(matches[0]);
          } else {
            var firstC = matches[0].country;
            if (matches.every(function (m) { return m.country === firstC; })) {
              flyToCountry(firstC);
            }
          }
        } else if (!state.searchQuery.trim()) {
          flyToCountry(state.selectedCountry);
        }
        renderAll();
      });
    }

    var btnZoomIn = document.getElementById('dir-zoom-in');
    var btnZoomOut = document.getElementById('dir-zoom-out');
    var btnReset = document.getElementById('dir-zoom-reset');
    if (btnZoomIn) btnZoomIn.addEventListener('click', function () { if (map) map.zoomIn(); });
    if (btnZoomOut) btnZoomOut.addEventListener('click', function () { if (map) map.zoomOut(); });
    if (btnReset) btnReset.addEventListener('click', function () {
      state.selectedCountry = 'ALL';
      state.selectedBizId = null;
      if (searchInput) searchInput.value = '';
      state.searchQuery = '';
      flyToCountry('ALL');
      renderAll();
    });

    renderAll();
    loadDirectory();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLeafletMap);
  } else {
    initLeafletMap();
  }
})();
