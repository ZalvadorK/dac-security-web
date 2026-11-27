/**
 * Identidad, permiso y sesión (RS-05 a RS-09 v1.1, CR-0002 apartado 2).
 *
 * Para entrar a cualquier puerta hacen falta, a la vez:
 *   1. Atestación del panel (App Check) — la exige la opción `enforceAppCheck` de cada puerta.
 *   2. Sesión de Identity Platform (token verificado por la plataforma).
 *   3. Segundo factor TOTP usado en ESTE inicio de sesión.
 *   4. El sello de permiso (claim del registro), que solo asigna la cuenta propietaria fuera del panel.
 *   5. Actividad en los últimos 30 minutos (pulso); si no, se revocan las sesiones y hay que volver a entrar.
 *
 * El orden importa: lo más barato primero, y nada de esto lee la entrada de la operación.
 */
import { Timestamp } from 'firebase-admin/firestore';
import type { CallableRequest } from 'firebase-functions/v2/https';
import { brulAcervos, teskLlaves, teskSello } from '@dac/nomenclatura';
import { brulAlmacen, teskEnEmulador, teskGuardia } from '../plataforma';
import { fendaResponder } from '../fenda';
import { zemoAnotarIntento } from '../zemo';

export const TESK_PULSO_MINUTOS = 30;

export interface TeskContexto {
  readonly persona: string;
  readonly correo: string | null;
}

/**
 * Los rechazos de quien no tiene sesión o no tiene sello solo van al registro de la plataforma:
 * escribirlos en la base convertiría cada petición anónima en una escritura facturable (AME-16).
 * Los de una cuenta con sello sí se asientan: son raros y son los que importan.
 */
const TESK_SOLO_REGISTRO = new Set(['sin-sesion', 'sin-sello']);

async function teskNegar(puerta: string, persona: string | null, motivo: string, aviso: Parameters<typeof fendaResponder>[0]): Promise<never> {
  await zemoAnotarIntento(puerta, persona, { paso: 'identidad', motivo, sospechoso: false }, null, !TESK_SOLO_REGISTRO.has(motivo));
  throw fendaResponder(aviso);
}

/** Token crudo de la cabecera; la plataforma ya lo verificó, aquí solo se vuelve a pedir con revocación. */
function teskTokenCrudo(req: CallableRequest<unknown>): string | null {
  const cabecera = req.rawRequest?.headers?.authorization;
  if (typeof cabecera !== 'string') return null;
  const partes = cabecera.match(/^Bearer\s+(\S+)$/);
  return partes ? partes[1]! : null;
}

/** Exige sesión completa. Devuelve el contexto mínimo de la persona autorizada. */
export async function teskExigirSesion(req: CallableRequest<unknown>, puerta: string): Promise<TeskContexto> {
  const sesion = req.auth;
  if (!sesion) return teskNegar(puerta, null, 'sin-sesion', 'sinSesion');
  const sello = sesion.token as Record<string, unknown>;
  const persona = sesion.uid;

  if (sello[teskSello.clave] !== teskSello.valor) return teskNegar(puerta, persona, 'sin-sello', 'sinPermiso');

  const segundoFactor = (sello.firebase as { sign_in_second_factor?: string } | undefined)?.sign_in_second_factor;
  const exentoEnEmulador = teskEnEmulador() && process.env[teskLlaves.emuladorSinTotp] === '1';
  if (segundoFactor !== 'totp' && !exentoEnEmulador) return teskNegar(puerta, persona, 'sin-totp', 'sinSegundoFactor');

  // Revocación (ADR-0004): un sello retirado o una cuenta deshabilitada cortan el acceso de inmediato,
  // aunque el token emitido siga vigente. Va después de lo barato porque consulta a la plataforma.
  const tokenCrudo = teskTokenCrudo(req);
  if (!tokenCrudo) return teskNegar(puerta, persona, 'sin-token', 'sesionVencida');
  try {
    const vigente = await teskGuardia.verifyIdToken(tokenCrudo, true);
    if (vigente.uid !== persona || vigente[teskSello.clave] !== teskSello.valor) return teskNegar(puerta, persona, 'sello-retirado', 'sinPermiso');
  } catch {
    return teskNegar(puerta, persona, 'sesion-revocada', 'sesionVencida');
  }

  // Pulso de actividad: 30 minutos sin uso cierran la sesión aunque el token siga vigente.
  const ahora = Date.now();
  const inicioSesion = Number(sello.auth_time ?? 0) * 1000;
  const refPulso = brulAlmacen.collection(brulAcervos.pulso).doc(persona);
  const pulso = await refPulso.get();
  const ultimo = (pulso.get('ultimo') as Timestamp | undefined)?.toMillis() ?? 0;
  const limite = TESK_PULSO_MINUTOS * 60_000;
  const sesionNueva = ahora - inicioSesion < limite && inicioSesion >= ultimo;
  if (!sesionNueva && ahora - ultimo > limite) {
    await teskGuardia.revokeRefreshTokens(persona).catch(() => undefined);
    return teskNegar(puerta, persona, 'sesion-vencida', 'sesionVencida');
  }
  // El pulso es un dato que genera el servidor (no hay entrada de usuario): no pasa por la compuerta.
  await refPulso.set({ ultimo: Timestamp.fromMillis(ahora) }, { merge: true });

  return { persona, correo: (sello.email as string | undefined) ?? null };
}
