#!/usr/bin/env node
/**
 * Empaqueta las funciones con esbuild en `lib/index.js`, incluyendo los paquetes compartidos del
 * repositorio (`@dac/nomenclatura`, `@dac/dominio`), que Firebase no subiría por separado.
 * Las dependencias de npm quedan externas y se instalan en el despliegue.
 *
 *   node construir.mjs            # lib/index.js
 *   node construir.mjs --pruebas  # .prueba/*.prueba.js para `node --test`
 */
import { build } from 'esbuild';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const AQUI = dirname(fileURLToPath(import.meta.url));
const PAQUETES = join(AQUI, '..', '..', 'paquetes');
const comun = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: false,
  legalComments: 'none',
  // Sin nombres internos en mensajes ni versiones en el paquete desplegado.
  minifySyntax: true,
  alias: {
    '@dac/nomenclatura': join(PAQUETES, 'nomenclatura/src/index.ts'),
    '@dac/dominio': join(PAQUETES, 'dominio/src/index.ts'),
  },
  external: ['firebase-admin', 'firebase-admin/*', 'firebase-functions', 'firebase-functions/*', 'sharp', '@google-cloud/firestore'],
  banner: { js: "import { createRequire as yaltRequerir } from 'node:module'; const require = yaltRequerir(import.meta.url);" },
  logLevel: 'warning',
};

if (process.argv.includes('--pruebas')) {
  const pruebas = readdirSync(join(AQUI, 'prueba')).filter((n) => n.endsWith('.prueba.ts'));
  await build({
    ...comun,
    entryPoints: pruebas.map((n) => join(AQUI, 'prueba', n)),
    outdir: join(AQUI, '.prueba'),
    outExtension: { '.js': '.mjs' },
  });
  console.log(`Pruebas empaquetadas: ${pruebas.length}`);
} else {
  await build({ ...comun, entryPoints: [join(AQUI, 'src/index.ts')], outfile: join(AQUI, 'lib/index.js') });
  console.log('Funciones empaquetadas en lib/index.js');
}
