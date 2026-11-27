#!/usr/bin/env node
/**
 * Verificación automática del sitio construido (P1 y, desde el 12 nov, P2) sobre la carpeta `dist/`.
 * Cubre las partes de la lista «listo para evaluar» que se pueden comprobar sin abrir un navegador:
 *   - enlaces internos sin romper;
 *   - sin cookies, rastreadores ni solicitudes a otros sitios al cargar;
 *   - `noindex` mientras el sitio no se publique;
 *   - datos faltantes marcados como «por confirmar» / «por recibir»;
 *   - sin texto de relleno ni en inglés;
 *   - enlaces de llamada y WhatsApp con el número correcto.
 * Lo visual (anchos, contraste, tamaño de toques) se revisa con `npm run pantallas` o en persona.
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
if (!existsSync(dist)) {
  console.error('No existe dist/. Ejecute primero: npm run build');
  process.exit(1);
}

const fallos = [];
const avisos = [];
const falla = (m) => fallos.push(m);

function archivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    const r = join(dir, n);
    return statSync(r).isDirectory() ? archivos(r) : [r];
  });
}
const todos = archivos(dist);
const paginas = todos.filter((f) => f.endsWith('.html'));
const rutaPublica = (f) => '/' + relative(dist, f).split(sep).join('/');

// Rutas que existen en el sitio construido.
const existentes = new Set(todos.map(rutaPublica));
function resuelve(href) {
  const limpia = href.split('#')[0].split('?')[0];
  if (limpia === '' ) return true;
  const candidatos = [limpia, limpia.replace(/\/$/, '') + '/index.html', limpia + '.html'];
  return candidatos.some((c) => existentes.has(c));
}

const esperaTel = 'tel:2464665159';
const esperaWa = 'https://wa.me/522462328094';
let conTel = 0;
let conWa = 0;

for (const f of paginas) {
  const nombre = rutaPublica(f);
  const html = readFileSync(f, 'utf8');
  // El texto visible: sin <script>, <style> ni etiquetas.
  const sinScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const texto = sinScripts.replace(/<[^>]+>/g, ' ');

  // 1. Enlaces internos.
  for (const m of sinScripts.matchAll(/\shref="([^"]+)"/g)) {
    const href = m[1];
    if (/^(https?:|mailto:|tel:|#|data:)/.test(href)) continue;
    if (!href.startsWith('/')) {
      falla(`${nombre}: enlace relativo inesperado «${href}»`);
      continue;
    }
    if (!resuelve(href)) falla(`${nombre}: enlace roto «${href}»`);
  }

  // 2. Nada de recursos externos al cargar (scripts, estilos, imágenes, iframes en el HTML).
  for (const m of sinScripts.matchAll(/\s(?:src|srcset)="(https?:\/\/[^"]+)"/g)) falla(`${nombre}: recurso externo al cargar «${m[1]}»`);
  for (const m of sinScripts.matchAll(/<link[^>]+href="(https?:\/\/[^"]+)"/g)) {
    if (!/rel="(?:canonical|alternate)"/.test(m[0])) falla(`${nombre}: hoja o recurso externo «${m[1]}»`);
  }
  if (/<iframe/i.test(sinScripts)) falla(`${nombre}: hay un iframe en el HTML inicial (el mapa debe cargar solo al hacer clic)`);

  // 3. Sin cookies ni rastreadores.
  if (/document\.cookie|set-cookie|localStorage|sessionStorage/i.test(html)) falla(`${nombre}: usa cookies o almacenamiento del navegador`);
  if (/google-analytics|googletagmanager|gtag\(|fbq\(|facebook\.net|hotjar|clarity\.ms|umami/i.test(html)) falla(`${nombre}: contiene un rastreador`);

  // 4. noindex mientras no se publique.
  if (!/<meta name="robots" content="noindex/.test(html)) falla(`${nombre}: falta noindex`);

  // 5. Idioma y metadatos.
  if (!/<html lang="es-MX"/.test(html)) falla(`${nombre}: falta lang="es-MX"`);
  if (!/<title>[^<]{5,}<\/title>/.test(html)) falla(`${nombre}: título vacío`);
  if (!/<meta name="description" content="[^"]{20,}"/.test(html)) falla(`${nombre}: falta descripción`);
  const h1 = (sinScripts.match(/<h1[\s>]/g) ?? []).length;
  if (h1 !== 1) falla(`${nombre}: debe tener exactamente un h1 (tiene ${h1})`);

  // 6. Sin relleno ni inglés típico de plantilla.
  if (/lorem|ipsum|dolor sit|todo:|fixme|\[object Object\]/i.test(texto) || /\b(NaN|undefined|null)\b/.test(texto)) falla(`${nombre}: texto de relleno o error de plantilla`);
  if (/\b(Read more|Learn more|Click here|Submit|Contact us|Home page|Welcome)\b/.test(texto)) falla(`${nombre}: texto en inglés`);

  // 7. Enlaces de contacto.
  for (const m of sinScripts.matchAll(/href="(tel:[^"]+)"/g)) {
    conTel++;
    if (m[1] !== esperaTel) falla(`${nombre}: teléfono distinto «${m[1]}»`);
  }
  for (const m of sinScripts.matchAll(/href="(https:\/\/wa\.me\/[^"?]+)/g)) {
    conWa++;
    if (m[1] !== esperaWa) falla(`${nombre}: número de WhatsApp distinto «${m[1]}»`);
  }

  // 8. Imágenes con texto alternativo.
  for (const m of sinScripts.matchAll(/<img\b[^>]*>/g)) {
    if (!/\salt="/.test(m[0])) falla(`${nombre}: imagen sin alt`);
  }
}

// Reglas del conjunto.
const inicio = readFileSync(join(dist, 'index.html'), 'utf8');
const sucursales = readFileSync(join(dist, 'sucursales/index.html'), 'utf8');
if (!/por confirmar/i.test(sucursales)) falla('sucursales: el horario debe decir «por confirmar»');
if (!/por recibir/i.test(inicio)) falla('inicio: las fotografías faltantes deben decir «por recibir»');
if (!existentes.has('/404.html')) falla('falta la página 404');
if (conTel === 0) falla('ninguna página tiene enlace de llamada');
if (conWa === 0) falla('ninguna página tiene enlace de WhatsApp');

// P2 · catálogo real (S4.2.1 a S4.2.3).
const fichas = JSON.parse(readFileSync(new URL('../src/contenido/ficha.json', import.meta.url), 'utf8'));
const paquetes = JSON.parse(readFileSync(new URL('../src/contenido/paquete.json', import.meta.url), 'utf8'));
if (fichas.length + paquetes.length < 90) falla(`el catálogo tiene ${fichas.length} productos y ${paquetes.length} paquetes: la meta firmada es al menos 90 (RF-07, AMB-02)`);
const paginasFicha = paginas.filter((p) => /^\/catalogo\/[^/]+\/index\.html$/.test(rutaPublica(p)));
if (paginasFicha.length !== fichas.length) falla(`hay ${fichas.length} fichas publicadas y ${paginasFicha.length} páginas de producto`);
const paginasPaquete = paginas.filter((p) => /^\/paquetes\/[^/]+\/index\.html$/.test(rutaPublica(p)));
if (paginasPaquete.length !== paquetes.length) falla(`hay ${paquetes.length} paquetes publicados y ${paginasPaquete.length} páginas de paquete`);
for (const f of fichas) {
  if (!f.foto) falla(`la ficha ${f.modelo} no tiene fotografía`);
  else if (!existentes.has(`/medios/${f.foto}.webp`)) falla(`falta la fotografía de ${f.modelo} en /medios`);
  if (!/^DAC-[A-Z]{2}-\d{3}$/.test(f.modelo)) falla(`la ficha «${f.nombre}» no usa la clave del sitio (DAC-XX-000)`);
}
for (const f of paginasFicha) {
  const html = readFileSync(f, 'utf8');
  if (!/wa\.me\/522462328094\?text=/.test(html)) falla(`${rutaPublica(f)}: falta el WhatsApp con mensaje prellenado (RF-15)`);
  if (!/href="tel:2464665159"/.test(html)) falla(`${rutaPublica(f)}: falta el botón de llamada (RF-17)`);
}
for (const f of paginas) {
  const html = readFileSync(f, 'utf8');
  const texto = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, ' ');
  // La clave del catálogo impreso nunca se publica (claves-del-sitio.md).
  if (/DAC-1211\d{3,6}|DAC-1212\d{3,6}/.test(html)) falla(`${rutaPublica(f)}: muestra una clave del catálogo impreso`);
  // Sin precios: la cotización es personal (CR-0003).
  if (/\$\s?\d|costo de referencia|MXN/i.test(texto)) falla(`${rutaPublica(f)}: muestra un precio o costo`);
  // No se afirma ninguna certificación sin constancia vigente.
  if (/\bALAS\b|Asociación Latinoamericana de Seguridad/.test(texto)) falla(`${rutaPublica(f)}: menciona la certificación ALAS, que no está vigente`);
}
// Artículos: una página por artículo publicado (rutas únicas).
const articulos = JSON.parse(readFileSync(new URL('../src/contenido/articulo.json', import.meta.url), 'utf8'));
const paginasArticulo = paginas.filter((p) => /^\/articulos\/[^/]+\/index\.html$/.test(rutaPublica(p)));
if (paginasArticulo.length !== articulos.length) falla(`hay ${articulos.length} artículos publicados y ${paginasArticulo.length} páginas de artículo`);

// Sin código ni estilo en línea (la CSP no lleva 'unsafe-inline').
for (const f of paginas) {
  const html = readFileSync(f, 'utf8');
  if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html.replace(/<script[^>]*type="application\/ld\+json"[^>]*>/gi, ''))) falla(`${rutaPublica(f)}: tiene un script en línea`);
  if (/<style[\s>]/i.test(html)) falla(`${rutaPublica(f)}: tiene una hoja de estilo en línea`);
  if (/\sstyle="/i.test(html)) falla(`${rutaPublica(f)}: tiene un atributo style`);
  if (/\son[a-z]+="/i.test(html)) falla(`${rutaPublica(f)}: tiene un manejador de evento en línea`);
}

// Los scripts del navegador no traen el número de WhatsApp escrito a mano: lo toman de la página.
for (const f of todos.filter((x) => x.endsWith('.js'))) {
  const js = readFileSync(f, 'utf8');
  for (const m of js.matchAll(/wa\.me\/(\d+)/g)) if (`https://wa.me/${m[1]}` !== esperaWa) falla(`${rutaPublica(f)}: número de WhatsApp distinto «${m[1]}»`);
  if (/wa\.me\/\d/.test(js)) avisos.push(`${rutaPublica(f)}: el script trae un número de WhatsApp escrito; debe tomarlo de data-base`);
}

for (const ruta of ['/paquetes/index.html', '/guias/index.html', '/que-necesito/index.html', '/promociones/index.html', '/articulos/index.html']) {
  if (!existentes.has(ruta)) falla(`falta la página ${ruta}`);
}

console.log(`Páginas revisadas: ${paginas.length}`);
console.log(`Fichas de producto: ${fichas.length} · paquetes: ${paquetes.length} · total para la meta de 90: ${fichas.length + paquetes.length}`);
for (const a of avisos) console.log('Aviso:', a);
if (fallos.length) {
  console.error(`\n${fallos.length} problema(s):`);
  for (const m of fallos) console.error(' ✗', m);
  process.exit(1);
}
console.log('✓ Verificación correcta: enlaces, sin cookies ni rastreadores, noindex, catálogo de al menos 90, sin precios ni claves del catálogo impreso.');
