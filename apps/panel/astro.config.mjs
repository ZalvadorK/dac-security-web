// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { leerRegistro } from '../../tools/nomenclatura/leer-registro.mjs';

// Panel 100 % estático: no hay servidor propio. Toda escritura va a las funciones por el mismo
// origen (reescrituras de Hosting en producción; proxy de Vite hacia el emulador en F2).
const registro = leerRegistro();
const tramo = `/${registro.yaltDestinos.tramoPuertas}`;
const proyectoDemo = 'demo-dac-local';

export default defineConfig({
  output: 'static',
  trailingSlash: 'ignore',
  // Astro 7 aplica por omisión reglas de espacios tipo JSX y borra los espacios entre elementos en
  // línea (migas, etiquetas, enlaces). `true` conserva el comportamiento sin pérdida de Astro 5.
  compressHTML: true,
  build: { format: 'directory', inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
  server: { host: '127.0.0.1', port: 4322 },
  vite: {
    // Tailwind trae su propia copia de Vite; el cast evita un falso error de tipos en `astro check`.
    plugins: [/** @type {any} */ (tailwindcss())],
    build: { assetsInlineLimit: 0 },
    resolve: {
      alias: {
        '@dac/nomenclatura': fileURLToPath(new URL('../../paquetes/nomenclatura/src/index.ts', import.meta.url)),
        '@dac/dominio': fileURLToPath(new URL('../../paquetes/dominio/src/index.ts', import.meta.url)),
      },
    },
    server: {
      proxy: {
        // /<tramo>/<puerta> → emulador de funciones (solo en desarrollo local)
        [tramo]: {
          target: 'http://127.0.0.1:5001',
          changeOrigin: true,
          rewrite: (ruta) => ruta.replace(tramo, `/${proyectoDemo}/us-central1`),
        },
      },
    },
  },
});
