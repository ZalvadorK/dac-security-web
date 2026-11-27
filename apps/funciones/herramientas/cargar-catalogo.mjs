#!/usr/bin/env node
/**
 * Carga inicial del catálogo POR LAS PUERTAS (S4.1.2; brief del panel, «respuesta obligatoria»).
 *
 * Lee `datos/catalogo-inicial.json` (generado por tools/catalogo/generar_catalogo_inicial.py) y, para
 * cada producto, hace exactamente lo que haría la persona autorizada desde el panel:
 *
 *   1. envía la fotografía a la puerta de archivos (se verifica y se regenera en el servidor);
 *   2. asienta la ficha con la puerta de fichas (lista blanca completa, modelo único);
 *   3. la publica con la puerta de estado.
 *
 * Después asienta los paquetes, las dos sucursales y pide la publicación. Nunca escribe directo en la
 * base: lo único que hace con la cuenta de servicio del emulador es LEER para no duplicar si se vuelve
 * a ejecutar, y crear la persona de carga con su sello de permiso.
 *
 *   npm run local:cargar        (con `npm run local:emuladores` encendido)
 *
 * Solo funciona contra emuladores y proyecto `demo-*`.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { leerRegistro, RAIZ_REPO } from '../../../tools/nomenclatura/leer-registro.mjs';

const proyecto = process.env.GCLOUD_PROJECT ?? 'demo-dac-local';
const hostGuardia = process.env.FIREBASE_AUTH_EMULATOR_HOST;
// Puertos de los emuladores fijados en firebase.json (generado desde el registro): Auth 9099, funciones 5001.
if (!proyecto.startsWith('demo-') || !process.env.FIRESTORE_EMULATOR_HOST || hostGuardia !== '127.0.0.1:9099') {
  console.error('La carga solo corre contra los emuladores con proyecto demo-*. Encienda los emuladores primero.');
  process.exit(1);
}

const registro = leerRegistro();
const datos = JSON.parse(readFileSync(join(RAIZ_REPO, 'apps/funciones/herramientas/datos/catalogo-inicial.json'), 'utf8'));
const nucleoCarga = initializeApp({ projectId: proyecto });
const guardiaCarga = getAuth(nucleoCarga);
const almacenCarga = getFirestore(nucleoCarga);

/* ---------------------------------------------------------------- persona de carga */

const correoCarga = 'carga.inicial@demo.local';
const claveCarga = randomBytes(18).toString('base64url');
let personaCarga;
try {
  personaCarga = await guardiaCarga.getUserByEmail(correoCarga);
  await guardiaCarga.updateUser(personaCarga.uid, { password: claveCarga });
} catch {
  personaCarga = await guardiaCarga.createUser({ email: correoCarga, password: claveCarga, emailVerified: true });
}
await guardiaCarga.setCustomUserClaims(personaCarga.uid, { [registro.teskSello.clave]: registro.teskSello.valor });

async function teskEntrar() {
  const r = await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-llave`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: correoCarga, password: claveCarga, returnSecureToken: true }),
  });
  const cuerpo = await r.json();
  if (!cuerpo.idToken) throw new Error('No se pudo entrar con la persona de carga.');
  return cuerpo.idToken;
}
let sello = await teskEntrar();
let selloDesde = Date.now();

/* ---------------------------------------------------------------- llamadas a las puertas */

async function quimLlamar(puerta, cuerpo, conSobre = true) {
  if (Date.now() - selloDesde > 40 * 60_000) {
    sello = await teskEntrar();
    selloDesde = Date.now();
  }
  const datosLlamada = conSobre
    ? { [registro.ondraSobre.clave]: randomBytes(18).toString('base64url'), [registro.ondraSobre.cuerpo]: cuerpo }
    : cuerpo;
  const r = await fetch(`http://127.0.0.1:5001/${proyecto}/us-central1/${registro.quimPuertas[puerta]}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${sello}` },
    body: JSON.stringify({ data: datosLlamada }),
  });
  const respuesta = await r.json().catch(() => ({}));
  if (respuesta.error) {
    const detalle = respuesta.error.details ? JSON.stringify(respuesta.error.details) : '';
    throw new Error(`${puerta}: ${respuesta.error.message} ${detalle}`);
  }
  if (!respuesta.result) throw new Error(`${puerta}: respuesta inesperada (HTTP ${r.status}). ¿Están encendidos los emuladores?`);
  return respuesta.result;
}

/* ---------------------------------------------------------------- lo que ya existe (solo lectura) */

const existentes = new Map();
for (const d of (await almacenCarga.collection(registro.brulAcervos.ficha).get()).docs) existentes.set(d.get('modelo'), d);
const paquetesExistentes = new Map();
for (const d of (await almacenCarga.collection(registro.brulAcervos.paquete).get()).docs) paquetesExistentes.set(d.get('nombre'), d);

/* ---------------------------------------------------------------- productos */

const idPorClave = new Map();
let altas = 0;
let cambios = 0;
for (const p of datos.productos) {
  const previo = existentes.get(p.claveSitio);
  let foto = previo?.get('foto') ?? null;
  if (!foto) {
    const bytes = readFileSync(join(RAIZ_REPO, 'assets/catalogo', p.imagenSitio));
    foto = (await quimLlamar('archivoRecibir', { clase: 'foto', contenidoBase64: bytes.toString('base64') })).id;
  }
  const ficha = {
    id: previo?.id ?? null,
    nombre: p.nombre,
    modelo: p.claveSitio,
    claveCatalogo: p.claveCatalogo,
    marca: p.marca,
    descripcion: p.descripcion,
    familia: p.familia,
    necesidades: p.necesidades,
    costoReferencia: null,
    garantia: null,
    caracteristicas: p.caracteristicas,
    foto,
    fichaTecnica: null,
  };
  const { id } = await quimLlamar('fichaAsentar', ficha);
  idPorClave.set(p.claveSitio, id);
  previo ? cambios++ : altas++;
  const estadoActual = previo?.get('estado') ?? 'borrador';
  if (estadoActual !== p.estado) await quimLlamar('fichaEstado', { acervo: 'ficha', id, destino: p.estado });
  process.stdout.write(`\r  fichas: ${altas + cambios}/${datos.productos.length}`);
}
console.log(`\n  ${altas} alta(s), ${cambios} cambio(s).`);

/* ---------------------------------------------------------------- paquetes */

for (const q of datos.paquetes) {
  const previo = paquetesExistentes.get(q.nombre);
  const { id } = await quimLlamar('paqueteAsentar', {
    id: previo?.id ?? null,
    nombre: q.nombre,
    descripcion: q.descripcion,
    fichas: q.fichas.map((clave) => {
      const id = idPorClave.get(clave);
      if (!id) throw new Error(`El paquete «${q.nombre}» usa una clave que no existe: ${clave}`);
      return id;
    }),
    servicios: q.servicios,
  });
  if ((previo?.get('estado') ?? 'borrador') !== q.estado) await quimLlamar('fichaEstado', { acervo: 'paquete', id, destino: q.estado });
}
console.log(`  paquetes: ${datos.paquetes.length}`);

/* ---------------------------------------------------------------- sucursales y publicación */

for (const s of datos.sucursales) await quimLlamar('sucursalAsentar', s);
console.log(`  sucursales: ${datos.sucursales.length}`);
await quimLlamar('publicarSitio', { motivo: 'Carga inicial del catálogo 2026' });
console.log('Carga terminada. Siguiente paso: npm run local:extraer');
