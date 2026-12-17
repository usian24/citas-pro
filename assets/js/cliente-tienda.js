let paisNegocio = 'ES';

function moneda(n) {
  if (typeof window.formatMoney === 'function') {
    return window.formatMoney(n, paisNegocio);
  }
  return (parseFloat(n) || 0).toFixed(2) + ' €';
}

function _sEsc(str) {
  if (typeof san === 'function') return san(str);
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function _sSafeImg(url) {
  if (typeof sanitizeImageDataURL === 'function') return sanitizeImageDataURL(url);
  var u = String(url || '').trim();
  if (/^(https?:\/\/|\/assets\/)/i.test(u)) return u;
  return '';
}

const SHOP_SVG_ALL = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>';
const SHOP_SVG_BOX = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>';

let _shopLoadedFromApi = false;
let productosDB = [];
let categoryImages = {};
let carrito = [];
let currentCategory = 'all';
let maxRating = 1;
let toastTimeout;
let bizIdGlobal = '';
let bizWAPhone = '';
let _cardSlideTimer = null;
let _modalSlideTimer = null;

function syncShopThemeIcons() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const sun = document.getElementById('shop-icon-sun');
  const moon = document.getElementById('shop-icon-moon');
  if (sun && moon) {
    sun.style.display = isDark ? 'block' : 'none';
    moon.style.display = isDark ? 'none' : 'block';
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', isDark ? '#0D0F14' : '#FAFAF8');
}

function toggleShopTheme() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const next = isDark ? 'light' : 'dark';
  document.documentElement.classList.toggle('dark', next === 'dark');
  document.documentElement.setAttribute('data-theme', next);
  try {
    localStorage.setItem('aib_theme', next);
    localStorage.theme = next;
    localStorage.setItem('citaspro_theme', next);
    localStorage.setItem('citaspro_theme_v2', '1');
  } catch (e) {}
  syncShopThemeIcons();
}

function volverAlPortal() {
  if (window.history.length > 1 && document.referrer && document.referrer.indexOf(window.location.host) !== -1) {
    window.history.back();
    return;
  }
  if (bizIdGlobal) {
    window.location.href = '/app#b/' + encodeURIComponent(bizIdGlobal);
    return;
  }
  window.location.href = '/';
}

function getLikes() {
  try { return JSON.parse(localStorage.getItem('cp_likes') || '{}'); } catch { return {}; }
}
function setLike(prodId, val) {
  const l = getLikes(); l[prodId] = val;
  localStorage.setItem('cp_likes', JSON.stringify(l));
}

document.addEventListener('DOMContentLoaded', async () => {
  syncShopThemeIcons();
  if (typeof loadDB === 'function') window.DB = loadDB();

  const hash = window.location.hash;
  if (hash && hash.includes('#b/')) {
    bizIdGlobal = hash.split('#b/')[1].split('/')[0];
  } else if (window.DB?.currentBiz) {
    bizIdGlobal = window.DB.currentBiz;
  }
  localStorage.removeItem('cp_pais');
  if (bizIdGlobal) {
    await fetchTiendaPublica(bizIdGlobal);
  } else {
    document.getElementById('shop-title').textContent = 'Enlace inválido';
  }
});

function aplicarDatosNegocio(bizData) {
  if (!bizData) return;
  const bizName = (bizData.name || 'Tienda online').trim();
  document.getElementById('shop-title').textContent = bizName;
  document.title = bizName + ' · Tienda online';
  const footerOwner = document.getElementById('shop-footer-owner');
  if (footerOwner) {
    footerOwner.textContent = '© ' + new Date().getFullYear() + ' ' + bizName + ' · Pedidos y atención gestionados directamente por el comercio.';
  }
  const logoWrap = document.getElementById('shop-biz-logo');
  const logoUrl = _sSafeImg(bizData.logo || '');
  if (logoWrap && logoUrl) {
    logoWrap.innerHTML = `<img src="${_sEsc(logoUrl)}" alt="${_sEsc(bizName)}"/>`;
    logoWrap.style.display = 'block';
  }
  if (bizData.phone) bizWAPhone = String(bizData.phone).replace(/\D/g, '');
  if (bizData.country && window.PAIS_CONFIG && window.PAIS_CONFIG[bizData.country]) {
    paisNegocio = bizData.country;
    localStorage.setItem('cp_pais', bizData.country);
  }
  if (bizData.category_images && typeof bizData.category_images === 'object') {
    categoryImages = bizData.category_images;
  }
}

async function fetchTiendaPublica(bizId) {
  try {
    const res = await fetch('/api/public-shop?id=' + encodeURIComponent(bizId), { cache: 'no-store' });
    if (!res.ok) throw new Error('Tienda no encontrada');
    const payload = await res.json();
    aplicarDatosNegocio(payload.business);
    productosDB = (payload.products || []).filter(p => p.active !== false);
    maxRating = Math.max(1, ...productosDB.map(p => p.rating || 0));
    _shopLoadedFromApi = true;
    inicializarTienda();
    try {
      const targetProd = new URLSearchParams(window.location.search).get('prod');
      if (targetProd) {
        const match = productosDB.find(p => String(p.id) === String(targetProd));
        if (match) abrirModalProducto(match.id);
      }
    } catch (e) {}
  } catch (err) {
    console.error('Error tienda:', err);
    const biz = window.DB?.businesses?.find(b => b.id === bizId);
    aplicarDatosNegocio(biz);
    document.getElementById('catalogo-root').innerHTML =
      '<div class="empty-state">Error al cargar productos.</div>';
  }
}

window.parseFotos = function (imgData) {
  if (!imgData) return [];
  if (Array.isArray(imgData)) return imgData.map(_sSafeImg).filter(Boolean);
  try {
    const arr = JSON.parse(imgData);
    if (Array.isArray(arr)) return arr.map(_sSafeImg).filter(Boolean);
  } catch (e) {}
  const single = _sSafeImg(imgData);
  return single ? [single] : [];
};

function resolverFotosProducto(p) {
  const ownFotos = parseFotos(p && p.image).slice(0, 3);
  if (ownFotos.length > 0) return ownFotos;
  const catName = ((p && p.category) || 'General').trim();
  const catImg = _sSafeImg(categoryImages[catName] || '');
  return catImg ? [catImg] : [];
}

function resolverImagenCategoria(cat) {
  const explicit = _sSafeImg(categoryImages[cat] || '');
  if (explicit) return explicit;
  const match = productosDB.find(p => ((p.category || 'General').trim() === cat) && parseFotos(p.image).length > 0);
  return match ? parseFotos(match.image)[0] : '';
}

function inicializarTienda() {
  renderCategorias();
  renderCatalogo('all');
}

function renderCategorias() {
  const container = document.getElementById('client-cats');
  if (!container) return;
  const cats = [...new Set(productosDB.map(p => (p.category || '').trim()).filter(Boolean))].sort();

  const firstAnyImg = cats.map(resolverImagenCategoria).find(Boolean) || '';
  const todoVisual = firstAnyImg
    ? `<img src="${_sEsc(firstAnyImg)}" alt="Todo"/>`
    : SHOP_SVG_ALL;

  let html = `
    <div class="cat-pill-client ${currentCategory === 'all' ? 'active' : ''}" onclick="filtrarProductos('all')">
      <div class="cat-circle">${todoVisual}</div>
      <div class="cat-label">Todo</div>
    </div>`;

  cats.forEach(cat => {
    const catImg = resolverImagenCategoria(cat);
    const visual = catImg
      ? `<img src="${_sEsc(catImg)}" alt="${_sEsc(cat)}"/>`
      : SHOP_SVG_BOX;
    html += `
      <div class="cat-pill-client ${currentCategory === cat ? 'active' : ''}"
           onclick="filtrarProductos('${_sEsc(cat).replace(/'/g, "\\'")}')">
        <div class="cat-circle">${visual}</div>
        <div class="cat-label">${_sEsc(cat)}</div>
      </div>`;
  });
  container.innerHTML = html;
}

function filtrarProductos(catId) {
  currentCategory = catId;
  document.getElementById('shop-search-input').value = '';
  renderCategorias();
  renderCatalogo(catId);
}

let _shopSearchTimer = null;
function buscarProductos(termino) {
  if (_shopSearchTimer) clearTimeout(_shopSearchTimer);
  _shopSearchTimer = setTimeout(() => {
    _doBuscarProductos(termino);
  }, 180);
}

function _doBuscarProductos(termino) {
  const text = (termino || '').toLowerCase().trim();
  if (!text) { currentCategory = 'all'; renderCategorias(); renderCatalogo('all'); return; }
  currentCategory = '';
  renderCategorias();
  const filtrados = productosDB.filter(p => (p.name || '').toLowerCase().includes(text));
  const root = document.getElementById('catalogo-root');
  root.innerHTML = filtrados.length
    ? renderSeccion('Resultados', filtrados)
    : '<div class="empty-state">Sin resultados para esa búsqueda.</div>';
  iniciarRotacionProductos();
}

function renderCatalogo(catId) {
  const root = document.getElementById('catalogo-root');
  if (!root) return;
  if (catId === 'all') {
    const todos = [...productosDB];
    let html = renderSeccion('Catálogo', todos);
    const cats = [...new Set(todos.map(p => (p.category || '').trim()).filter(Boolean))].sort();
    cats.forEach(cat => {
      const prods = todos.filter(p => (p.category || '').trim() === cat);
      html += renderSeccion(cat, prods);
    });
    root.innerHTML = html || '<div class="empty-state">Sin productos publicados aún.</div>';
  } else {
    const prods = productosDB.filter(p => (p.category || '').trim() === catId);
    root.innerHTML = prods.length
      ? renderSeccion(catId, prods)
      : '<div class="empty-state">No hay productos en esta categoría.</div>';
  }
  iniciarRotacionProductos();
}

function renderSeccion(titulo, prods) {
  if (!prods.length) return '';
  const likes = getLikes();
  const ROWS = 3;
  const cols = [];
  for (let i = 0; i < prods.length; i += ROWS) cols.push(prods.slice(i, i + ROWS));
  const colsHtml = cols.map(col =>
    `<div class="tren-col">${col.map((p, idx) => renderCard(p, likes, idx)).join('')}</div>`
  ).join('');
  return `
    <section class="catalogo-seccion">
      <div class="catalogo-seccion-titulo">
        ${_sEsc(titulo)} <span class="cnt">${prods.length}</span>
      </div>
      <div class="tren-scroll">${colsHtml}</div>
    </section>`;
}

function iniciarRotacionProductos() {
  if (_cardSlideTimer) {
    clearInterval(_cardSlideTimer);
    _cardSlideTimer = null;
  }
  const sliders = Array.from(document.querySelectorAll('.p-img-slider-wrap[data-slides]'));
  if (!sliders.length) return;
  _cardSlideTimer = setInterval(() => {
    sliders.forEach(wrap => {
      const slides = wrap.querySelectorAll('.p-img-slide');
      const dots = wrap.querySelectorAll('.p-img-dot');
      if (slides.length < 2) return;
      let current = parseInt(wrap.dataset.slideIdx || '0', 10);
      if (isNaN(current)) current = 0;
      const next = (current + 1) % slides.length;
      slides[current].classList.remove('is-active');
      slides[next].classList.add('is-active');
      if (dots[current]) dots[current].classList.remove('is-active');
      if (dots[next]) dots[next].classList.add('is-active');
      wrap.dataset.slideIdx = String(next);
    });
  }, 3000);
}

function renderCard(p, likes, animIdx) {
  const liked = !!likes[p.id];
  const estrellas = calcularEstrellas(p.rating || 0);
  const precio = parseFloat(p.price) || 0;
  const descuento = parseFloat(p.discount_percent) || 0;
  const precioFinal = descuento > 0 ? precio * (1 - descuento / 100) : precio;
  const stock = p.stock != null ? parseInt(p.stock, 10) : null;
  const fotos = resolverFotosProducto(p);
  const catName = (p.category || 'General').trim();

  let stockHtml = '<div class="p-stock" aria-hidden="true"></div>';
  if (stock !== null) {
    if (stock <= 0) stockHtml = '<div class="p-stock out">Sin stock</div>';
    else if (stock <= 5) stockHtml = `<div class="p-stock low">Últimas ${stock} uds</div>`;
    else stockHtml = '<div class="p-stock ok">En stock</div>';
  }

  const precioHtml = descuento > 0
    ? `<div class="p-price-wrap">
         <span class="p-price-new discounted">${moneda(precioFinal)}</span>
         <span class="p-price-old">${moneda(precio)}</span>
       </div>`
    : `<div class="p-price-wrap">
         <span class="p-price-new">${moneda(precio)}</span>
       </div>`;

  const starsHtml = `
    <div class="p-stars">
      ${[1, 2, 3, 4, 5].map(i => `<span class="star${i <= estrellas ? ' on' : ''}">★</span>`).join('')}
      <span class="p-stars-count">${p.rating || 0}</span>
    </div>`;

  const badgeHtml = descuento > 0 ? `<div class="p-discount-badge">-${Math.round(descuento)}%</div>` : '';
  const btnDisabled = stock !== null && stock <= 0;

  let imgHtml = '';
  if (fotos.length > 1) {
    imgHtml = `
      <div class="p-img-slider-wrap" data-slides="${fotos.length}" data-slide-idx="0" onclick="abrirModalProducto('${_sEsc(p.id)}')">
        ${fotos.map((f, idx) => `
          <div class="p-img-slide${idx === 0 ? ' is-active' : ''}">
            <img src="${_sEsc(f)}" alt="${_sEsc(p.name)}" loading="lazy"/>
          </div>`).join('')}
        <div class="p-img-dots">
          ${fotos.map((_, idx) => `<span class="p-img-dot${idx === 0 ? ' is-active' : ''}"></span>`).join('')}
        </div>
      </div>`;
  } else if (fotos.length === 1) {
    imgHtml = `<img src="${_sEsc(fotos[0])}" alt="${_sEsc(p.name)}" class="p-single-photo" loading="lazy" onclick="abrirModalProducto('${_sEsc(p.id)}')" style="cursor:pointer;"/>`;
  } else {
    imgHtml = `<div class="p-img-placeholder" onclick="abrirModalProducto('${_sEsc(p.id)}')">${SHOP_SVG_BOX}</div>`;
  }

  return `
    <div class="p-card" style="animation-delay:${animIdx * 0.05}s">
      <div class="p-img-wrap">
        ${badgeHtml}
        <div class="p-like ${liked ? 'active' : ''}" onclick="toggleLike(this,'${_sEsc(p.id)}')" title="Me gusta">
          <svg width="13" height="13" viewBox="0 0 24 24"
               fill="${liked ? 'currentColor' : 'none'}" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
          </svg>
        </div>
        ${imgHtml}
      </div>
      <div class="p-info">
        <div class="p-tag">${_sEsc(catName)}</div>
        <div class="p-title">${_sEsc(p.name)}</div>
        ${starsHtml}
        ${stockHtml}
        ${precioHtml}
        <button class="p-add-btn" ${btnDisabled ? 'disabled' : ''} onclick="agregarAlCarrito('${_sEsc(p.id)}')">
          ${btnDisabled ? 'Sin stock' : 'Añadir'}
        </button>
      </div>
    </div>`;
}

function calcularEstrellas(rating) {
  if (!rating || maxRating === 0) return 0;
  return Math.round((rating / maxRating) * 5);
}

async function toggleLike(btn, prodId) {
  const likes = getLikes();
  const yaLike = !!likes[prodId];
  const svg = btn.querySelector('svg');
  const prod = productosDB.find(p => p.id === prodId);
  if (!prod) return;

  if (yaLike) {
    btn.classList.remove('active'); svg.setAttribute('fill', 'none');
    setLike(prodId, false);
    const newRating = Math.max(0, (prod.rating || 0) - 1);
    prod.rating = newRating;
    fetch('/api/public-shop-like', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product_id: prodId, delta: -1 }) }).catch(() => {});
  } else {
    btn.classList.add('active'); svg.setAttribute('fill', 'currentColor');
    setLike(prodId, true);
    const newRating = (prod.rating || 0) + 1;
    prod.rating = newRating;
    maxRating = Math.max(maxRating, newRating);
    btn.style.transform = 'scale(1.25)';
    setTimeout(() => btn.style.transform = 'scale(1)', 200);
    mostrarToast('Añadido a favoritos');
    fetch('/api/public-shop-like', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product_id: prodId, delta: 1 }) }).catch(() => {});
  }

  document.querySelectorAll('.p-card').forEach(card => {
    const likeBtn = card.querySelector('.p-like');
    if (!likeBtn) return;
    const pid = likeBtn.getAttribute('onclick')?.match(/'([^']+)'/)?.[1];
    if (!pid) return;
    const p = productosDB.find(x => x.id === pid);
    if (!p) return;
    const est = calcularEstrellas(p.rating || 0);
    card.querySelectorAll('.star').forEach((s, i) => s.classList.toggle('on', i < est));
    const countEl = card.querySelector('.p-stars-count');
    if (countEl) countEl.textContent = p.rating || 0;
  });
}

function precioFinalProducto(p) {
  const precio = parseFloat(p.price) || 0;
  const desc = parseFloat(p.discount_percent) || 0;
  return desc > 0 ? precio * (1 - desc / 100) : precio;
}

function agregarAlCarrito(id) {
  const prod = productosDB.find(p => p.id === id);
  if (!prod) return;
  if (prod.stock != null && prod.stock <= 0) { mostrarToast('Producto sin stock'); return; }

  const item = carrito.find(c => c.product.id === id);
  if (item) { item.cantidad++; }
  else { carrito.push({ product: prod, cantidad: 1 }); }

  actualizarBadgeCarrito();

  const btn = document.querySelector('.cart-float');
  if (btn) {
    btn.style.transform = 'scale(1.12)';
    setTimeout(() => btn.style.transform = 'scale(1)', 200);
  }
  mostrarToast(`Añadido: ${prod.name}`);
}

function cambiarCantidad(id, delta) {
  const item = carrito.find(c => c.product.id === id);
  if (!item) return;
  item.cantidad += delta;
  if (item.cantidad <= 0) carrito = carrito.filter(c => c.product.id !== id);
  actualizarBadgeCarrito();
  renderCartItems();
}

function eliminarDelCarrito(id) {
  carrito = carrito.filter(c => c.product.id !== id);
  actualizarBadgeCarrito();
  renderCartItems();
}

function vaciarCarrito() {
  carrito = [];
  actualizarBadgeCarrito();
  renderCartItems();
}

function actualizarBadgeCarrito() {
  const badge = document.getElementById('cart-count');
  if (!badge) return;
  const total = carrito.reduce((s, i) => s + i.cantidad, 0);
  badge.textContent = total;
  badge.style.display = total > 0 ? 'flex' : 'none';
}

function abrirCarrito() {
  document.getElementById('cart-overlay').classList.add('on');
  document.getElementById('cart-drawer').classList.add('on');
  document.body.style.overflow = 'hidden';
  renderCartItems();
}

function cerrarCarrito() {
  document.getElementById('cart-overlay').classList.remove('on');
  document.getElementById('cart-drawer').classList.remove('on');
  document.body.style.overflow = '';
}

function renderCartItems() {
  const listEl = document.getElementById('cart-items-list');
  const summaryEl = document.getElementById('cart-summary');
  const countEl = document.getElementById('cart-items-count');
  const footerEl = document.getElementById('cart-footer');

  const totalItems = carrito.reduce((s, i) => s + i.cantidad, 0);
  countEl.textContent = `${totalItems} item${totalItems !== 1 ? 's' : ''}`;

  if (!carrito.length) {
    listEl.innerHTML = `
      <div class="cart-empty">
        <div>${SHOP_SVG_BOX}</div>
        <p>Tu carrito está vacío.<br>Añade productos para empezar.</p>
      </div>`;
    summaryEl.innerHTML = '';
    footerEl.querySelector('.cart-btn-wa').style.display = 'none';
    footerEl.querySelector('.cart-btn-clear').style.display = 'none';
    return;
  }

  footerEl.querySelector('.cart-btn-wa').style.display = 'flex';
  footerEl.querySelector('.cart-btn-clear').style.display = 'block';

  listEl.innerHTML = carrito.map(item => {
    const p = item.product;
    const precio = parseFloat(p.price) || 0;
    const desc = parseFloat(p.discount_percent) || 0;
    const precioUnit = precioFinalProducto(p);
    const subtotal = precioUnit * item.cantidad;
    const fotos = resolverFotosProducto(p);
    const img = fotos[0] || '';
    const catName = (p.category || 'General').trim();

    const precioHtml = desc > 0
      ? `<span class="old">${moneda(precio)}</span>${moneda(precioUnit)}`
      : `${moneda(precioUnit)}`;

    return `
      <div class="cart-item">
        <div class="cart-item-img">
          ${img ? `<img src="${_sEsc(img)}" alt="${_sEsc(p.name)}" loading="lazy"/>` : ''}
        </div>
        <div class="cart-item-info">
          <div class="cart-item-cat">${_sEsc(catName)}</div>
          <div class="cart-item-name">${_sEsc(p.name)}</div>
          <div class="cart-item-price ${desc > 0 ? 'disc' : ''}">${precioHtml}</div>
          <div style="font-size:11px;color:var(--shop-ink-2);margin-top:2px;">
            Subtotal: <strong style="color:var(--shop-ink)">${moneda(subtotal)}</strong>
          </div>
        </div>
        <div class="cart-qty">
          <div class="cart-qty-btn minus" onclick="cambiarCantidad('${_sEsc(p.id)}',-1)">
            ${item.cantidad === 1 ? '×' : '−'}
          </div>
          <div class="cart-qty-num">${item.cantidad}</div>
          <div class="cart-qty-btn" onclick="cambiarCantidad('${_sEsc(p.id)}',1)">+</div>
        </div>
      </div>`;
  }).join('');

  let subtotalSinDesc = 0;
  let totalDescuento = 0;
  let totalFinal = 0;

  carrito.forEach(item => {
    const precio = parseFloat(item.product.price) || 0;
    const precioUnit = precioFinalProducto(item.product);
    subtotalSinDesc += precio * item.cantidad;
    totalDescuento += (precio - precioUnit) * item.cantidad;
    totalFinal += precioUnit * item.cantidad;
  });

  const hayDescuento = totalDescuento > 0;

  summaryEl.innerHTML = `
    <div class="cart-summary-row">
      <span>Subtotal (${totalItems} items)</span>
      <span>${moneda(subtotalSinDesc)}</span>
    </div>
    ${hayDescuento ? `
    <div class="cart-summary-row">
      <span class="discount-line">Descuentos aplicados</span>
      <span class="discount-line">-${moneda(totalDescuento)}</span>
    </div>` : ''}
    <div class="cart-summary-row total">
      <span>Total</span>
      <span>${moneda(totalFinal)}</span>
    </div>`;
}

function pedirPorWhatsApp() {
  if (!carrito.length) return;

  const nombreTienda = document.getElementById('shop-title').textContent;
  let totalFinal = 0;

  const lineas = carrito.map(item => {
    const precioUnit = precioFinalProducto(item.product);
    const subtotal = precioUnit * item.cantidad;
    totalFinal += subtotal;
    const desc = parseFloat(item.product.discount_percent) || 0;
    const descTxt = desc > 0 ? ` (-${Math.round(desc)}%)` : '';
    return `• ${item.product.name}${descTxt} x${item.cantidad} = ${moneda(subtotal)}`;
  }).join('\n');

  const mensaje = `Hola, me gustaría hacer el siguiente pedido en *${nombreTienda}*:\n\n${lineas}\n\n*Total: ${moneda(totalFinal)}*\n\n¿Está disponible?`;

  const phone = bizWAPhone || '34611200984';
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(mensaje)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

function mostrarAlertaCustom(titulo, mensaje, icono = 'Tienda') {
  document.getElementById('sa-icon').innerText = icono;
  document.getElementById('sa-title').innerText = titulo;
  document.getElementById('sa-msg').innerText = mensaje;
  document.getElementById('ov-shop-alert').classList.add('on');
}

function mostrarToast(msg) {
  const text = String(msg == null ? '' : msg).trim();
  const t = document.getElementById('toast-msg');
  if (!t || !text) return;
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimeout);
  const duration = Math.min(7000, Math.max(4000, 2400 + text.length * 50));
  toastTimeout = setTimeout(() => t.classList.remove('show'), duration);
}

(function initSwipeCarrito() {
  let startY = 0;
  const drawer = document.getElementById('cart-drawer');
  if (!drawer) return;
  drawer.addEventListener('touchstart', e => { startY = e.touches[0].clientY; }, { passive: true });
  drawer.addEventListener('touchend', e => {
    const diff = e.changedTouches[0].clientY - startY;
    if (diff > 80) cerrarCarrito();
  }, { passive: true });
})();

function abrirModalProducto(id) {
  const prod = productosDB.find(p => String(p.id) === String(id));
  if (!prod) return;

  cerrarModalProducto(null, true);
  const fotos = resolverFotosProducto(prod);

  let galeriaHtml = '';
  if (fotos.length > 1) {
    galeriaHtml = `
      <div class="pm-gallery">
        <div class="pm-gallery-track">
          ${fotos.map(f => `<div class="pm-gallery-item"><img src="${_sEsc(f)}" alt="${_sEsc(prod.name)}"></div>`).join('')}
        </div>
        <div class="pm-gallery-dots">
          ${fotos.map((_, i) => `<div class="pm-dot ${i === 0 ? 'active' : ''}"></div>`).join('')}
        </div>
      </div>`;
  } else if (fotos.length === 1) {
    galeriaHtml = `
      <div class="pm-gallery">
        <img src="${_sEsc(fotos[0])}" alt="${_sEsc(prod.name)}" class="pm-single-img">
      </div>`;
  } else {
    galeriaHtml = `
      <div class="pm-gallery" style="display:flex;align-items:center;justify-content:center;color:var(--shop-ink-2);opacity:0.55">
        ${SHOP_SVG_BOX}
      </div>`;
  }

  const precio = parseFloat(prod.price) || 0;
  const desc = parseFloat(prod.discount_percent) || 0;
  const precioFinal = desc > 0 ? precio * (1 - desc / 100) : precio;
  const precioHtml = desc > 0
    ? `<div class="pm-price-wrap"><div class="pm-price-old">${moneda(precio)}</div><div class="pm-price-new discounted">${moneda(precioFinal)}</div></div>`
    : `<div class="pm-price-wrap"><div class="pm-price-new">${moneda(precio)}</div></div>`;

  const btnDisabled = prod.stock != null && prod.stock <= 0;
  const likes = getLikes();
  const liked = !!likes[prod.id];
  const estrellas = calcularEstrellas(prod.rating || 0);

  const modalHtml = `
    <div class="prod-modal-overlay" id="prod-modal-overlay" onclick="cerrarModalProducto(event)">
      <div class="prod-modal-content" onclick="event.stopPropagation()">
        <button class="pm-close" onclick="cerrarModalProducto(null, true)">×</button>
        ${galeriaHtml}
        <div class="pm-info">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
            <div>
              <div class="pm-cat">${_sEsc((prod.category || 'General').trim())}</div>
              <h2 class="pm-title">${_sEsc(prod.name)}</h2>
              <div class="pm-stars">
                ${[1, 2, 3, 4, 5].map(i => `<span class="star${i <= estrellas ? ' on' : ''}">★</span>`).join('')}
                <span class="p-stars-count">${prod.rating || 0}</span>
              </div>
            </div>
            <div class="p-like ${liked ? 'active' : ''}" onclick="toggleLike(this,'${_sEsc(prod.id)}')" style="position:static; margin-top:4px; border-color:var(--shop-border);">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="${liked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
            </div>
          </div>
          ${precioHtml}
          ${prod.description ? `<p class="pm-desc">${_sEsc(prod.description)}</p>` : ''}
        </div>
        <div class="pm-footer">
          <button class="pm-add-btn" ${btnDisabled ? 'disabled' : ''} onclick="agregarAlCarritoDesdeModal('${_sEsc(prod.id)}')">
            ${btnDisabled ? 'Sin stock' : 'Añadir al carrito'}
          </button>
        </div>
      </div>
    </div>`;

  document.body.insertAdjacentHTML('beforeend', modalHtml);
  document.body.style.overflow = 'hidden';

  if (fotos.length > 1) {
    const track = document.querySelector('.pm-gallery-track');
    const dots = document.querySelectorAll('.pm-dot');
    let mIdx = 0;
    if (track) {
      track.addEventListener('scroll', () => {
        const w = track.clientWidth || 1;
        mIdx = Math.round(track.scrollLeft / w);
        dots.forEach((d, i) => d.classList.toggle('active', i === mIdx));
      }, { passive: true });
      track.addEventListener('touchstart', () => {
        if (_modalSlideTimer) { clearInterval(_modalSlideTimer); _modalSlideTimer = null; }
      }, { passive: true });
      _modalSlideTimer = setInterval(() => {
        if (!document.getElementById('prod-modal-overlay') || !track) return;
        mIdx = (mIdx + 1) % fotos.length;
        track.scrollTo({ left: mIdx * track.clientWidth, behavior: 'smooth' });
      }, 3000);
    }
  }
}

function cerrarModalProducto(event, force = false) {
  if (force || (event && event.target && event.target.id === 'prod-modal-overlay')) {
    if (_modalSlideTimer) {
      clearInterval(_modalSlideTimer);
      _modalSlideTimer = null;
    }
    const modal = document.getElementById('prod-modal-overlay');
    if (modal) {
      modal.remove();
      document.body.style.overflow = '';
    }
  }
}

function agregarAlCarritoDesdeModal(id) {
  agregarAlCarrito(id);
  cerrarModalProducto(null, true);
}
