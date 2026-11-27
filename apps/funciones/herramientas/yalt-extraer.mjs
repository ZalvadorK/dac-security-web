#!/usr/bin/env node
/**
 * Extracción para la construcción del sitio público (diseño, flujo 2, paso 7; RF-29).
 *
 * Lee SOLO el contenido en estado «publicado», con una cuenta de solo lectura (en F4) o contra el
 * emulador (F2), y escribe JSON en apps/sitio/src/contenido/ más los archivos verificados en
 * apps/sitio/public/medios/. Solo pasan los campos públicos: nunca quién editó ni la bitácora.
 *
 *   npm run local:extraer        (emulador encendido: FIRESTORE_EMULATOR_HOST definido)
 *
 * El sitio lee src/contenido/ desde S4.2.1 (P2).
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { leerRegistro, RAIZ_REPO } from '../../../tools/nomenclatura/leer-registro.mjs';

// Candado. En F2 solo corre contra el emulador con proyecto demo-*.
// En F4 se habilita con --f4 y una cuenta de servicio de SOLO LECTURA (ADR-0004): nunca con
// credenciales que tengan permisos de escritura.
const proyectoLectura = process.env.GCLOUD_PROJECT ?? 'demo-dac-local';
const enEmulador = proyectoLectura.startsWith('demo-') && process.env.FIRESTORE_EMULATOR_HOST === '127.0.0.1:8080';
const modoF4 = process.argv.includes('--f4');
const cuentaLectura = process.argv.find((a) => a.startsWith('--cuenta='))?.slice('--cuenta='.length);
if (!enEmulador && (!modoF4 || !cuentaLectura || !/lectura/i.test(cuentaLectura))) {
  console.error('La extracción solo corre contra los emuladores con proyecto demo-*.');
  console.error('En F4: --f4 --cuenta=<archivo de la cuenta de servicio de solo lectura> (el nombre del archivo debe decir «lectura»).');
  process.exit(1);
}
const permitirVacio = process.argv.includes('--permitir-vacio');

const registro = leerRegistro();
const destinoContenido = join(RAIZ_REPO, 'apps/sitio/src/contenido');
const destinoMedios = join(RAIZ_REPO, 'apps/sitio/public/medios');
mkdirSync(destinoContenido, { recursive: true });
mkdirSync(destinoMedios, { recursive: true });

// Cubeta predeterminada del proyecto: la misma que usan las funciones (en F4 se toma del proyecto real).
const nucleoLectura = initializeApp({
  projectId: proyectoLectura,
  storageBucket: `${proyectoLectura}.appspot.com`,
  ...(enEmulador ? {} : { credential: cert(cuentaLectura) }),
});
const almacenLectura = getFirestore(nucleoLectura);
const depositoLectura = getStorage(nucleoLectura);

/** Campos públicos por acervo (lista blanca de salida). */
const VELO_CAMPOS_PUBLICOS = {
  // Sin costo, garantía ni ficha técnica: se confirman en la cotización personal (CR-0003). Sin la clave del catálogo impreso.
  ficha: ['nombre', 'modelo', 'marca', 'descripcion', 'familia', 'necesidades', 'caracteristicas', 'foto'],
  promocion: ['titulo', 'descripcion', 'inicio', 'termino', 'foto'],
  articulo: ['titulo', 'cuerpo', 'autor'],
  trabajo: ['descripcion', 'sector', 'fotos'],
  comentario: ['texto', 'firma'],
  paquete: ['nombre', 'descripcion', 'fichas', 'servicios'],
};

/** Todo se reúne en memoria y se escribe al final, solo si la extracción no salió vacía. */
const salidas = new Map();
const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
const archivosPendientes = new Set();

for (const [acervo, campos] of Object.entries(VELO_CAMPOS_PUBLICOS)) {
  const consulta = await almacenLectura.collection(registro.brulAcervos[acervo]).where('estado', '==', 'publicado').get();
  let elementos = consulta.docs.map((d) => {
    const dato = d.data();
    const publico = { id: d.id };
    for (const c of campos) publico[c] = dato[c] ?? null;
    return publico;
  });
  if (acervo === 'promocion') elementos = elementos.filter((p) => p.inicio <= hoy && p.termino >= hoy);
  // Orden estable para que dos extracciones del mismo contenido den el mismo archivo.
  elementos.sort((a, b) => String(a.modelo ?? a.nombre ?? a.titulo ?? a.id).localeCompare(String(b.modelo ?? b.nombre ?? b.titulo ?? b.id), 'es'));
  for (const e of elementos) {
    for (const c of ['foto', 'fichaTecnica']) if (typeof e[c] === 'string') archivosPendientes.add(e[c]);
    for (const f of e.fotos ?? []) archivosPendientes.add(f);
  }
  salidas.set(`${acervo}.json`, elementos);
  console.log(`  ${acervo}: ${elementos.length}`);
}

const sucursales = await almacenLectura.collection(registro.brulAcervos.sucursal).get();
salidas.set(
  'sucursal.json',
  sucursales.docs
    .map((d) => ({ id: d.id, ...Object.fromEntries(['domicilio', 'horario', 'telefono', 'whatsapp', 'consultaMapa'].map((c) => [c, d.get(c) ?? null])) }))
    .sort((a, b) => a.id.localeCompare(b.id)),
);

// Una extracción sin fichas casi siempre es un error de conexión o de proyecto: no se pisa el contenido vigente.
if ((salidas.get('ficha.json') ?? []).length === 0 && !permitirVacio) {
  console.error('La extracción no trajo ninguna ficha publicada. No se escribió nada. Si es intencional, use --permitir-vacio.');
  process.exit(1);
}
for (const [nombre, datos] of salidas) writeFileSync(join(destinoContenido, nombre), JSON.stringify(datos, null, 2) + '\n');

const cubetaLectura = depositoLectura.bucket();
for (const id of archivosPendientes) {
  const registroArchivo = await almacenLectura.collection(registro.brulAcervos.archivo).doc(id).get();
  const ruta = registroArchivo.get('ruta');
  if (typeof ruta !== 'string') continue;
  const [bytes] = await cubetaLectura.file(ruta).download();
  writeFileSync(join(destinoMedios, ruta.split('/').pop()), bytes);
}
// Lo que ya no usa ningún contenido publicado sale del sitio (una foto retirada no debe seguir servida).
const vigentes = new Set();
for (const id of archivosPendientes) vigentes.add(`${id}.webp`), vigentes.add(`${id}.pdf`);
let retirados = 0;
for (const nombre of readdirSync(destinoMedios)) {
  if (!vigentes.has(nombre)) {
    rmSync(join(destinoMedios, nombre));
    retirados++;
  }
}
console.log(`Contenido extraído (${archivosPendientes.size} archivo(s); ${retirados} retirado(s)).`);
