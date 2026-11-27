/**
 * Llamadas a las puertas del servidor.
 *
 * - Mismo origen: `/<tramo>/<puerta>`, reescrito por Hosting hacia la función (sin CORS).
 * - Sobre con clave de operación aleatoria (idempotencia) y cuerpo (ADR-0007).
 * - Tokens de App Check de un solo uso en cada escritura (protección contra repetición).
 * - El panel valida antes para AVISAR a la persona (mismos esquemas que el servidor), pero la
 *   verificación que cuenta es la del servidor.
 */
import { httpsCallableFromURL, type FunctionsError } from 'firebase/functions';
import { ondraSobre, quimPuertas, yaltDestinos, fendaAvisos } from '@dac/nomenclatura';
import { ondraLeer, quimVerificar, ORVO_CUERPO_ARCHIVO_BYTES, type QuimEsquema } from '@dac/dominio';
import { pliqArrancarEnlace } from './enlace';

export type PliqPuerta = keyof typeof quimPuertas;

export interface PliqFalla {
  readonly aviso: string;
  readonly mensaje: string;
  readonly campo?: string;
}

function pliqClaveOperacion(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function pliqRuta(puerta: PliqPuerta): string {
  return new URL(`/${yaltDestinos.tramoPuertas}/${quimPuertas[puerta]}`, window.location.origin).href;
}

/** Comprobación previa en el navegador (solo para avisar; el servidor decide). */
export function pliqRevisarAntes<T>(esquema: QuimEsquema<T>, cuerpo: unknown): { ok: true } | { ok: false; campo?: string } {
  const lectura = ondraLeer(cuerpo, undefined, ORVO_CUERPO_ARCHIVO_BYTES);
  if (!lectura.ok) return { ok: false, campo: lectura.campo };
  const verificacion = quimVerificar(lectura.bruto, esquema);
  return verificacion.ok ? { ok: true } : { ok: false, campo: verificacion.campo };
}

/**
 * Clave por intención, no por intento: si un guardado tarda más que el
 * límite del navegador pero sí llegó, volver a pulsar «Guardar» con el mismo contenido reusa la
 * clave y el servidor responde «repetida» en lugar de duplicar. La clave se descarta al confirmarse
 * el guardado; si el contenido cambia, la intención es otra y lleva clave nueva. Vive solo en memoria.
 */
const PLIQ_INTENCIONES = new Map<string, string>();

async function pliqHuellaIntencion(puerta: PliqPuerta, cuerpo: unknown): Promise<string> {
  const datos = new TextEncoder().encode(`${puerta}\u0000${JSON.stringify(cuerpo)}`);
  const resumen = new Uint8Array(await crypto.subtle.digest('SHA-256', datos));
  return Array.from(resumen, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function pliqEscribir<R>(puerta: PliqPuerta, cuerpo: unknown): Promise<R> {
  const intencion = await pliqHuellaIntencion(puerta, cuerpo);
  let claveOperacion = PLIQ_INTENCIONES.get(intencion);
  if (!claveOperacion) {
    claveOperacion = pliqClaveOperacion();
    PLIQ_INTENCIONES.set(intencion, claveOperacion);
  }
  const { llamador } = await pliqArrancarEnlace();
  const llamada = httpsCallableFromURL<unknown, R>(llamador, pliqRuta(puerta), { limitedUseAppCheckTokens: true, timeout: 30_000 });
  const respuesta = await llamada({ [ondraSobre.clave]: claveOperacion, [ondraSobre.cuerpo]: cuerpo });
  PLIQ_INTENCIONES.delete(intencion);
  return respuesta.data;
}

export async function pliqLeer<R>(puerta: PliqPuerta, consulta: unknown): Promise<R> {
  const { llamador } = await pliqArrancarEnlace();
  const llamada = httpsCallableFromURL<unknown, R>(llamador, pliqRuta(puerta), { timeout: 20_000 });
  const respuesta = await llamada(consulta);
  return respuesta.data;
}

/** Traduce un error de la plataforma a algo que la persona autorizada entienda, sin detalles internos. */
export function pliqTraducirFalla(falla: unknown): PliqFalla {
  const detalle = (falla as FunctionsError)?.details as { aviso?: string; campo?: string } | undefined;
  const mensaje = (falla as FunctionsError)?.message || 'No se pudo completar. Intenta de nuevo.';
  return { aviso: detalle?.aviso ?? fendaAvisos.interno, mensaje, campo: detalle?.campo };
}

export const PLIQ_AVISOS_SESION: ReadonlySet<string> = new Set([fendaAvisos.sinSesion, fendaAvisos.sesionVencida, fendaAvisos.sinSegundoFactor]);
