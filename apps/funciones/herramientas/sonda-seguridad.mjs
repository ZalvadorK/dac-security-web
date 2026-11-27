#!/usr/bin/env node
/**
 * Sonda de regresión de seguridad.
 * Solo corre contra los emuladores con proyecto demo-*, después de `npm run local:cargar`.
 *
 *   npm run local:sonda
 */
import { randomBytes } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { leerRegistro } from '../../../tools/nomenclatura/leer-registro.mjs';

const proyecto = 'demo-dac-local';
if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' || process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099') {
  console.error('La sonda solo corre contra los emuladores con proyecto demo-*.');
  process.exit(1);
}
const registro = leerRegistro();
const nucleo = initializeApp({ projectId: proyecto });
const guardia = getAuth(nucleo);
const almacen = getFirestore(nucleo);

const correo = 'sonda.hallazgos@demo.local';
const clave = randomBytes(18).toString('base64url');
let persona;
try { persona = await guardia.getUserByEmail(correo); await guardia.updateUser(persona.uid, { password: clave }); }
catch { persona = await guardia.createUser({ email: correo, password: clave, emailVerified: true }); }
await guardia.setCustomUserClaims(persona.uid, { [registro.teskSello.clave]: registro.teskSello.valor });

async function entrar() {
  const r = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-llave', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: correo, password: clave, returnSecureToken: true }),
  });
  return (await r.json()).idToken;
}
async function llamar(pase, puerta, cuerpo, claveOp = randomBytes(18).toString('base64url'), conSobre = true) {
  const datos = conSobre ? { [registro.ondraSobre.clave]: claveOp, [registro.ondraSobre.cuerpo]: cuerpo } : cuerpo;
  const headers = { 'content-type': 'application/json' };
  if (pase) headers.authorization = `Bearer ${pase}`;
  const r = await fetch(`http://127.0.0.1:5001/${proyecto}/us-central1/${registro.quimPuertas[puerta]}`, { method: 'POST', headers, body: JSON.stringify({ data: datos }) });
  const j = await r.json().catch(() => ({}));
  return j.error ? { error: j.error.details ?? j.error.message } : j.result;
}
const resultados = [];
const anotar = (nombre, ok, detalle) => { resultados.push({ nombre, ok }); console.log(`${ok ? '✓' : '✗'} ${nombre}`, detalle === undefined ? '' : JSON.stringify(detalle)); };

let pase = await entrar();
const fichas = (await almacen.collection(registro.brulAcervos.ficha).get()).docs;
const borrador = fichas.find((d) => d.get('estado') === 'borrador');
const paquete = (await almacen.collection(registro.brulAcervos.paquete).get()).docs.find((d) => d.get('estado') === 'publicado');
const fichaDePaquete = paquete.get('fichas')[0];

// reenvío del mismo sobre de estado: la segunda vez «repetida», sin rechazo falso.
const bitacoraAntes = (await almacen.collection(registro.brulAcervos.bitacoraSeguridad).get()).size;
const k = randomBytes(18).toString('base64url');
const r1 = await llamar(pase, 'fichaEstado', { acervo: 'ficha', id: borrador.id, destino: 'retirado' }, k);
const r2 = await llamar(pase, 'fichaEstado', { acervo: 'ficha', id: borrador.id, destino: 'retirado' }, k);
anotar('estado reenviado responde repetida', r1?.repetida === false && r2?.repetida === true, { r1, r2 });
const bitacoraTras = (await almacen.collection(registro.brulAcervos.bitacoraSeguridad).get()).size;
anotar('sin asiento falso en bitácora de seguridad', bitacoraTras === bitacoraAntes, { bitacoraAntes, bitacoraTras });

// archivo reenviado: mismo id, «repetida», un solo objeto.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC', 'base64');
const ka = randomBytes(18).toString('base64url');
const a1 = await llamar(pase, 'archivoRecibir', { clase: 'foto', contenidoBase64: png.toString('base64') }, ka);
const a2 = await llamar(pase, 'archivoRecibir', { clase: 'foto', contenidoBase64: png.toString('base64') }, ka);
anotar('archivo reenviado: mismo id y repetida', a1?.id && a1.id === a2?.id && a2.repetida === true, { a1, a2 });

// a · editar un paquete publicado agregando una ficha en borrador.
const otraBorrador = fichas.filter((d) => d.get('estado') === 'borrador').find((d) => d.id !== borrador.id) ?? borrador;
const e1 = await llamar(pase, 'paqueteAsentar', { id: paquete.id, nombre: paquete.get('nombre'), descripcion: paquete.get('descripcion'), fichas: [...paquete.get('fichas'), otraBorrador.id].slice(0, 20), servicios: paquete.get('servicios') });
anotar('paquete publicado no acepta ficha en borrador', e1?.error?.campo === 'fichas', e1);
// b · retirar una ficha que está en un paquete publicado.
const e2 = await llamar(pase, 'fichaEstado', { acervo: 'ficha', id: fichaDePaquete, destino: 'retirado' });
anotar('no se retira ficha de paquete publicado', e2?.error?.campo === 'paquete', e2);

// sin sesión: rechazo sin escritura en la base.
const antes2 = (await almacen.collection(registro.brulAcervos.bitacoraSeguridad).get()).size;
const s1 = await llamar(null, 'listar', { acervo: 'ficha', despuesDe: null, estado: null }, undefined, false);
const despues2 = (await almacen.collection(registro.brulAcervos.bitacoraSeguridad).get()).size;
anotar('rechazo sin sesión no escribe en la base', Boolean(s1?.error) && antes2 === despues2, { s1, antes2, despues2 });

// pase emitido antes de revocar: rechazado.
const ok = await llamar(pase, 'listar', { acervo: 'ficha', despuesDe: null, estado: null }, undefined, false);
await new Promise((r) => setTimeout(r, 1500));
await guardia.revokeRefreshTokens(persona.uid);
await new Promise((r) => setTimeout(r, 1500));
const rv = await llamar(pase, 'listar', { acervo: 'ficha', despuesDe: null, estado: null }, undefined, false);
anotar('pase revocado no entra', !ok?.error && Boolean(rv?.error), { antes: ok?.error ?? 'entró', despues: rv });

// Limpieza: la ficha retirada vuelve a borrador por la puerta.
const back = await llamar(await entrar(), 'fichaEstado', { acervo: 'ficha', id: borrador.id, destino: 'borrador' });
console.log('restaurar borrador:', JSON.stringify(back));
await guardia.deleteUser(persona.uid);
const fallos = resultados.filter((r) => !r.ok).length;
console.log(`\n${resultados.length - fallos} de ${resultados.length}`);
process.exit(fallos ? 1 : 0);
