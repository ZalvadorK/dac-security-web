#!/usr/bin/env node
/**
 * Otorga (o retira) el sello de permiso del panel a la persona autorizada que designe el cliente
 * (CR-0002, apartado 7). Lo ejecuta SOLO la cuenta propietaria del proyecto, desde su computadora,
 * con credenciales de aplicación de Google (`gcloud auth application-default login`). Ninguna
 * función ni pantalla del panel puede otorgar el sello.
 *
 *   node herramientas/otorgar-sello.mjs <proyecto> <correo> [--retirar]
 *
 * Después de otorgar o retirar se revocan las sesiones abiertas de esa persona.
 */
import { createInterface } from 'node:readline/promises';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { leerRegistro } from '../../../tools/nomenclatura/leer-registro.mjs';

const [proyecto, correo] = process.argv.slice(2);
const retirar = process.argv.includes('--retirar');
if (!proyecto || !correo || proyecto.startsWith('-') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
  console.error('Uso: node herramientas/otorgar-sello.mjs <proyecto> <correo> [--retirar]');
  process.exit(2);
}
if (process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error('Esta herramienta es para el proyecto real. En el emulador use: npm run local:sembrar');
  process.exit(2);
}

const terminal = createInterface({ input: process.stdin, output: process.stdout });
const confirmacion = await terminal.question(`Proyecto «${proyecto}». Escriba de nuevo el correo para ${retirar ? 'RETIRAR' : 'OTORGAR'} el sello: `);
terminal.close();
if (confirmacion.trim() !== correo) {
  console.error('El correo no coincide. No se hizo nada.');
  process.exit(1);
}

const registro = leerRegistro();
const nucleoPropietario = initializeApp({ credential: applicationDefault(), projectId: proyecto });
const guardiaPropietaria = getAuth(nucleoPropietario);
const persona = await guardiaPropietaria.getUserByEmail(correo);
// El sello solo se otorga a quien ya inscribió su TOTP en presencia:
// si la contraseña se filtrara antes, nadie podría inscribir un autenticador ajeno y quedarse con el sello.
const factores = persona.multiFactor?.enrolledFactors ?? [];
if (!retirar && !factores.some((f) => f.factorId === 'totp')) {
  console.error('Esta persona aún no tiene TOTP inscrito. Debe inscribirlo primero desde el panel, en presencia. No se hizo nada.');
  process.exit(1);
}
if (!retirar && !persona.emailVerified) {
  console.error('El correo de esta persona no está verificado. No se hizo nada.');
  process.exit(1);
}
const sellosActuales = persona.customClaims ?? {};
const sellosNuevos = { ...sellosActuales };
if (retirar) delete sellosNuevos[registro.teskSello.clave];
else sellosNuevos[registro.teskSello.clave] = registro.teskSello.valor;
await guardiaPropietaria.setCustomUserClaims(persona.uid, sellosNuevos);
await guardiaPropietaria.revokeRefreshTokens(persona.uid);
console.log(`${retirar ? 'Sello retirado' : 'Sello otorgado'} a ${correo}. Sus sesiones abiertas se cerraron.`);
console.log('Regístrelo en la bitácora de cambios del proyecto.');
