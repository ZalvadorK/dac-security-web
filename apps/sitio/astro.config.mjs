// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

// Sitio público 100 % estático (ADR-0002). No hay servidor, base de datos ni cookies.
// El prototipo se revisa solo en la red local del equipo (ADR-0008): `npm run lan`.
export default defineConfig({
  output: 'static',
  trailingSlash: 'ignore',
  // Astro 7 aplica por omisión reglas de espacios tipo JSX y borra los espacios entre elementos en
  // línea (migas, etiquetas, enlaces). `true` conserva el comportamiento sin pérdida de Astro 5.
  compressHTML: true,
  // Sin estilos ni scripts en línea: la política de seguridad del sitio no admite 'unsafe-inline'.
  build: { format: 'directory', inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
  vite: {
    // Tailwind trae su propia copia de Vite; el cast evita un falso error de tipos en `astro check`.
    plugins: [/** @type {any} */ (tailwindcss())],
    build: { assetsInlineLimit: 0 },
    // Mismos catálogos cerrados que el panel y las funciones (familias, necesidades, sucursales).
    resolve: {
      alias: { '@dac/dominio': fileURLToPath(new URL('../../paquetes/dominio/src/index.ts', import.meta.url)) },
    },
  },
});
