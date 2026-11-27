#!/usr/bin/env node
/**
 * Vigía de nomenclatura reservada (ADR-0009 · skill dac-nomenclatura-reservada).
 *
 *   node tools/nomenclatura/vigia.mjs          # revisa apps/ y paquetes/
 *   node tools/nomenclatura/vigia.mjs --json   # salida para otras herramientas
 *
 * Falla (código 1) si encuentra:
 *   R1  una declaración propia con nombre de la lista negra;
 *   R2  un literal en un sumidero (collection('…'), doc(x,'…'), file('…'), ref(x,'…'));
 *   R3  una función desplegada cuyo nombre no está en el registro;
 *   R4  un claim de permiso con nombre convencional;
 *   R5  una variable de entorno, parámetro o secreto propio no registrado o de la lista negra;
 *   R6  una ruta convencional en el panel (/admin, /login, /dashboard…);
 *   R7  un valor reservado del registro escrito como literal fuera del registro;
 *   R8  un intento de silenciar al vigía con un comentario;
 *   R9  firebase.json distinto del que se genera desde el registro (se editó a mano o quedó atrás).
 *
 * No sustituye a la revisión humana: atrapa los patrones de tutorial más comunes.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { leerRegistro, RAIZ_REPO as RAIZ, RUTA_REGISTRO } from './leer-registro.mjs';
import { generarFirebase } from '../plataforma/generar-firebase.mjs';

const NEGRA = JSON.parse(readFileSync(join(RAIZ, 'paquetes/nomenclatura/lista-negra.json'), 'utf8'));
const EXC = JSON.parse(readFileSync(join(RAIZ, 'paquetes/nomenclatura/excepciones.json'), 'utf8'));
const REG = leerRegistro();
const valoresDe = (b) => new Set(Object.values(REG[b] ?? {}));
const PUERTAS = valoresDe('quimPuertas');
const LLAVES = valoresDe('teskLlaves');
const RESERVADOS = new Set(
  ['brulAcervos', 'brulVetas', 'quimPuertas', 'ondraSobre', 'teskSello', 'pliqSendas', 'fendaAvisos', 'zemoSenales', 'teskLlaves', 'yaltDestinos', 'pliqCofres']
    .flatMap((b) => [...valoresDe(b)]),
);

const IDENT_NEGROS = new Set(NEGRA.identificadores.filter((x) => !(x in (EXC.identificadores ?? {}))));
const ENV_NEGRAS = new Set(NEGRA.variables_entorno);
const ENV_AJENAS = new Set(Object.keys(EXC.variables_entorno ?? {}));
const CLAIMS_NEGROS = new Set(NEGRA.claims);
const RUTAS_NEGRAS = NEGRA.rutas_panel;

const RAICES = ['apps', 'paquetes', 'plataforma'];
const EXT = /\.(ts|tsx|js|mjs|cjs|astro)$/;
const SALTAR = new Set(['node_modules', 'dist', 'lib', '.astro', '.firebase', 'coverage', '.prueba']);

function archivos(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    if (SALTAR.has(n)) return [];
    const r = join(dir, n);
    return statSync(r).isDirectory() ? archivos(r) : EXT.test(n) ? [r] : [];
  });
}

/** Quita comentarios de bloque y de línea completa (sin tocar URLs dentro de cadenas). */
function sinComentarios(t) {
  return t
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/^\s*\/\/.*$/gm, (m) => ' '.repeat(m.length))
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
}
const linea = (t, i) => t.slice(0, i).split('\n').length;

const hallazgos = [];
const reportar = (regla, archivo, texto, idx, detalle) =>
  hallazgos.push({ regla, archivo: relative(RAIZ, archivo).split(sep).join('/'), linea: linea(texto, idx), detalle });

for (const raiz of RAICES) {
  for (const f of archivos(join(RAIZ, raiz))) {
    if (f === RUTA_REGISTRO) continue;
    const crudo = readFileSync(f, 'utf8');
    const t = sinComentarios(crudo);
    const rel = relative(RAIZ, f).split(sep).join('/');
    const esPanel = rel.startsWith('apps/panel/');
    const esIndiceFunciones = rel === 'apps/funciones/src/index.ts';

    // R8 · silenciar
    for (const m of crudo.matchAll(/vigia[-_: ]?(ignor|skip|off|desactiv)|nomenclatura-ajena/gi))
      reportar('R8', f, crudo, m.index, 'Comentario para silenciar al vigía: prohibido. Use excepciones.json solo para nombres de terceros.');

    // R1 · declaraciones propias
    const declarados = [];
    for (const m of t.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g)) declarados.push([m[1], m.index]);
    for (const m of t.matchAll(/\b(?:const|let|var)\s*\{([^}]*)\}/g))
      for (const parte of m[1].split(',')) {
        const nombre = parte.split(':').pop().split('=')[0].replace(/\.\.\./, '').trim();
        if (nombre) declarados.push([nombre, m.index]);
      }
    for (const m of t.matchAll(/\b(?:function|class)\s+([A-Za-z_$][\w$]*)/g)) declarados.push([m[1], m.index]);
    for (const m of t.matchAll(/(?:\bfunction\s*[\w$]*\s*|\b(?:async\s*)?)\(([^()]*)\)\s*(?::\s*[^=]+?)?\s*(?:=>|\{)/g))
      for (const parte of m[1].split(',')) {
        const nombre = parte.replace(/[{}[\]]/g, '').split(':')[0].split('=')[0].replace(/\.\.\.|\?/g, '').trim();
        if (/^[A-Za-z_$][\w$]*$/.test(nombre)) declarados.push([nombre, m.index]);
      }
    for (const [nombre, idx] of declarados)
      if (IDENT_NEGROS.has(nombre)) reportar('R1', f, t, idx, `Nombre convencional «${nombre}». Use una raíz del léxico (ver la skill).`);

    // R2 · literales en sumideros
    // Un literal es una cadena simple o una plantilla que NO empieza con una expresión del registro.
    const LIT = "(?:['\"]|`(?!\\$\\{))";
    const sumideros = [
      new RegExp(`\\bcollection\\(\\s*(?:\\w+\\s*,\\s*)?${LIT}`, 'g'),
      new RegExp(`\\bcollectionGroup\\(\\s*(?:\\w+\\s*,\\s*)?${LIT}`, 'g'),
      new RegExp(`\\.doc\\(\\s*${LIT}[^'"\`]*\\/`, 'g'),
      new RegExp(`\\bdoc\\(\\s*\\w+\\s*,\\s*${LIT}`, 'g'),
      new RegExp(`\\.file\\(\\s*${LIT}`, 'g'),
      new RegExp(`\\bref\\(\\s*\\w+\\s*,\\s*${LIT}`, 'g'),
      new RegExp(`\\bhttpsCallable(?:FromURL)?\\(\\s*\\w+\\s*,\\s*${LIT}`, 'g'),
    ];
    for (const re of sumideros) for (const m of t.matchAll(re)) reportar('R2', f, t, m.index, 'Literal en un sumidero de datos: use el registro de nomenclatura.');

    // R3 · funciones desplegadas
    if (esIndiceFunciones) {
      const exportadas = new Set();
      for (const m of t.matchAll(/export\s+(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/g)) {
        exportadas.add(m[1]);
        if (!PUERTAS.has(m[1])) reportar('R3', f, t, m.index, `Exportación «${m[1]}» fuera del registro quimPuertas: sería una función desplegada sin nombre reservado.`);
      }
      for (const nombre of PUERTAS)
        if (!exportadas.has(nombre)) reportar('R3', f, t, 0, `La puerta registrada «${nombre}» no se exporta: registro y despliegue no coinciden.`);
      for (const m of t.matchAll(/export\s*\{([^}]*)\}/g))
        for (const parte of m[1].split(',')) {
          const nombre = parte.split(/\s+as\s+/).pop().trim();
          if (nombre && !PUERTAS.has(nombre)) reportar('R3', f, t, m.index, `Exportación «${nombre}» fuera del registro quimPuertas.`);
        }
    }

    // R4 · claims
    for (const m of t.matchAll(/token\s*(?:\.\s*(\w+)|\[\s*['"`](\w+)['"`]\s*\])/g)) {
      const c = m[1] ?? m[2];
      if (CLAIMS_NEGROS.has(c)) reportar('R4', f, t, m.index, `Claim convencional «${c}».`);
    }
    for (const m of t.matchAll(/setCustomUserClaims\([^,]+,\s*\{\s*['"`]?(\w+)/g))
      if (CLAIMS_NEGROS.has(m[1])) reportar('R4', f, t, m.index, `Claim convencional «${m[1]}».`);

    // R5 · variables de entorno, parámetros y secretos
    const envs = [
      ...[...t.matchAll(/process\.env\.([A-Z0-9_]+)/g)].map((m) => [m[1], m.index]),
      ...[...t.matchAll(/process\.env\[\s*['"`]([A-Z0-9_]+)['"`]\s*\]/g)].map((m) => [m[1], m.index]),
      ...[...t.matchAll(/import\.meta\.env\.([A-Z0-9_]+)/g)].map((m) => [m[1], m.index]),
      ...[...t.matchAll(/define(?:Secret|String|Int|Boolean|List)\(\s*['"`]([A-Z0-9_]+)['"`]/g)].map((m) => [m[1], m.index]),
    ];
    for (const [nombre, idx] of envs) {
      if (['MODE', 'DEV', 'PROD', 'SSR', 'BASE_URL', 'SITE'].includes(nombre) && /import\.meta\.env/.test(t.slice(idx, idx + 20))) continue;
      if (ENV_AJENAS.has(nombre)) continue;
      if (ENV_NEGRAS.has(nombre)) reportar('R5', f, t, idx, `Variable de entorno convencional «${nombre}».`);
      else if (!LLAVES.has(nombre)) reportar('R5', f, t, idx, `Variable de entorno «${nombre}» no registrada en teskLlaves.`);
    }
    for (const m of t.matchAll(/define(?:Secret|String|Int|Boolean|List)\(\s*(?!['"`])/g))
      if (!/define\w+\(\s*teskLlaves\./.test(t.slice(m.index, m.index + 60)))
        reportar('R5', f, t, m.index, 'Parámetro declarado sin nombre del registro teskLlaves.');

    // R6 · rutas convencionales del panel
    if (esPanel)
      for (const r of RUTAS_NEGRAS)
        for (const m of t.matchAll(new RegExp(`['"\`]#?${r.replace(/[/-]/g, '\\$&')}(?:['"\`/?#])`, 'g')))
          reportar('R6', f, t, m.index, `Ruta convencional «${r}» en el panel.`);

    // R7 · valores reservados escritos fuera del registro
    for (const m of t.matchAll(/['"`]([A-Za-z0-9_-]{4,})['"`]/g))
      if (RESERVADOS.has(m[1])) reportar('R7', f, t, m.index, `Valor reservado «${m[1]}» escrito como literal: impórtelo del registro.`);
  }
}

// R9 · firebase.json se genera desde el registro; si difiere, quedó desactualizado o se editó a mano
const RUTA_FB = join(RAIZ, 'firebase.json');
const esperado = JSON.stringify(generarFirebase(REG), null, 2) + '\n';
if (!existsSync(RUTA_FB) || readFileSync(RUTA_FB, 'utf8') !== esperado)
  hallazgos.push({ regla: 'R9', archivo: 'firebase.json', linea: 1, detalle: 'No coincide con el registro. Ejecute: npm run plataforma:generar (no se edita a mano).' });

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(hallazgos, null, 2));
} else if (hallazgos.length === 0) {
  console.log('Vigía: sin hallazgos. Nomenclatura reservada respetada en apps/ y paquetes/.');
} else {
  console.log(`Vigía: ${hallazgos.length} hallazgo(s)\n`);
  for (const h of hallazgos) console.log(`  ${h.regla}  ${h.archivo}:${h.linea}  ${h.detalle}`);
  console.log('\nVer paquetes/nomenclatura/src/registro.ts');
}
process.exit(hallazgos.length ? 1 : 0);
