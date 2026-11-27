# Sitio público

Sitio estático de catálogo y publicidad (Astro y TypeScript).

- `npm run sitio:dev`: desarrollo en 127.0.0.1.
- `npm run sitio:p1`: construye y verifica el resultado (enlaces, sin cookies ni rastreadores, `noindex`, catálogo completo, sin precios).
- El contenido sale de `src/contenido/` y los medios de `public/medios/`. Las fuentes y los recursos van empaquetados; el mapa de las sucursales solo se carga cuando la persona lo pide.
