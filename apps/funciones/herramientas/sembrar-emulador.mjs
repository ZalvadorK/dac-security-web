#!/usr/bin/env node
/**
 * Siembra el emulador local (F2, ADR-0008): crea la persona autorizada de prueba con el sello de
 * permiso. El catálogo se carga aparte con `npm run local:cargar`. SOLO funciona contra emuladores y proyecto `demo-*`.
 *
 *   npm run local:sembrar     (con los emuladores encendidos)
 *
 * La contraseña se genera al azar y se muestra una sola vez en la terminal; no se guarda.
 */
import { randomBytes } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { leerRegistro } from '../../../tools/nomenclatura/leer-registro.mjs';

const proyectoDemo = process.env.GCLOUD_PROJECT ?? 'demo-dac-local';
if (!proyectoDemo.startsWith('demo-') || !process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error('Solo se siembra el emulador con proyecto demo-*. Encienda los emuladores primero.');
  process.exit(1);
}

const registro = leerRegistro();
const nucleoLocal = initializeApp({ projectId: proyectoDemo });
const guardiaLocal = getAuth(nucleoLocal);

const correoPrueba = 'persona.autorizada@demo.local';
const clavePrueba = randomBytes(12).toString('base64url');
let persona;
try {
  persona = await guardiaLocal.getUserByEmail(correoPrueba);
  await guardiaLocal.updateUser(persona.uid, { password: clavePrueba });
} catch {
  persona = await guardiaLocal.createUser({ email: correoPrueba, password: clavePrueba, emailVerified: true });
}
await guardiaLocal.setCustomUserClaims(persona.uid, { [registro.teskSello.clave]: registro.teskSello.valor });

// El catálogo ya no se siembra aquí: lo carga `npm run local:cargar` por las puertas (S4.1.2).

console.log('Emulador sembrado.');
console.log(`  Correo:     ${correoPrueba}`);
console.log(`  Contraseña: ${clavePrueba}   (solo para esta sesión del emulador)`);
