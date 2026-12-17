'use strict';

/* ══════════════════════════════════════════════════
   DIRECTORY-MAP.JS — Mapa real tipo Google Maps / Booksy con Leaflet
   Pines tipo gota con foto circular + redirección a /negocio?id=<id>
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
    loaded: false,
    error: ''
  };

  var map = null;
  var tileLayer = null;
  var markersLayer = null;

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

  function businessUrl(bizId) {
    return '/negocio?id=' + encodeURIComponent(bizId);
  }

  function openBusinessPage(bizId) {
    if (!bizId) return;
    window.location.href = businessUrl(bizId);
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

  function syncTileLayer() {
    if (!map || typeof window.L === 'undefined' || tileLayer) return;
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
          flyToCountry(code);
          renderAll();
        });
      });
    }
  }

  function renderMapPins(matches) {
    var countEl = document.getElementById('dir-results-count');
    if (countEl) {
      if (!state.loaded) {
        countEl.textContent = 'Cargando locales activos...';
      } else if (state.error) {
        countEl.textContent = state.error;
      } else {
        var countryTxt = state.selectedCountry === 'ALL' ? 'todo el mundo' : countryLabel(state.selectedCountry);
        countEl.textContent = matches.length + ' local' + (matches.length === 1 ? '' : 'es') + ' activo' + (matches.length === 1 ? '' : 's') + ' en ' + countryTxt;
      }
    }

    if (!map || !markersLayer || typeof window.L === 'undefined') return;
    markersLayer.clearLayers();

    matches.forEach(function (b) {
      var thumb = safeImg(b.logo || b.cover);
      var nicePlace = formatNicePlace(b);
      var pinHtml = '<div class="aib-pin-anchor" title="Ver ficha de ' + esc(b.name) + '">'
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
        zIndexOffset: 200
      });
      marker.on('click', function () {
        openBusinessPage(b.id);
      });
      marker.addTo(markersLayer);
    });
  }

  function renderSearchDropdown(matches) {
    var dd = document.getElementById('dir-search-dropdown');
    var input = document.getElementById('dir-search-input');
    if (!dd || !input) return;

    var hasQuery = state.searchQuery.trim().length > 0;
    if (!hasQuery) {
      dd.classList.remove('on');
      dd.innerHTML = '';
      return;
    }

    if (!state.loaded) {
      dd.innerHTML = '<div class="dir-drop-empty">Cargando locales activos...</div>';
      dd.classList.add('on');
      return;
    }

    if (state.error) {
      dd.innerHTML = '<div class="dir-drop-empty">' + esc(state.error) + '</div>';
      dd.classList.add('on');
      return;
    }

    if (!matches.length) {
      dd.innerHTML = '<div class="dir-drop-empty">No encontramos locales con membresía activa que coincidan con tu búsqueda.</div>';
      dd.classList.add('on');
      return;
    }

    dd.innerHTML = matches.slice(0, 8).map(function (b) {
      var thumb = safeImg(b.logo || b.cover);
      var loc = formatNicePlace(b);
      return '<a class="dir-drop-item" href="' + esc(businessUrl(b.id)) + '" data-biz-id="' + esc(b.id) + '">'
        + '<img class="dir-drop-thumb" src="' + esc(thumb) + '" alt="' + esc(b.name) + '" loading="lazy"/>'
        + '<div class="dir-drop-meta">'
        + '  <div class="dir-drop-name">' + esc(b.name) + '</div>'
        + '  <div class="dir-drop-loc">' + esc(b.type || 'Barbería & Estudio') + (loc ? ' · ' + esc(loc) : '') + '</div>'
        + '</div>'
        + '<span class="dir-drop-go">Ver ficha →</span>'
        + '</a>';
    }).join('');
    dd.classList.add('on');
  }

  function renderAll() {
    var matches = getFilteredBusinesses();
    renderCountrySelectAndChips();
    renderMapPins(matches);
    renderSearchDropdown(matches);
  }

  async function fetchDirectoryPayload() {
    var endpoints = ['/api/public-directory'];
    if (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') {
      if (window.location.port && window.location.port !== '3000') {
        endpoints.push('http://127.0.0.1:3000/api/public-directory');
      }
    }
    for (var i = 0; i < endpoints.length; i++) {
      try {
        var res = await fetch(endpoints[i], { cache: 'no-store' });
        if (res.ok) return await res.json();
      } catch (err) {}
    }
    throw new Error('No se pudo conectar con /api/public-directory');
  }

  async function loadDirectory() {
    try {
      var payload = await fetchDirectoryPayload();
      state.allBusinesses = Array.isArray(payload.businesses) ? payload.businesses : [];
      state.countriesCount = (payload.countries && typeof payload.countries === 'object') ? payload.countries : {};
      state.loaded = true;
      state.error = '';
      renderAll();
      if (state.allBusinesses.length > 0 && state.selectedCountry === 'ALL') {
        var uniqCountries = Array.from(new Set(state.allBusinesses.map(function (b) { return b.country; })));
        if (uniqCountries.length === 1) {
          flyToCountry(uniqCountries[0]);
        }
      }
    } catch (e) {
      state.loaded = true;
      state.error = 'No se pudo conectar con /api/public-directory. Si estás en local, reinicia "node server.js".';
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
      syncTileLayer();
    }

    var countrySelect = document.getElementById('dir-country-select');
    if (countrySelect) {
      countrySelect.addEventListener('change', function () {
        state.selectedCountry = countrySelect.value || 'ALL';
        flyToCountry(state.selectedCountry);
        renderAll();
      });
    }

    var searchInput = document.getElementById('dir-search-input');
    var dropdown = document.getElementById('dir-search-dropdown');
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
      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          var matches = getFilteredBusinesses();
          if (state.searchQuery.trim() && matches.length > 0) {
            e.preventDefault();
            openBusinessPage(matches[0].id);
          }
        }
      });
      searchInput.addEventListener('focus', function () {
        if (state.searchQuery.trim()) renderSearchDropdown(getFilteredBusinesses());
      });
    }

    document.addEventListener('click', function (e) {
      if (!dropdown || !searchInput) return;
      if (dropdown.contains(e.target) || e.target === searchInput) return;
      dropdown.classList.remove('on');
    });

    var btnZoomIn = document.getElementById('dir-zoom-in');
    var btnZoomOut = document.getElementById('dir-zoom-out');
    var btnReset = document.getElementById('dir-zoom-reset');
    if (btnZoomIn) btnZoomIn.addEventListener('click', function () { if (map) map.zoomIn(); });
    if (btnZoomOut) btnZoomOut.addEventListener('click', function () { if (map) map.zoomOut(); });
    if (btnReset) btnReset.addEventListener('click', function () {
      state.selectedCountry = 'ALL';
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
