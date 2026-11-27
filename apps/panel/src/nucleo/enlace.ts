/**
 * Enlace con la plataforma desde el navegador del panel.
 *
 * - Nombres propios (ADR-0009): nada de `app`, `auth`, `db` ni `firebaseConfig`.
 * - En F2 se conecta a los emuladores locales (ADR-0008); fuera de ellos exige App Check con
 *   reCAPTCHA Enterprise antes de cualquier llamada.
 * - El panel NO tiene acceso a Firestore ni a Storage: no se importan sus SDK (P2).
 */
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { browserSessionPersistence, connectAuthEmulator, getAuth, setPersistence, type Auth } from 'firebase/auth';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getFunctions, type Functions } from 'firebase/functions';

export const PLIQ_USA_EMULADORES = import.meta.env.PUBLIC_KOHIMU17 === '1';

const teskEnlaceWeb = {
  apiKey: import.meta.env.PUBLIC_MUVEJA52,
  authDomain: import.meta.env.PUBLIC_HESAHA02,
  projectId: import.meta.env.PUBLIC_BOMOVO09,
  appId: import.meta.env.PUBLIC_RISEHO55,
};

let pliqNucleo: FirebaseApp | null = null;
let teskGuardia: Auth | null = null;
let quimLlamador: Functions | null = null;

export async function pliqArrancarEnlace(): Promise<{ guardia: Auth; llamador: Functions }> {
  if (pliqNucleo && teskGuardia && quimLlamador) return { guardia: teskGuardia, llamador: quimLlamador };
  pliqNucleo = initializeApp(teskEnlaceWeb);

  if (!PLIQ_USA_EMULADORES) {
    const llaveSitio = import.meta.env.PUBLIC_RAFAPU46;
    if (!llaveSitio) throw new Error('Falta la llave de atestación del panel.');
    initializeAppCheck(pliqNucleo, { provider: new ReCaptchaEnterpriseProvider(llaveSitio), isTokenAutoRefreshEnabled: true });
  }

  teskGuardia = getAuth(pliqNucleo);
  teskGuardia.languageCode = 'es-419';
  // La sesión vive solo mientras la pestaña está abierta: cerrar el navegador cierra la sesión.
  await setPersistence(teskGuardia, browserSessionPersistence);
  if (PLIQ_USA_EMULADORES) connectAuthEmulator(teskGuardia, 'http://127.0.0.1:9099', { disableWarnings: true });

  quimLlamador = getFunctions(pliqNucleo, 'us-central1');
  return { guardia: teskGuardia, llamador: quimLlamador };
}
