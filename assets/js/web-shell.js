'use strict';

/* ══════════════════════════════════════════════════
   WEB-SHELL.JS — Header, Footer, Tema y Menú Móvil
   Estilo whoiselijah.com: barra superior, header de 3 columnas
   (transparente sobre Hero en index, sólido al hacer scroll y
   en páginas internas), drawer móvil y footer alabastro.
   ══════════════════════════════════════════════════ */
(function () {
  var BRAND_SVG = '<svg class="aib-brand-svg" viewBox="0 0 232 52" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="AI Booking">'
    + '<rect x="2" y="4" width="60" height="44" rx="10" stroke="currentColor" stroke-width="3.2"/>'
    + '<path d="M15.8 36L23.1 16H27.4L34.7 36H30.3L28.7 31.3H21.7L20.1 36H15.8ZM22.8 27.9H27.6L25.2 20.6L22.8 27.9Z" fill="currentColor"/>'
    + '<rect x="38.2" y="16" width="4.3" height="20" rx="0.8" fill="currentColor"/>'
    + '<text x="72" y="36" fill="currentColor" font-family="Inter, Helvetica Neue, Arial, sans-serif" font-size="31" font-weight="800" letter-spacing="-1.1">booking</text>'
    + '</svg>';

  function getSavedTheme() {
    try {
      if (localStorage.getItem('aib_theme') === 'dark') return 'dark';
      if (localStorage.getItem('aib_theme') === 'light') return 'light';
      if (localStorage.theme === 'dark') return 'dark';
      if (localStorage.getItem('citaspro_theme_v2') && localStorage.getItem('citaspro_theme') === 'dark') return 'dark';
    } catch (e) {}
    return 'light';
  }

  function applyTheme(theme) {
    var isDark = theme === 'dark';
    var root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.setAttribute('data-theme', isDark ? 'dark' : 'light');
    try {
      localStorage.setItem('aib_theme', isDark ? 'dark' : 'light');
      localStorage.theme = isDark ? 'dark' : 'light';
      localStorage.setItem('citaspro_theme', isDark ? 'dark' : 'light');
      localStorage.setItem('citaspro_theme_v2', '1');
    } catch (e) {}
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#141413' : '#FFFFFF');

    var sun = document.getElementById('aib-sun-icon');
    var moon = document.getElementById('aib-moon-icon');
    if (sun && moon) {
      sun.style.display = isDark ? 'block' : 'none';
      moon.style.display = isDark ? 'none' : 'block';
    }
  }

  function currentPageKey() {
    var path = (window.location.pathname || '/').toLowerCase().replace(/\/+$/, '');
    if (!path || path === '/' || path.endsWith('/index') || path.endsWith('/index.html')) return 'index';
    if (path.endsWith('/para-quien') || path.endsWith('/para-quien.html')) return 'para-quien';
    if (path.endsWith('/nosotros') || path.endsWith('/nosotros.html')) return 'nosotros';
    if (path.endsWith('/negocio') || path.endsWith('/negocio.html')) return 'negocio';
    if (path.endsWith('/tienda') || path.endsWith('/tienda.html')) return 'tienda';
    if (path.endsWith('/privacidad') || path.endsWith('/privacidad.html')) return 'privacidad';
    if (path.endsWith('/reembolsos') || path.endsWith('/reembolsos.html')) return 'reembolsos';
    if (path.endsWith('/terminos') || path.endsWith('/terminos.html')) return 'terminos';
    return '';
  }

  function navItems() {
    var page = currentPageKey();
    var homePrefix = page === 'index' ? '' : '/';
    return [
      { key: 'para-quien', label: 'Para quién', href: '/para-quien' },
      { key: 'gestion', label: 'Sistema', href: homePrefix + '#gestion' },
      { key: 'precios', label: 'Precios', href: homePrefix + '#precios' },
      { key: 'nosotros', label: 'Nosotros', href: '/nosotros' }
    ];
  }

  function renderHeader() {
    var mount = document.getElementById('aib-header-mount');
    if (!mount) return;

    var page = currentPageKey();
    var isHome = page === 'index';
    var isTienda = page === 'tienda';

    var linksHtml = navItems().map(function (item) {
      var cls = item.key === page ? ' class="is-active"' : '';
      return '<a href="' + item.href + '"' + cls + '>' + item.label + '</a>';
    }).join('');

    var promoHtml = isTienda ? '' : (
      '<div class="aib-promo">'
      + '<span>AI BOOKING — 30 DÍAS GRATIS PARA TU NEGOCIO</span>'
      + '<a href="/app?action=register">Crear cuenta</a>'
      + '</div>'
    );

    var drawerLinks = [{ key: 'index', label: 'Inicio', href: '/' }].concat(navItems()).concat([
      { key: 'tienda', label: 'Tienda online', href: '/tienda' }
    ]).map(function (item) {
      return '<a href="' + item.href + '">' + item.label + '<span>→</span></a>';
    }).join('');

    var wrapClass = 'aib-header-wrap' + (isHome ? ' is-overlay' : '');

    mount.innerHTML = '<div id="aib-header-wrap" class="' + wrapClass + '">'
      + promoHtml
      + '<header class="aib-header">'
      + '  <div class="aib-container aib-header-inner">'
      + '    <nav class="aib-nav" aria-label="Navegación principal">' + linksHtml + '</nav>'
      + '    <a href="/" class="aib-brand" aria-label="AI Booking Inicio">' + BRAND_SVG + '</a>'
      + '    <div class="aib-header-actions">'
      + '      <button type="button" id="aib-lang-btn" class="aib-icon-btn lang-toggle notranslate" data-aib-lang-btn onclick="if(window.openAibLangMenu)window.openAibLangMenu(this,event)" aria-label="Idioma" style="width:auto;padding:0 10px;font-size:11.5px;font-weight:700;gap:5px">'
      + '        <span class="aib-lang-code">ES</span>'
      + '      </button>'
      + '      <button type="button" id="aib-theme-btn" class="aib-icon-btn" aria-label="Cambiar tema">'
      + '        <svg id="aib-sun-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>'
      + '        <svg id="aib-moon-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
      + '      </button>'
      + '      <a href="/app?action=login" class="aib-link-login">Entrar</a>'
      + '      <button type="button" id="aib-menu-btn" class="aib-icon-btn aib-burger" aria-label="Abrir menú" aria-expanded="false">'
      + '        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>'
      + '      </button>'
      + '    </div>'
      + '  </div>'
      + '</header>'
      + '</div>'
      + '<div id="aib-mobile-drawer" class="aib-mobile-drawer" aria-hidden="true">'
      + '  <div>'
      + '    <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:14px;border-bottom:1px solid var(--aib-border)">'
      + '      <span class="aib-brand">' + BRAND_SVG + '</span>'
      + '      <button type="button" id="aib-drawer-close" class="aib-icon-btn" aria-label="Cerrar menú">'
      + '        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
      + '      </button>'
      + '    </div>'
      + '    <div class="aib-mobile-links">' + drawerLinks + '</div>'
      + '  </div>'
      + '  <div style="display:flex;flex-direction:column;gap:10px">'
      + '    <a href="/app?action=register" class="aib-btn-primary" style="width:100%">Comenzar gratis 30 días</a>'
      + '    <a href="/app?action=login" class="aib-btn-secondary" style="width:100%">Iniciar sesión</a>'
      + '  </div>'
      + '</div>';
  }

  function renderFooter() {
    var mount = document.getElementById('aib-footer-mount');
    if (!mount) return;
    var page = currentPageKey();
    var homePrefix = page === 'index' ? '' : '/';

    mount.innerHTML = '<footer class="aib-footer">'
      + '<div class="aib-container">'
      + '  <div class="aib-footer-grid">'
      + '    <div class="aib-footer-col">'
      + '      <h4>Quiénes somos</h4>'
      + '      <div class="aib-footer-links">'
      + '        <a href="/nosotros">Sobre AI Booking</a>'
      + '        <a href="/para-quien">Barberías y Salones</a>'
      + '        <a href="/para-quien">Estudios de Uñas</a>'
      + '        <a href="/para-quien">Spas y Clínicas</a>'
      + '        <a href="/para-quien">Estudios de Tatuajes</a>'
      + '      </div>'
      + '    </div>'
      + '    <div class="aib-footer-col">'
      + '      <h4>Plataforma</h4>'
      + '      <div class="aib-footer-links">'
      + '        <a href="' + homePrefix + '#gestion">Agenda y Equipo</a>'
      + '        <a href="' + homePrefix + '#finanzas">Finanzas y Caja</a>'
      + '        <a href="' + homePrefix + '#precios">Planes y Precios</a>'
      + '        <a href="/tienda">Tienda de Negocios</a>'
      + '        <a href="/app">Acceder al Panel</a>'
      + '      </div>'
      + '    </div>'
      + '    <div class="aib-footer-col">'
      + '      <h4>Empieza en 2 minutos</h4>'
      + '      <p style="margin:0 0 18px;font-size:14px;color:var(--aib-ink-2);line-height:1.6">Prueba 30 días sin compromiso y transforma la agenda de tu local con tecnología hecha para oficio real.</p>'
      + '      <a href="/app?action=register" class="aib-btn-primary">Crear cuenta ahora →</a>'
      + '      <p style="margin:14px 0 0;font-size:11.5px;color:var(--aib-muted)">Al registrarte aceptas nuestra <a href="/privacidad" style="color:inherit;text-decoration:underline">Política de Privacidad</a> y <a href="/terminos" style="color:inherit;text-decoration:underline">Términos y Condiciones</a>.</p>'
      + '    </div>'
      + '  </div>'
      + '  <div class="aib-footer-brand-row">'
      + '    <a href="/" class="aib-brand" aria-label="AI Booking">' + BRAND_SVG + '</a>'
      + '  </div>'
      + '  <div class="aib-footer-bottom">'
      + '    <div class="aib-footer-legal-links">'
      + '      <a href="/terminos">Términos de Servicio</a>'
      + '      <a href="/privacidad">Política de Privacidad</a>'
      + '      <a href="/reembolsos">Política de Reembolso</a>'
      + '      <a href="mailto:soporte@citasproonline.com">Soporte</a>'
      + '    </div>'
      + '    <span>© 2026 AI Booking (AIB)</span>'
      + '  </div>'
      + '</div>'
      + '</footer>';
  }

  function bindShellEvents() {
    var themeBtn = document.getElementById('aib-theme-btn');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        var next = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
        applyTheme(next);
      });
    }

    var menuBtn = document.getElementById('aib-menu-btn');
    var closeBtn = document.getElementById('aib-drawer-close');
    var drawer = document.getElementById('aib-mobile-drawer');

    function setDrawer(open) {
      if (!drawer) return;
      drawer.classList.toggle('open', open);
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      document.body.style.overflow = open ? 'hidden' : '';
      if (menuBtn) menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', function () {
        setDrawer(!drawer.classList.contains('open'));
      });
      if (closeBtn) closeBtn.addEventListener('click', function () { setDrawer(false); });
      drawer.querySelectorAll('a').forEach(function (a) {
        a.addEventListener('click', function () { setDrawer(false); });
      });
    }

    var wrap = document.getElementById('aib-header-wrap');
    if (wrap) {
      var isOverlay = wrap.classList.contains('is-overlay');
      var lastY = window.scrollY || 0;
      var onScroll = function () {
        var y = window.scrollY || 0;
        if (isOverlay) {
          wrap.classList.toggle('is-scrolled', y > 40);
        }
        var drawerOpen = drawer && drawer.classList.contains('open');
        if (drawerOpen || y <= 36) {
          wrap.classList.remove('is-hidden');
        } else if (y > lastY + 4 && y > 64) {
          wrap.classList.add('is-hidden');
        } else if (y < lastY - 4) {
          wrap.classList.remove('is-hidden');
        }
        lastY = y;
      };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }
  }

  function loadI18nSelector() {
    if (window.openAibLangMenu) {
      if (window.syncLanguageToggles) window.syncLanguageToggles();
      return;
    }
    if (document.querySelector('script[data-aib-i18n="1"]')) return;
    var s = document.createElement('script');
    s.src = '/assets/js/i18n-selector.js?v=1';
    s.setAttribute('data-aib-i18n', '1');
    s.onload = function () { if (window.syncLanguageToggles) window.syncLanguageToggles(); };
    document.head.appendChild(s);
  }

  applyTheme(getSavedTheme());

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      renderHeader();
      renderFooter();
      bindShellEvents();
      applyTheme(getSavedTheme());
      loadI18nSelector();
    });
  } else {
    renderHeader();
    renderFooter();
    bindShellEvents();
    applyTheme(getSavedTheme());
    loadI18nSelector();
  }
})();
