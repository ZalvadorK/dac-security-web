#!/usr/bin/env node
/**
 * Genera firebase.json desde el registro de nomenclatura (ADR-0009). firebase.json NO se edita a
 * mano: el vigía (R9) falla si difiere de lo que produce este programa.
 *
 *   node tools/plataforma/generar-firebase.mjs
 *
 * Qué fija aquí la seguridad (CR-0002, RS-01 a RS-04, RS-12, RS-13, RNF-10):
 *  - Dos sitios de Hosting: el público (estático) y el panel (subdominio propio).
 *  - El panel llama a las funciones por el MISMO ORIGEN mediante reescrituras: sin CORS y con
 *    `connect-src 'self'` para las funciones.
 *  - Cabeceras: CSP estricta sin `unsafe-inline`, HSTS, nosniff, sin marcos de terceros, sin
 *    cámara ni micrófono, el panel con `noindex` y sin caché.
 *  - Emuladores atados a 127.0.0.1 (F2 local, ADR-0008).
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerRegistro, RAIZ_REPO } from '../nomenclatura/leer-registro.mjs';

/** Recolector de Umami Cloud. Se confirma contra la documentación vigente en A5.1 (ADR-0005). */
const ZEMO_RECOLECTOR = 'https://cloud.umami.is';
/** Origen del mapa embebido, que solo se carga cuando el visitante lo pide (IE-03). */
const VELO_MAPA = 'https://www.google.com';

const cabecerasComunes = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
];

function cspPublica() {
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self' ${ZEMO_RECOLECTOR}`,
    `frame-src ${VELO_MAPA}`,
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

function cspPanel() {
  return [
    "default-src 'none'",
    "script-src 'self' https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/",
    "style-src 'self'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firebaseappcheck.googleapis.com https://content-firebaseappcheck.googleapis.com https://www.google.com/recaptcha/",
    'frame-src https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/',
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

export function generarFirebase(registro = leerRegistro()) {
  const destinos = registro.yaltDestinos;
  const puertas = Object.values(registro.quimPuertas);
  const programadas = new Set([registro.quimPuertas.reconstruccionDiaria, registro.quimPuertas.respaldoSemanal]);
  const llamables = puertas.filter((p) => !programadas.has(p));

  return {
    firestore: {
      rules: 'plataforma/reglas/firestore.rules',
      indexes: 'plataforma/reglas/firestore.indexes.json',
    },
    storage: { rules: 'plataforma/reglas/storage.rules' },
    functions: [
      {
        source: 'apps/funciones',
        runtime: 'nodejs22',
        predeploy: ['npm --prefix "$RESOURCE_DIR" run construir'],
        ignore: ['src', 'prueba', '.prueba', 'herramientas', 'node_modules', 'construir.mjs', 'tsconfig.json', '*.log', '.env.local', '.env.*.local'],
      },
    ],
    hosting: [
      {
        target: destinos.sitioPublico,
        public: 'apps/sitio/dist',
        cleanUrls: true,
        trailingSlash: false,
        ignore: ['**/.*'],
        headers: [
          { source: '**', headers: [...cabecerasComunes, { key: 'Content-Security-Policy', value: cspPublica() }] },
          { source: '**/*.@(js|css|woff2|webp|png|jpg|svg)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
        ],
      },
      {
        target: destinos.panel,
        public: 'apps/panel/dist',
        cleanUrls: true,
        trailingSlash: false,
        ignore: ['**/.*'],
        rewrites: [
          ...llamables.map((p) => ({
            source: `/${destinos.tramoPuertas}/${p}`,
            function: { functionId: p, region: 'us-central1' },
          })),
          { source: '**', destination: '/index.html' },
        ],
        headers: [
          {
            source: '**',
            headers: [
              ...cabecerasComunes,
              { key: 'Content-Security-Policy', value: cspPanel() },
              { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
              { key: 'Cache-Control', value: 'no-store' },
            ],
          },
        ],
      },
    ],
    emulators: {
      singleProjectMode: true,
      auth: { host: '127.0.0.1', port: 9099 },
      functions: { host: '127.0.0.1', port: 5001 },
      firestore: { host: '127.0.0.1', port: 8080 },
      storage: { host: '127.0.0.1', port: 9199 },
      hosting: { host: '127.0.0.1', port: 5000 },
      ui: { enabled: true, host: '127.0.0.1', port: 4000 },
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const salida = join(RAIZ_REPO, 'firebase.json');
  writeFileSync(salida, JSON.stringify(generarFirebase(), null, 2) + '\n');
  console.log('firebase.json generado desde el registro de nomenclatura.');
}
