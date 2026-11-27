#!/usr/bin/env node
/**
 * Centinela de seguridad del código (complemento del vigía de nomenclatura).
 * Busca patrones que abren superficie de ataque aunque el código «funcione». Falla con código 1.
 *
 *   node tools/seguridad/centinela.mjs
 *
 *   C1  marcado desde cadenas: innerHTML, outerHTML, insertAdjacentHTML, document.write, set:html
 *   C2  código desde cadenas: eval, new Function, setTimeout/setInterval con texto
 *   C3  SDK de Firestore o Storage en el navegador (P2: la base no tiene puerta pública)
 *   C4  atestación o CORS relajados en funciones (enforceAppCheck: false, cors: true/'*')
 *   C5  aleatoriedad débil (Math.random) en el panel o en las funciones
 *   C6  almacenamiento del navegador fuera de las comodidades registradas (pliqCofres)
 *   C7  recursos por http:// (sin TLS) fuera del entorno local
 *   C8  scripts o estilos en línea en Astro (is:inline), incompatibles con la CSP sin 'unsafe-inline'
 *   C9  console.* en funciones o panel (usar el registro estructurado; nada de datos en consola)
 *   C10 secretos con forma conocida en cualquier archivo del repositorio
 *   C11 enlaces target="_blank" sin rel="noopener"
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { RAIZ_REPO as RAIZ } from '../nomenclatura/leer-registro.mjs';

const SALTAR = new Set(['node_modules', 'dist', 'lib', '.astro', '.firebase', '.prueba', '.git', 'pdf']);
function archivos(dir, ext) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    if (SALTAR.has(n)) return [];
    const r = join(dir, n);
    return statSync(r).isDirectory() ? archivos(r, ext) : ext.test(n) ? [r] : [];
  });
}
const rel = (f) => relative(RAIZ, f).split(sep).join('/');
const linea = (t, i) => t.slice(0, i).split('\n').length;
const sinComentarios = (t) =>
  t.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/^\s*\/\/.*$/gm, (m) => ' '.repeat(m.length));

const hallazgos = [];
const reportar = (regla, f, t, i, detalle) => hallazgos.push(`  ${regla}  ${rel(f)}:${linea(t, i)}  ${detalle}`);

const CODIGO = /\.(ts|tsx|js|mjs|astro)$/;
for (const f of [...archivos(join(RAIZ, 'apps'), CODIGO), ...archivos(join(RAIZ, 'paquetes'), CODIGO)]) {
  const t = sinComentarios(readFileSync(f, 'utf8'));
  const r = rel(f);
  const enNavegador = r.startsWith('apps/panel/') || r.startsWith('apps/sitio/src/');
  const enFunciones = r.startsWith('apps/funciones/src/');

  for (const m of t.matchAll(/\.(innerHTML|outerHTML)\s*=|insertAdjacentHTML\(|document\.write\(|\bset:html\b|dangerouslySetInnerHTML/g))
    reportar('C1', f, t, m.index, `Marcado construido desde texto (${m[0].trim()}). Use textContent o el ayudante pliqCrear.`);
  for (const m of t.matchAll(/\beval\(|new\s+Function\(|set(?:Timeout|Interval)\(\s*['"`]/g))
    reportar('C2', f, t, m.index, `Código desde cadena (${m[0].trim()}).`);
  if (enNavegador)
    for (const m of t.matchAll(/from\s+['"]firebase\/(firestore|storage|database)(?:\/[\w-]+)?['"]/g))
      reportar('C3', f, t, m.index, `El navegador no importa el SDK de ${m[1]}: todo acceso pasa por las funciones (P2).`);
  if (enFunciones)
    for (const m of t.matchAll(/enforceAppCheck\s*:\s*false|consumeAppCheckToken\s*:\s*false|cors\s*:\s*(true|['"`]\*['"`])/g))
      reportar('C4', f, t, m.index, `Protección relajada (${m[0]}). Use quimOpcionesEscritura/quimOpcionesLectura.`);
  if (enFunciones || r.startsWith('apps/panel/'))
    for (const m of t.matchAll(/Math\.random\(/g)) reportar('C5', f, t, m.index, 'Aleatoriedad débil: use crypto.getRandomValues o node:crypto.');
  for (const m of t.matchAll(/\b(localStorage|sessionStorage)\.setItem\(\s*(?!pliqCofres\.)/g))
    reportar('C6', f, t, m.index, `${m[1]} con una clave fuera de pliqCofres (y nunca credenciales).`);
  if (!r.includes('/prueba/')) for (const m of t.matchAll(/['"`]http:\/\/(?!127\.0\.0\.1|localhost|www\.w3\.org)[^'"`\s]+/g))
    reportar('C7', f, t, m.index, `Recurso sin TLS: ${m[0].slice(1, 60)}`);
  for (const m of t.matchAll(/<(script|style)\b[^>]*\bis:inline\b/g))
    reportar('C8', f, t, m.index, `<${m[1]} is:inline> no cabe en la CSP sin 'unsafe-inline'.`);
  if (enFunciones || r.startsWith('apps/panel/src/'))
    for (const m of t.matchAll(/\bconsole\.(log|info|debug|dir|table)\(/g))
      reportar('C9', f, t, m.index, 'console.* en código desplegado: use logger (funciones) o nada (panel).');
  for (const m of t.matchAll(/<a\b(?=[^>]*target=["']_blank["'])(?![^>]*rel=["'][^"']*noopener)[^>]*>/g))
    reportar('C11', f, t, m.index, 'target="_blank" sin rel="noopener".');
}

// C10 · secretos con forma conocida en todo el repositorio (texto)
const SECRETOS = [
  [/AIza[0-9A-Za-z_-]{35}/, 'llave de API de Google'],
  [/-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/, 'llave privada'],
  [/"type"\s*:\s*"service_account"/, 'cuenta de servicio'],
  [/\bghp_[0-9A-Za-z]{36}\b/, 'token de GitHub'],
  [/\bsk_(?:live|test)_[0-9A-Za-z]{16,}/, 'llave de pagos'],
  [/6L[0-9A-Za-z_-]{38}/, 'llave de reCAPTCHA'],
];
for (const f of archivos(RAIZ, /\.(ts|js|mjs|astro|json|md|yaml|yml|env|txt|py|rules|sh)$|^\.env/)) {
  if (rel(f) === 'tools/seguridad/centinela.mjs' || /(^|\/)package-lock\.json$/.test(rel(f))) continue;
  const t = readFileSync(f, 'utf8');
  for (const [re, nombre] of SECRETOS) {
    const m = re.exec(t);
    if (m) reportar('C10', f, t, m.index, `Posible ${nombre} en el repositorio. Revócalo y muévelo a Secret Manager o a .env local.`);
  }
}

if (hallazgos.length) {
  console.log(`Centinela: ${hallazgos.length} hallazgo(s)\n${hallazgos.join('\n')}`);
  process.exit(1);
}
console.log('Centinela: sin hallazgos.');
