---
name: ai-booking-web
description: Guía de diseño editorial, rebranding a AI Booking (AIB), SEO y arquitectura compartida para todas las páginas públicas de la web (index, tienda, nosotros, para-quien, privacidad, reembolsos, terminos).
---

# AI Booking — Web Pública Editorial

## 1. Identidad y Rebranding
- **Nombre oficial:** `AI Booking` (reemplaza a `Citas Pro` en toda la web pública).
- **Logotipo principal:** Marca `[AI] booking` en SVG vectorial limpio (caja redondeada fina para `AI` + tipografía geométrica/grotesk limpia para `booking`), adaptable a modo claro y oscuro.
- **Abreviación / Favicon / App Icon:** `AIB` en SVG nítido para `<link rel="icon">` y `og:image` al compartir enlaces.
- **Registro:** Documentar cada cambio realizado en `registro_cambios_aibooking.txt`.

## 2. Estética y Dirección Visual (Estilo editorial limpio, cero "look IA")
- **Referencia:** `whoiselijah.com` — minimalismo editorial, alto contraste legible, sin brillos/glows neón ni gradientes que opaquen la vista.
- **Paleta:** Superficies limpias (`#FFFFFF` / `#F7F7F5` / `#0E0E10` en acentos), tipografía nítida, espaciado generoso y tarjetas con bordes sutiles sin sombras exageradas.
- **Responsive:** Mobile-first real (sin desbordamientos horizontales, menú móvil limpio, grids adaptables de 1 -> 2 -> 3/4 columnas).

## 3. Consistencia Global (Header + Footer compartidos)
Todas las páginas públicas (`index.html`, `tienda.html`, `nosotros.html`, `para-quien.html`, `privacidad.html`, `reembolsos.html`, `terminos.html`) comparten exactamente el mismo:
- **Header:** Logo `[AI] booking`, navegación limpia y CTA discreto hacia `/app` (Iniciar sesión / Probar).
- **Footer:** Logo, descripción breve, enlaces legales (`Privacidad`, `Términos`, `Reembolsos`), páginas (`Nosotros`, `Para quién`, `Tienda`) y copyright `AI Booking`.

## 4. SEO, Metadatos y Recursos Visuales
- Actualizar `<title>`, `meta description`, `canonical`, `Open Graph` (`og:title`, `og:description`, `og:image`) y `Twitter Cards` en todas las páginas con **AI Booking**.
- Auditar imágenes existentes, generar/mejorar las necesarias con `image-generator` y optimizarlas en `WebP`.
