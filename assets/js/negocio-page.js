'use strict';

(function () {
  var COUNTRIES_MAP = {
    ES: 'España', PE: 'Perú', MX: 'México', CO: 'Colombia', AR: 'Argentina',
    CL: 'Chile', EC: 'Ecuador', US: 'Estados Unidos', BR: 'Brasil', FR: 'Francia',
    DE: 'Alemania', PL: 'Polonia', PT: 'Portugal', GB: 'Reino Unido', IE: 'Irlanda',
    ZA: 'Sudáfrica', DO: 'Rep. Dominicana', VE: 'Venezuela', NL: 'Países Bajos'
  };

  var DAYS_ORDER_MON = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeImg(url, fallback) {
    var s = String(url || '').trim();
    if (/^(https?:\/\/|\/assets\/|data:image\/)/i.test(s)) return s;
    return fallback || '/assets/img/barber-hands.jpg';
  }

  function parseProductImages(rawImg, categoryImg) {
    if (!rawImg && categoryImg) return [safeImg(categoryImg)];
    var s = String(rawImg || '').trim();
    if (s.charAt(0) === '[') {
      try {
        var arr = JSON.parse(s);
        if (Array.isArray(arr)) {
          var valid = arr.filter(function (u) { return /^(https?:\/\/|\/assets\/|data:image\/)/i.test(String(u || '').trim()); });
          if (valid.length) return valid;
        }
      } catch (e) {}
    }
    if (/^(https?:\/\/|\/assets\/|data:image\/)/i.test(s)) return [s];
    if (categoryImg && /^(https?:\/\/|\/assets\/|data:image\/)/i.test(String(categoryImg))) return [categoryImg];
    return ['/assets/img/barber-hands.jpg'];
  }

  function getBizIdFromUrl() {
    var params = new URLSearchParams(window.location.search);
    var id = String(params.get('id') || '').trim();
    if (id) return id;
    var hash = String(window.location.hash || '');
    var m = hash.match(/#b\/([^/?]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  function capWords(s) {
    return String(s || '').trim().replace(/\S+/g, function (w) {
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    });
  }

  function formatLoc(biz) {
    var city = capWords(biz.city || '');
    var country = COUNTRIES_MAP[String(biz.country || '').toUpperCase()] || biz.country || '';
    return [city, country].filter(Boolean).join(', ');
  }

  function money(val, countryCode) {
    var num = parseFloat(val) || 0;
    if (typeof window.formatMoney === 'function') {
      return window.formatMoney(num, countryCode || 'ES');
    }
    return num.toFixed(2);
  }

  function safeSocialHref(raw, platform) {
    var val = String(raw || '').trim();
    if (!val) return '';
    if (/^https?:\/\//i.test(val)) return val;
    var clean = val.replace(/^@+/, '');
    if (platform === 'insta') return 'https://instagram.com/' + encodeURIComponent(clean);
    if (platform === 'tiktok') return 'https://tiktok.com/@' + encodeURIComponent(clean);
    if (platform === 'x') return 'https://x.com/' + encodeURIComponent(clean);
    if (platform === 'facebook') return 'https://facebook.com/' + encodeURIComponent(clean);
    return '';
  }

  function formatDayEntry(entry) {
    if (!entry || entry.open === false || entry.active === false || entry.closed === true) {
      return { open: false, text: 'Cerrado' };
    }
    var ranges = [];
    if (entry.from1 && entry.to1) {
      ranges.push(entry.from1 + ' – ' + entry.to1);
      if (entry.hasBreak !== false && entry.from2 && entry.to2) {
        ranges.push(entry.from2 + ' – ' + entry.to2);
      }
    }
    if (!ranges.length && entry.mStart && entry.mEnd) ranges.push(entry.mStart + ' – ' + entry.mEnd);
    if (!ranges.length && entry.tStart && entry.tEnd) ranges.push(entry.tStart + ' – ' + entry.tEnd);
    if (!ranges.length && typeof entry.open === 'string' && entry.close) ranges.push(entry.open + ' – ' + entry.close);
    if (!ranges.length && entry.start && entry.end) ranges.push(entry.start + ' – ' + entry.end);
    if (!ranges.length) return { open: true, text: 'Horario abierto' };
    return { open: true, text: ranges.join(' / ') };
  }

  async function apiGetJson(path) {
    var urls = [path];
    if (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') {
      if (window.location.port && window.location.port !== '3000') {
        urls.push('http://127.0.0.1:3000' + path);
      }
    }
    for (var i = 0; i < urls.length; i++) {
      try {
        var r = await fetch(urls[i], { cache: 'no-store' });
        if (r.ok) return await r.json();
        if (r.status === 404) return null;
      } catch (e) {}
    }
    throw new Error('No se pudo conectar con el servidor');
  }

  function initMap(biz, thumbUrl) {
    var mapEl = document.getElementById('neg-leaflet-map');
    if (!mapEl || typeof window.L === 'undefined') return;
    var lat = parseFloat(biz.lat);
    var lng = parseFloat(biz.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      lat = -9.9306;
      lng = -76.2422;
    }

    var map = window.L.map(mapEl, { zoomControl: true, scrollWheelZoom: false }).setView([lat, lng], 15);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    var pinHtml = '<div class="aib-pin-marker">'
      + '<div class="aib-pin-drop">'
      + '  <div class="aib-pin-drop-photo"><img src="' + esc(thumbUrl) + '" alt="' + esc(biz.name) + '"/></div>'
      + '</div>'
      + '</div>';

    var icon = window.L.divIcon({
      className: 'aib-leaflet-pin-wrap',
      html: pinHtml,
      iconSize: [46, 56],
      iconAnchor: [23, 52]
    });
    window.L.marker([lat, lng], { icon: icon }).addTo(map);
    setTimeout(function () { map.invalidateSize(); }, 250);
  }

  function setupLightbox() {
    var lb = document.getElementById('neg-lightbox');
    var slot = document.getElementById('neg-lightbox-slot');
    var lbClose = document.getElementById('neg-lightbox-close');
    if (!lb || !slot) return;

    function closeLb() {
      lb.classList.remove('on');
      slot.innerHTML = '';
    }
    if (lbClose) lbClose.addEventListener('click', closeLb);
    lb.addEventListener('click', function (e) {
      if (e.target === lb) closeLb();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && lb.classList.contains('on')) closeLb();
    });
    return function openLb(src) {
      var img = document.createElement('img');
      img.src = src;
      img.alt = 'Foto del local';
      slot.innerHTML = '';
      slot.appendChild(img);
      lb.classList.add('on');
    };
  }

  function collectUniqueServices(biz) {
    var list = [];
    var seen = {};
    function pushSvc(s) {
      if (!s || s.active === false) return;
      var name = String(s.name || '').trim();
      if (!name) return;
      var price = parseFloat(s.price) || 0;
      var dur = parseInt(s.dur || s.duration, 10) || 30;
      var key = name.toLowerCase() + '|' + price + '|' + dur;
      if (seen[key]) return;
      seen[key] = true;
      list.push({
        id: s.id || '',
        name: name,
        desc: String(s.desc || s.description || '').trim(),
        price: price,
        dur: dur
      });
    }
    (Array.isArray(biz.services) ? biz.services : []).forEach(pushSvc);
    (Array.isArray(biz.workers) ? biz.workers : []).forEach(function (w) {
      if (w && w.active !== false && Array.isArray(w.services)) {
        w.services.forEach(pushSvc);
      }
    });
    return list;
  }

  function normalizePhotos(rawPhotos) {
    var arr = rawPhotos;
    if (typeof arr === 'string') {
      try { arr = JSON.parse(arr); } catch (e) { arr = []; }
    }
    if (!Array.isArray(arr)) return [];
    return arr.map(function (p) {
      if (typeof p === 'string') return p.trim();
      if (p && typeof p === 'object') return String(p.url || p.src || '').trim();
      return '';
    }).filter(function (u) {
      return /^(https?:\/\/|\/assets\/|data:image\/)/i.test(u);
    });
  }

  function renderProfile(biz, shopData) {
    var loadingEl = document.getElementById('neg-loading');
    var contentEl = document.getElementById('neg-content');
    var openLightbox = setupLightbox();

    var locText = formatLoc(biz);
    var countryCode = String(biz.country || 'ES').toUpperCase();
    var coverUrl = safeImg(biz.cover || biz.logo);
    var logoUrl = safeImg(biz.logo || biz.cover);

    document.title = biz.name + ' | AI Booking';
    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', biz.name + (locText ? ' en ' + locText : '') + ' — Reserva online, consulta horarios y explora su catálogo en AI Booking.');
    }

    document.getElementById('neg-top-loc').textContent = locText || 'Local verificado';
    document.getElementById('neg-cover-img').src = coverUrl;
    document.getElementById('neg-cover-img').alt = biz.name + ' portada';
    document.getElementById('neg-logo-img').src = logoUrl;
    document.getElementById('neg-logo-img').alt = biz.name + ' logo';
    document.getElementById('neg-type-badge').textContent = biz.type || 'Barbería & Estudio';
    document.getElementById('neg-biz-name').textContent = biz.name || 'Negocio';

    var locParts = [];
    if (locText) locParts.push(locText);
    if (biz.addr) locParts.push(biz.addr);
    document.getElementById('neg-loc-line').textContent = locParts.join(' · ');

    var bioText = String(biz.desc || biz.desc_text || '').trim();
    if (bioText) {
      var bioEl = document.getElementById('neg-bio');
      bioEl.textContent = bioText;
      bioEl.style.display = 'block';
    }

    var bookUrl = '/app#b/' + encodeURIComponent(biz.id);
    var shopUrl = '/tienda.html#b/' + encodeURIComponent(biz.id);
    document.getElementById('neg-book-cta').href = bookUrl;

    // Schedule (horario): array indices 0..6 (Lunes..Domingo in citas_pro)
    var horarioArr = Array.isArray(biz.horario) ? biz.horario : [];
    var jsDay = new Date().getDay(); // 0=Dom, 1=Lun .. 6=Sab
    var todayMonIdx = jsDay === 0 ? 6 : jsDay - 1;
    var todayInfo = formatDayEntry(horarioArr[todayMonIdx]);
    var openBadge = document.getElementById('neg-open-badge');
    openBadge.textContent = todayInfo.open ? 'Hoy: ' + todayInfo.text : 'Hoy cerrado';
    openBadge.className = 'neg-badge ' + (todayInfo.open ? 'neg-badge-open' : 'neg-badge-closed');

    var hoursList = document.getElementById('neg-hours-list');
    hoursList.innerHTML = DAYS_ORDER_MON.map(function (dayName, idx) {
      var info = formatDayEntry(horarioArr[idx]);
      return '<div class="neg-hour-row' + (idx === todayMonIdx ? ' is-today' : '') + '">'
        + '<span class="neg-hour-day">' + esc(dayName) + '</span>'
        + '<span class="neg-hour-val">' + esc(info.text) + '</span>'
        + '</div>';
    }).join('');

    // Services
    var services = collectUniqueServices(biz);
    if (services.length > 0) {
      document.getElementById('neg-services-section').style.display = 'block';
      document.getElementById('neg-services-count').textContent = services.length + ' servicio' + (services.length === 1 ? '' : 's');
      document.getElementById('neg-services-list').innerHTML = services.map(function (s) {
        return '<div class="neg-srv-item">'
          + '<div class="neg-srv-info">'
          + '  <h3 class="neg-srv-name">' + esc(s.name) + '</h3>'
          + (s.desc ? '  <p class="neg-srv-desc">' + esc(s.desc) + '</p>' : '')
          + '  <div class="neg-srv-meta"><span>Duración: ' + esc(s.dur) + ' min</span></div>'
          + '</div>'
          + '<div class="neg-srv-right">'
          + '  <span class="neg-srv-price">' + esc(money(s.price, countryCode)) + '</span>'
          + '  <a class="neg-mini-btn" href="' + esc(bookUrl) + '">Reservar</a>'
          + '</div>'
          + '</div>';
      }).join('');
    }

    // Workers / Team
    var activeWorkers = (Array.isArray(biz.workers) ? biz.workers : []).filter(function (w) {
      return w && w.active !== false && w.name;
    });
    if (activeWorkers.length > 0) {
      document.getElementById('neg-workers-section').style.display = 'block';
      document.getElementById('neg-workers-count').textContent = activeWorkers.length + ' profesional' + (activeWorkers.length === 1 ? '' : 'es');
      document.getElementById('neg-workers-grid').innerHTML = activeWorkers.map(function (w) {
        var avatar = safeImg(w.photo || w.avatar || biz.logo);
        var wSvcs = Array.isArray(w.services) ? w.services.filter(function (s) { return s && s.active !== false; }).slice(0, 3) : [];
        return '<div class="neg-worker-card">'
          + '<img class="neg-worker-avatar" src="' + esc(avatar) + '" alt="' + esc(w.name) + '" loading="lazy"/>'
          + '<div class="neg-worker-body">'
          + '  <h3 class="neg-worker-name">' + esc(w.name) + '</h3>'
          + '  <p class="neg-worker-role">' + esc(w.spec || w.role || 'Especialista') + '</p>'
          + (wSvcs.length ? '<div class="neg-worker-tags">' + wSvcs.map(function (s) { return '<span class="neg-tag">' + esc(s.name) + '</span>'; }).join('') + '</div>' : '')
          + '</div>'
          + '</div>';
      }).join('');
    }

    // Shop Products
    var products = (shopData && Array.isArray(shopData.products) ? shopData.products : []).filter(function (p) {
      return p && p.active !== false && (parseInt(p.stock, 10) || 0) >= 0;
    });
    var catImgs = (shopData && shopData.business && shopData.business.category_images) ? shopData.business.category_images : {};
    if (products.length > 0) {
      var shopBtn = document.getElementById('neg-shop-cta');
      shopBtn.style.display = 'inline-flex';
      shopBtn.href = shopUrl;
      document.getElementById('neg-shop-head-link').href = shopUrl;
      document.getElementById('neg-products-section').style.display = 'block';
      document.getElementById('neg-products-grid').innerHTML = products.slice(0, 6).map(function (p) {
        var imgs = parseProductImages(p.image, catImgs[p.category]);
        var disc = parseFloat(p.discount_percent) || 0;
        var basePrice = parseFloat(p.price) || 0;
        var finalPrice = disc > 0 ? basePrice * (1 - disc / 100) : basePrice;
        var rating = parseFloat(p.rating);
        var prodHref = '/tienda.html?prod=' + encodeURIComponent(p.id) + '#b/' + encodeURIComponent(biz.id);
        return '<a class="neg-prod-card" href="' + esc(prodHref) + '">'
          + '<div class="neg-prod-thumb">'
          + '  <img src="' + esc(imgs[0]) + '" alt="' + esc(p.name) + '" loading="lazy"/>'
          + (disc > 0 ? '  <span class="neg-prod-disc">-' + Math.round(disc) + '%</span>' : '')
          + '</div>'
          + '<div class="neg-prod-body">'
          + (p.category ? '  <div class="neg-prod-cat">' + esc(p.category) + '</div>' : '')
          + '  <h3 class="neg-prod-name">' + esc(p.name) + '</h3>'
          + (!Number.isNaN(rating) && rating > 0 ? '  <div class="neg-prod-stars">★ <span>' + rating.toFixed(1) + '</span></div>' : '')
          + '  <div class="neg-prod-foot">'
          + '    <span class="neg-prod-price">' + esc(money(finalPrice, countryCode)) + '</span>'
          + (disc > 0 ? '    <span class="neg-prod-old">' + esc(money(basePrice, countryCode)) + '</span>' : '')
          + '  </div>'
          + '</div>'
          + '</a>';
      }).join('');
    }

    // Gallery
    var galleryPhotos = normalizePhotos(biz.photos);
    if (galleryPhotos.length > 0) {
      document.getElementById('neg-gallery-section').style.display = 'block';
      document.getElementById('neg-gallery-count').textContent = galleryPhotos.length + ' foto' + (galleryPhotos.length === 1 ? '' : 's');
      var gGrid = document.getElementById('neg-gallery-grid');
      gGrid.innerHTML = galleryPhotos.map(function (u, i) {
        return '<button type="button" class="neg-gallery-item" data-src="' + esc(u) + '" aria-label="Ampliar foto ' + (i + 1) + '">'
          + '<img src="' + esc(u) + '" alt="' + esc(biz.name) + ' foto ' + (i + 1) + '" loading="lazy"/>'
          + '</button>';
      }).join('');
      gGrid.querySelectorAll('.neg-gallery-item').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (openLightbox) openLightbox(btn.getAttribute('data-src'));
        });
      });
    }

    // Map Sidebar
    document.getElementById('neg-map-city').textContent = locText;
    document.getElementById('neg-map-addr').textContent = biz.addr || locText || 'Ubicación referencial de la ciudad';
    var gmapsQuery = [biz.name, biz.addr, biz.city, COUNTRIES_MAP[countryCode] || countryCode].filter(Boolean).join(', ');
    document.getElementById('neg-gmaps-link').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(gmapsQuery);

    // Contact & Social Links
    var contactLinks = [];
    if (biz.phone) {
      contactLinks.push({ label: 'Teléfono / WhatsApp', value: biz.phone, href: 'tel:' + String(biz.phone).replace(/\s+/g, '') });
    }
    var ig = safeSocialHref(biz.insta, 'insta');
    if (ig) contactLinks.push({ label: 'Instagram', value: biz.insta, href: ig, ext: true });
    var fb = safeSocialHref(biz.facebook, 'facebook');
    if (fb) contactLinks.push({ label: 'Facebook', value: biz.facebook, href: fb, ext: true });
    var tk = safeSocialHref(biz.tiktok, 'tiktok');
    if (tk) contactLinks.push({ label: 'TikTok', value: biz.tiktok, href: tk, ext: true });
    var xu = safeSocialHref(biz.x_url, 'x');
    if (xu) contactLinks.push({ label: 'X / Twitter', value: biz.x_url, href: xu, ext: true });

    if (contactLinks.length > 0) {
      document.getElementById('neg-contact-card').style.display = 'block';
      document.getElementById('neg-contact-list').innerHTML = contactLinks.map(function (c) {
        var target = c.ext ? ' target="_blank" rel="noopener noreferrer"' : '';
        return '<a class="neg-contact-item" href="' + esc(c.href) + '"' + target + '>'
          + '<span style="font-weight:600;color:var(--aib-ink-muted);">' + esc(c.label) + '</span>'
          + '<span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:60%;">' + esc(c.value) + '</span>'
          + '</a>';
      }).join('');
    }

    loadingEl.style.display = 'none';
    contentEl.style.display = 'block';
    initMap(biz, logoUrl);
  }

  function showError(msg) {
    var loadingEl = document.getElementById('neg-loading');
    var errEl = document.getElementById('neg-error');
    var msgEl = document.getElementById('neg-error-msg');
    if (loadingEl) loadingEl.style.display = 'none';
    if (msgEl && msg) msgEl.textContent = msg;
    if (errEl) errEl.style.display = 'block';
  }

  async function boot() {
    var bizId = getBizIdFromUrl();
    if (!bizId) {
      showError('Falta indicar el identificador del local en el enlace.');
      return;
    }
    try {
      var results = await Promise.all([
        apiGetJson('/api/get-biz?id=' + encodeURIComponent(bizId)),
        apiGetJson('/api/public-shop?id=' + encodeURIComponent(bizId)).catch(function () { return null; })
      ]);
      var biz = results[0];
      if (!biz || !biz.id) {
        showError('No encontramos un negocio con el identificador "' + bizId + '".');
        return;
      }
      renderProfile(biz, results[1]);
    } catch (e) {
      showError('No pudimos cargar la información en este momento. Intenta recargar la página.');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
