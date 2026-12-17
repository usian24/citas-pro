'use strict';

/* ══════════════════════════════════════════════════
   I18N-SELECTOR.JS — Selector global de idioma (12 variantes)
   Compatible con landing web, tienda pública, portal, negocio y trabajador.
   ══════════════════════════════════════════════════ */
(function () {
  if (window._aibI18nBooted) return;
  window._aibI18nBooted = true;

  var LOCALES = [
    { id: 'en-US', label: 'English (United States)',  gt: 'en', badge: 'EN' },
    { id: 'en-GB', label: 'English (United Kingdom)', gt: 'en', badge: 'EN' },
    { id: 'en-IE', label: 'English (Ireland)',        gt: 'en', badge: 'EN' },
    { id: 'fr-FR', label: 'French (France)',          gt: 'fr', badge: 'FR' },
    { id: 'pl-PL', label: 'Polish (Poland)',          gt: 'pl', badge: 'PL' },
    { id: 'es-ES', label: 'Spanish (Spain)',          gt: 'es', badge: 'ES' },
    { id: 'pt-BR', label: 'Portuguese (Brazil)',      gt: 'pt', badge: 'PT' },
    { id: 'es-US', label: 'Spanish (United States)',  gt: 'es', badge: 'ES' },
    { id: 'de-DE', label: 'German (Germany)',         gt: 'de', badge: 'DE' },
    { id: 'en-ZA', label: 'English (South Africa)',   gt: 'en', badge: 'EN' },
    { id: 'pt-PT', label: 'Portuguese (Portugal)',    gt: 'pt', badge: 'PT' },
    { id: 'es-MX', label: 'Spanish (Mexico)',         gt: 'es', badge: 'ES' }
  ];

  function injectStyles() {
    if (document.getElementById('aib-i18n-styles')) return;
    var st = document.createElement('style');
    st.id = 'aib-i18n-styles';
    st.textContent = ''
      + 'body { top: 0 !important; position: static !important; }\n'
      + '.goog-te-banner-frame, .goog-te-banner-frame.skiptranslate, .VIpgJd-ZVi9od-ORHb-OEVmcd, .VIpgJd-ZVi9od-aZ2wEe-wOHMyf, #goog-gt-tt, .goog-te-balloon-frame { display: none !important; visibility: hidden !important; height: 0 !important; }\n'
      + '#google_translate_element { position: fixed !important; left: -9999px !important; top: -9999px !important; width: 0 !important; height: 0 !important; overflow: hidden !important; pointer-events: none !important; }\n'
      + '#aib-lang-menu { position: fixed; z-index: 10050; width: 256px; max-width: calc(100vw - 24px); max-height: min(410px, calc(100dvh - 80px)); overflow-y: auto; padding: 6px; border-radius: 6px; background: #14171F; color: #F4F5F7; border: 1px solid rgba(255,255,255,0.14); box-shadow: 0 16px 40px rgba(0,0,0,0.42); display: none; font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; }\n'
      + 'html[data-theme="light"] #aib-lang-menu, html:not(.dark):not([data-theme="dark"]) #aib-lang-menu { background: #FFFFFF; color: #111318; border-color: rgba(17,24,39,0.14); box-shadow: 0 16px 40px rgba(0,0,0,0.14); }\n'
      + '#aib-lang-menu.on { display: block; }\n'
      + '.aib-lang-opt { width: 100%; text-align: left; background: none; border: none; color: inherit; font-family: inherit; font-size: 13.5px; font-weight: 500; padding: 9px 11px; border-radius: 5px; cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 10px; }\n'
      + '.aib-lang-opt:hover { background: rgba(127,127,127,0.12); }\n'
      + '.aib-lang-opt.is-active { font-weight: 700; color: #2563EB; background: rgba(37,99,235,0.10); }\n'
      + '.aib-lang-pill { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; font-weight: 700; letter-spacing: 0.04em; }\n';
    document.head.appendChild(st);
  }

  function getStoredLocale() {
    try {
      var loc = localStorage.getItem('aib_locale');
      if (loc && LOCALES.some(function (l) { return l.id === loc; })) return loc;
      var legacy = localStorage.getItem('citaspro_lang');
      if (legacy) {
        var found = LOCALES.find(function (l) { return l.gt === legacy; });
        if (found) return found.id;
      }
    } catch (e) {}
    return 'es-ES';
  }

  function findLocale(id) {
    return LOCALES.find(function (l) { return l.id === id; }) || LOCALES[5];
  }

  function setGoogleCookie(gtCode) {
    try {
      var val = gtCode === 'es' ? '' : '/es/' + gtCode;
      if (val) {
        document.cookie = 'googtrans=' + val + '; path=/';
      } else {
        document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        document.cookie = 'googtrans=/es/es; path=/';
      }
    } catch (e) {}
  }

  function applyGoogleTranslate(gtCode, tries) {
    var attempt = tries || 0;
    var selectField = document.querySelector('select.goog-te-combo');
    if (selectField) {
      if (selectField.value !== gtCode) {
        selectField.value = gtCode;
        selectField.dispatchEvent(new Event('change'));
      }
      return;
    }
    if (attempt < 16) {
      setTimeout(function () { applyGoogleTranslate(gtCode, attempt + 1); }, 350);
    }
  }

  function ensureMenu() {
    var menu = document.getElementById('aib-lang-menu');
    if (menu) return menu;
    menu = document.createElement('div');
    menu.id = 'aib-lang-menu';
    menu.className = 'notranslate';
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', 'Seleccionar idioma');
    document.body.appendChild(menu);

    document.addEventListener('click', function (e) {
      if (!menu.classList.contains('on')) return;
      if (menu.contains(e.target)) return;
      if (e.target.closest && e.target.closest('[data-aib-lang-btn], .lang-toggle')) return;
      menu.classList.remove('on');
    });
    window.addEventListener('resize', function () { menu.classList.remove('on'); }, { passive: true });
    return menu;
  }

  function renderMenuItems() {
    var menu = ensureMenu();
    var currentId = getStoredLocale();
    menu.innerHTML = LOCALES.map(function (loc) {
      var active = loc.id === currentId;
      return '<button type="button" class="aib-lang-opt' + (active ? ' is-active' : '') + '" data-locale="' + loc.id + '" role="option" aria-selected="' + (active ? 'true' : 'false') + '">'
        + '<span>' + loc.label + '</span>'
        + (active ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>' : '<span style="font-size:10px;opacity:.55">' + loc.badge + '</span>')
        + '</button>';
    }).join('');

    menu.querySelectorAll('.aib-lang-opt').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = btn.getAttribute('data-locale');
        menu.classList.remove('on');
        window.setAibLanguage(id);
      });
    });
  }

  window.syncLanguageToggles = function () {
    var loc = findLocale(getStoredLocale());
    document.documentElement.lang = loc.gt;

    document.querySelectorAll('[data-aib-lang-btn], .lang-toggle').forEach(function (el) {
      if (loc.gt !== 'es') el.classList.add('on');
      else el.classList.remove('on');
      if (el.tagName === 'BUTTON') {
        var spanCode = el.querySelector('.aib-lang-code');
        if (spanCode) spanCode.textContent = loc.badge;
        else el.textContent = loc.badge;
        el.setAttribute('title', loc.label);
        el.setAttribute('aria-label', 'Idioma: ' + loc.label);
      }
    });

    var bizLbl = document.getElementById('biz-lang-current');
    if (bizLbl) bizLbl.textContent = loc.label;
    var wkLbl = document.getElementById('wk-lang-current');
    if (wkLbl) wkLbl.textContent = loc.label;
  };

  window.setAibLanguage = function (localeId) {
    var loc = findLocale(localeId);
    try {
      localStorage.setItem('aib_locale', loc.id);
      localStorage.setItem('citaspro_lang', loc.gt);
    } catch (e) {}
    setGoogleCookie(loc.gt);
    window.syncLanguageToggles();
    applyGoogleTranslate(loc.gt, 0);
  };

  window.changeLanguage = function (codeOrLocale) {
    var match = LOCALES.find(function (l) { return l.id === codeOrLocale || l.gt === codeOrLocale; });
    window.setAibLanguage(match ? match.id : 'es-ES');
  };

  window.openAibLangMenu = function (anchorEl, ev) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    injectStyles();
    var menu = ensureMenu();
    var alreadyOpenForAnchor = menu.classList.contains('on') && menu._anchor === anchorEl;
    if (alreadyOpenForAnchor) {
      menu.classList.remove('on');
      return;
    }
    menu._anchor = anchorEl;
    renderMenuItems();
    menu.classList.add('on');

    if (anchorEl && anchorEl.getBoundingClientRect) {
      var rect = anchorEl.getBoundingClientRect();
      var menuW = Math.min(256, window.innerWidth - 24);
      var left = Math.min(window.innerWidth - menuW - 12, Math.max(12, rect.right - menuW));
      var spaceBelow = window.innerHeight - rect.bottom - 16;
      menu.style.left = left + 'px';
      if (spaceBelow >= 210 || spaceBelow >= rect.top) {
        menu.style.top = (rect.bottom + 8) + 'px';
        menu.style.bottom = 'auto';
      } else {
        menu.style.bottom = (window.innerHeight - rect.top + 8) + 'px';
        menu.style.top = 'auto';
      }
    }
  };

  window.toggleLanguage = function (el, ev) {
    window.openAibLangMenu(el, ev);
  };

  function bootGoogleTranslate() {
    injectStyles();
    if (!document.getElementById('google_translate_element')) {
      var div = document.createElement('div');
      div.id = 'google_translate_element';
      document.body.appendChild(div);
    }

    var saved = findLocale(getStoredLocale());
    if (saved.gt !== 'es') {
      setGoogleCookie(saved.gt);
    }

    window.googleTranslateElementInit = function () {
      try {
        new google.translate.TranslateElement(
          { pageLanguage: 'es', includedLanguages: 'es,en,fr,pt,de,pl', autoDisplay: false },
          'google_translate_element'
        );
        setTimeout(function () {
          var cur = findLocale(getStoredLocale());
          if (cur.gt !== 'es') applyGoogleTranslate(cur.gt, 0);
          window.syncLanguageToggles();
        }, 700);
      } catch (e) {}
    };

    if (!document.querySelector('script[data-aib-gt="1"]')) {
      var script = document.createElement('script');
      script.type = 'text/javascript';
      script.async = true;
      script.setAttribute('data-aib-gt', '1');
      script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      script.onerror = function () {};
      document.body.appendChild(script);
    }
    window.syncLanguageToggles();
  }

  window.AIB_LOCALES = LOCALES;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootGoogleTranslate);
  } else {
    bootGoogleTranslate();
  }
})();
