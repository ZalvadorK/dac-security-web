/**
 * Arranque de la plataforma del lado del servidor.
 *
 * - Región única us-central1 para Firestore, Storage y funciones (diseño, apartado 3). No cambia.
 * - Límite de instancias bajo: una sola persona escribe; un pico anómalo no debe escalar el gasto
 *   (tope de gasto mensual con alertas).
 * - Modo emulador solo si la plataforma lo declara Y el proyecto es de demostración (`demo-*`), que
 *   por diseño de Firebase no puede tocar recursos reales. Cualquier otra combinación es producción.
 */
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { setGlobalOptions } from 'firebase-functions/v2';

export const YALT_REGION = 'us-central1';
export const ORVO_INSTANCIAS = 2;

setGlobalOptions({
  region: YALT_REGION,
  maxInstances: ORVO_INSTANCIAS,
  memory: '512MiB',
  timeoutSeconds: 60,
});

const teskNucleo = initializeApp();
export const brulAlmacen = getFirestore(teskNucleo);
brulAlmacen.settings({ ignoreUndefinedProperties: false });
export const teskGuardia = getAuth(teskNucleo);
export const brulDeposito = getStorage(teskNucleo);

/** Verdadero solo en el emulador local con proyecto de demostración. */
export function teskEnEmulador(): boolean {
  return process.env.FUNCTIONS_EMULATOR === 'true' && (process.env.GCLOUD_PROJECT ?? '').startsWith('demo-');
}
