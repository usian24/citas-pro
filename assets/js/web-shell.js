'use strict';

/* ══════════════════════════════════════════════════
   WEB-SHELL.JS — Header y Footer compartido (Ai booking)
   Alineado al diseño navy/azul de la web principal para
   páginas legales e informativas (/privacidad, /terminos,
   /reembolsos, /nosotros, /para-quien).
   ══════════════════════════════════════════════════ */
(function () {
  function injectShellStyles() {
    if (document.getElementById('aib-boss-shell-css')) return;
    var s = document.createElement('style');
    s.id = 'aib-boss-shell-css';
    s.textContent = ''
      + '.aib-announce{background:#060b18;color:#9fd0ff;text-align:center;font-size:14px;font-weight:600;padding:max(10px,env(safe-area-inset-top)) 44px 11px;position:relative;font-family:"Poppins",system-ui,-apple-system,sans-serif}'
      + '.aib-announce a{text-decoration:underline;text-underline-offset:3px;color:#cfe6ff}'
      + '.aib-announce .x{position:absolute;right:16px;top:50%;transform:translateY(-50%);color:#fff;opacity:.5;font-size:18px;cursor:pointer;background:none;border:none;line-height:1}'
      + '.aib-header-wrap{position:sticky;top:0;z-index:50}'
      + '.aib-header{background:rgba(11,20,40,.92);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-bottom:1px solid rgba(255,255,255,.08);font-family:"Poppins",system-ui,-apple-system,sans-serif}'
      + '.aib-nav-wrap{max-width:1200px;margin:0 auto;padding:0 22px;display:flex;align-items:center;justify-content:space-between;height:72px}'
      + '.aib-logo-img{height:30px;width:auto;display:block;filter:drop-shadow(0 0 12px rgba(63,134,207,.35))}'
      + '.aib-nav{display:flex;align-items:center;gap:30px}'
      + '.aib-nav a{color:#dbe6f5;font-weight:600;font-size:15px;opacity:.9;text-decoration:none;text-transform:none!important;letter-spacing:normal!important}'
      + '.aib-nav a:hover{opacity:1;color:#8fc4ff}'
      + '.aib-header-actions{display:flex;align-items:center;gap:18px}'
      + '.aib-link-login{color:#fff;font-weight:600;font-size:15px;text-decoration:none;display:inline-flex;align-items:center;gap:7px;text-transform:none!important;letter-spacing:normal!important}'
      + '.aib-link-login:hover{color:#8fc4ff}'
      + '.aib-boss-btn{display:inline-flex;align-items:center;justify-content:center;text-align:center;gap:8px;font-weight:700;font-size:13.5px;line-height:1.15;white-space:nowrap;cursor:pointer;border:none;border-radius:999px;padding:9px 18px;background:#3f86cf;color:#fff;text-decoration:none;box-shadow:0 10px 26px -12px rgba(63,134,207,.42)}'
      + '.aib-boss-btn:hover{background:#2f6cab}'
      + '.aib-burger{display:none;flex-direction:column;gap:5px;background:none;border:none;cursor:pointer;padding:6px}'
      + '.aib-burger span{width:26px;height:2.5px;background:#fff;border-radius:2px;display:block}'
      + '.aib-mobile-drawer{display:none;position:fixed;inset:0;z-index:60;background:#080f22;padding:26px;overflow-y:auto;font-family:"Poppins",system-ui,-apple-system,sans-serif}'
      + '.aib-mobile-drawer.open{display:block}'
      + '.aib-mobile-drawer .top{display:flex;justify-content:space-between;align-items:center}'
      + '.aib-mobile-drawer .close{background:none;border:none;color:#fff;font-size:30px;cursor:pointer;line-height:1}'
      + '.aib-mobile-drawer nav{margin-top:40px;display:flex;flex-direction:column;gap:6px}'
      + '.aib-mobile-drawer nav a{color:#fff;font-size:22px;font-weight:700;padding:14px 0;border-bottom:1px solid rgba(255,255,255,.08);text-decoration:none}'
      + '.aib-footer{background:#080f22;color:#b9c6d9;padding:64px 0 30px;margin-top:70px;font-family:"Poppins",system-ui,-apple-system,sans-serif}'
      + '.aib-fwrap{max-width:1200px;margin:0 auto;padding:0 22px}'
      + '.aib-fgrid{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:30px}'
      + '.aib-fcol h4{color:#fff;font-size:15px;margin:0 0 16px;font-weight:800}'
      + '.aib-fcol a{display:block;color:#9fb0c9;font-size:14px;margin-bottom:10px;font-weight:500;text-decoration:none}'
      + '.aib-fcol a:hover{color:#8fc4ff}'
      + '.aib-fcol p{font-size:14px;color:#9fb0c9;max-width:260px;line-height:1.5;margin:0}'
      + '.aib-fbottom{border-top:1px solid rgba(255,255,255,.1);margin-top:40px;padding-top:22px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;font-size:13px;color:#7e8ea6}'
      + '@media(max-width:980px){.aib-nav,.aib-link-login{display:none!important}.aib-burger{display:flex!important}.aib-fgrid{grid-template-columns:1fr 1fr}}'
      + '@media(max-width:560px){.aib-fgrid{grid-template-columns:1fr}.aib-nav-wrap{height:64px;gap:8px}.aib-header-actions{gap:8px}.aib-logo-img{height:22px}.aib-boss-btn{padding:7px 13px;font-size:12.5px;line-height:1.1}}';
    document.head.appendChild(s);
  }

  function renderHeader() {
    var mount = document.getElementById('aib-header-mount');
    if (!mount) return;
    mount.innerHTML = ''
      + '<div class="aib-header-wrap">'
      + '  <div class="aib-announce" id="aib-announce">'
      + '    <a href="/#funciones">🎁 NUEVO: fideliza a tus clientes con la tarjeta de puntos digital integrada.</a>'
      + '    <button class="x" type="button" onclick="document.getElementById(\'aib-announce\').style.display=\'none\'" aria-label="Cerrar aviso">×</button>'
      + '  </div>'
      + '  <header class="aib-header">'
      + '    <div class="aib-nav-wrap">'
      + '      <a href="/" aria-label="Ai booking"><img src="/assets/img/wordmark_t.png" class="aib-logo-img" alt="Ai booking" /></a>'
      + '      <nav class="aib-nav" aria-label="Navegación principal">'
      + '        <a href="/#porque">Por qué Ai booking</a>'
      + '        <a href="/#funciones">Funcionalidades</a>'
      + '        <a href="/#negocios">Tipos de negocios</a>'
      + '        <a href="/#precios">Precios</a>'
      + '      </nav>'
      + '      <div class="aib-header-actions">'
      + '        <a href="/app?action=login" class="aib-link-login">👤 Iniciar sesión</a>'
      + '        <a href="/app?action=register" class="aib-boss-btn">Probar gratis</a>'
      + '        <button type="button" id="aib-menu-btn" class="aib-burger" aria-label="Menú"><span></span><span></span><span></span></button>'
      + '      </div>'
      + '    </div>'
      + '  </header>'
      + '</div>'
      + '<div class="aib-mobile-drawer" id="aib-mobile-drawer" aria-hidden="true">'
      + '  <div class="top">'
      + '    <img src="/assets/img/wordmark_t.png" class="aib-logo-img" alt="Ai booking" />'
      + '    <button type="button" id="aib-drawer-close" class="close" aria-label="Cerrar menú">×</button>'
      + '  </div>'
      + '  <nav>'
      + '    <a href="/#porque">Por qué Ai booking</a>'
      + '    <a href="/#funciones">Funcionalidades</a>'
      + '    <a href="/#negocios">Tipos de negocios</a>'
      + '    <a href="/#precios">Precios</a>'
      + '    <a href="/app?action=login">Iniciar sesión</a>'
      + '  </nav>'
      + '  <a href="/app?action=register" class="aib-boss-btn" style="margin-top:26px;width:100%;padding:14px 20px;font-size:16px">Probar gratis</a>'
      + '</div>';
  }

  function renderFooter() {
    var mount = document.getElementById('aib-footer-mount');
    if (!mount) return;
    mount.innerHTML = ''
      + '<footer class="aib-footer">'
      + '  <div class="aib-fwrap">'
      + '    <div class="aib-fgrid">'
      + '      <div class="aib-fcol">'
      + '        <img src="/assets/img/wordmark_t.png" class="aib-logo-img" alt="Ai booking" style="margin-bottom:14px" />'
      + '        <p>Tu agenda, más simple. La app de reservas, caja y mini-web hecha para barberías y salones.</p>'
      + '      </div>'
      + '      <div class="aib-fcol"><h4>Plataforma</h4><a href="/#funciones">Agenda y equipo</a><a href="/#funciones">Finanzas y caja</a><a href="/#precios">Planes y precios</a><a href="/app">Acceder al panel</a></div>'
      + '      <div class="aib-fcol"><h4>Negocios</h4><a href="/para-quien">Para quién es</a><a href="/#negocios">Barberías</a><a href="/#negocios">Peluquerías</a><a href="/#negocios">Estudios de uñas</a><a href="/#negocios">Spa y masajes</a></div>'
      + '      <div class="aib-fcol"><h4>Empresa y legal</h4><a href="/nosotros">Sobre nosotros</a><a href="/privacidad">Política de privacidad</a><a href="/terminos">Términos y condiciones</a><a href="/reembolsos">Política de reembolsos</a></div>'
      + '    </div>'
      + '    <div class="aib-fbottom"><span>© 2026 Ai booking · Todos los derechos reservados</span><div>📷 🎵 ▶️ in</div></div>'
      + '  </div>'
      + '</footer>';
  }

  function bindShellEvents() {
    var menuBtn = document.getElementById('aib-menu-btn');
    var closeBtn = document.getElementById('aib-drawer-close');
    var drawer = document.getElementById('aib-mobile-drawer');
    if (!menuBtn || !drawer) return;
    function setOpen(open) {
      drawer.classList.toggle('open', open);
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      document.body.style.overflow = open ? 'hidden' : '';
    }
    menuBtn.addEventListener('click', function () { setOpen(true); });
    if (closeBtn) closeBtn.addEventListener('click', function () { setOpen(false); });
    drawer.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
  }

  function boot() {
    try {
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
    } catch (e) { }
    injectShellStyles();
    renderHeader();
    renderFooter();
    bindShellEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
