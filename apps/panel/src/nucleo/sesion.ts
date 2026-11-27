/**
 * Sesión del panel (ADM-01, RF-23, RS-05 a RS-09 v1.1).
 *
 * - Correo + contraseña + código de seis dígitos del teléfono (TOTP).
 * - Si la cuenta aún no tiene segundo factor, se lleva a darlo de alta antes de permitir nada.
 * - 30 minutos sin actividad cierran la sesión en el navegador; el servidor aplica la misma regla
 *   con su pulso, así que cerrar la pestaña o manipular el reloj no la extiende.
 * - El pulso se envía solo cuando hay interacción real, nunca en segundo plano.
 */
import {
  getMultiFactorResolver,
  multiFactor,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  TotpMultiFactorGenerator,
  type MultiFactorError,
  type MultiFactorResolver,
  type TotpSecret,
  type User,
} from 'firebase/auth';
import { pliqArrancarEnlace, PLIQ_USA_EMULADORES } from './enlace';
import { pliqLeer } from './puertas';

export const TESK_PULSO_MINUTOS = 30;
const TESK_PULSO_INTERVALO_MS = 4 * 60_000;

export type TeskPaso =
  | { etapa: 'fuera' }
  | { etapa: 'codigo'; resolutor: MultiFactorResolver }
  | { etapa: 'enrolar'; persona: User }
  | { etapa: 'dentro'; persona: User };

/** Primer paso del acceso: correo y contraseña. */
export async function teskEntrar(correo: string, clave: string): Promise<TeskPaso> {
  const { guardia } = await pliqArrancarEnlace();
  try {
    const credencial = await signInWithEmailAndPassword(guardia, correo, clave);
    // Sin segundo factor inscrito: no se permite operar hasta darlo de alta.
    // Excepción: el emulador de Auth no maneja TOTP; las funciones lo compensan solo en proyecto demo-*.
    if (PLIQ_USA_EMULADORES) return { etapa: 'dentro', persona: credencial.user };
    return multiFactor(credencial.user).enrolledFactors.length === 0
      ? { etapa: 'enrolar', persona: credencial.user }
      : { etapa: 'dentro', persona: credencial.user };
  } catch (falla) {
    if ((falla as { code?: string }).code === 'auth/multi-factor-auth-required') {
      return { etapa: 'codigo', resolutor: getMultiFactorResolver(guardia, falla as MultiFactorError) };
    }
    throw new Error('Correo o contraseña incorrectos.');
  }
}

/** Segundo paso: el código de seis dígitos de la aplicación del teléfono. */
export async function teskConfirmarCodigo(resolutor: MultiFactorResolver, codigo: string): Promise<TeskPaso> {
  const pista = resolutor.hints.find((h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID);
  if (!pista) throw new Error('La cuenta no tiene configurado el código del teléfono.');
  const afirmacion = TotpMultiFactorGenerator.assertionForSignIn(pista.uid, codigo);
  const credencial = await resolutor.resolveSignIn(afirmacion);
  return { etapa: 'dentro', persona: credencial.user };
}

/** Alta del segundo factor: genera el secreto que se escanea con la aplicación del teléfono. */
export async function teskPrepararAlta(persona: User): Promise<TotpSecret> {
  const sesionAlta = await multiFactor(persona).getSession();
  return TotpMultiFactorGenerator.generateSecret(sesionAlta);
}

export async function teskConfirmarAlta(persona: User, secreto: TotpSecret, codigo: string): Promise<void> {
  const afirmacion = TotpMultiFactorGenerator.assertionForEnrollment(secreto, codigo);
  await multiFactor(persona).enroll(afirmacion, 'Teléfono de la persona autorizada');
  // Se pide entrar de nuevo para que el token ya lleve el segundo factor.
  await teskSalir();
}

export async function teskSalir(): Promise<void> {
  const { guardia } = await pliqArrancarEnlace();
  await signOut(guardia);
}

/** Vigila la inactividad. Devuelve una función para dejar de vigilar. */
export function teskVigilarInactividad(alVencer: () => void): () => void {
  let ultimaActividad = Date.now();
  let ultimoPulso = 0;
  const marcar = () => {
    ultimaActividad = Date.now();
    if (ultimaActividad - ultimoPulso > TESK_PULSO_INTERVALO_MS) {
      ultimoPulso = ultimaActividad;
      void pliqLeer('pulsoSesion', null).catch(() => undefined);
    }
  };
  const eventos = ['pointerdown', 'keydown', 'input'] as const;
  eventos.forEach((e) => window.addEventListener(e, marcar, { passive: true }));
  const reloj = window.setInterval(() => {
    if (Date.now() - ultimaActividad > TESK_PULSO_MINUTOS * 60_000) {
      void teskSalir().finally(alVencer);
    }
  }, 30_000);
  return () => {
    eventos.forEach((e) => window.removeEventListener(e, marcar));
    window.clearInterval(reloj);
  };
}

export async function teskObservar(alCambiar: (persona: User | null) => void): Promise<() => void> {
  const { guardia } = await pliqArrancarEnlace();
  return onAuthStateChanged(guardia, alCambiar);
}
