/**
 * Bitácora de seguridad: todo intento detenido en la lectura o en la verificación.
 *
 * Guarda fecha, persona (o «sin sesión»), puerta, paso, motivo, campo, si parecía código y la
 * HUELLA de la entrada (SHA-256), nunca la entrada cruda: un intento de inyección no debe quedar
 * almacenado listo para ejecutarse en otro lado. Escribe solo el servidor; las reglas niegan todo.
 *
 * Si la escritura de la bitácora falla, el rechazo se mantiene igual: registrar nunca es condición
 * para negar, y una falla aquí no debe abrir la puerta.
 */
import { createHash } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions/v2';
import { brulAcervos } from '@dac/nomenclatura';
import type { QuimRechazo } from '@dac/dominio';
import { brulAlmacen } from './plataforma';

export const ZEMO_DIAS_RETENCION = 180;

export function zemoHuella(entrada: unknown): string {
  let serial: string;
  try {
    serial = JSON.stringify(entrada) ?? 'undefined';
  } catch {
    serial = '[no serializable]';
  }
  return createHash('sha256').update(serial).digest('hex');
}

export async function zemoAnotarIntento(
  puerta: string,
  persona: string | null,
  rechazo: Pick<QuimRechazo, 'paso' | 'motivo' | 'campo' | 'sospechoso'> | { paso: 'identidad'; motivo: string; campo?: string; sospechoso: boolean },
  entrada: unknown,
  persistir = true,
): Promise<void> {
  const asiento = {
    cuando: FieldValue.serverTimestamp(),
    puerta,
    persona: persona ?? 'sin-sesion',
    paso: rechazo.paso,
    motivo: rechazo.motivo,
    campo: rechazo.campo ?? null,
    sospechoso: rechazo.sospechoso,
    huella: zemoHuella(entrada),
    caduca: new Date(Date.now() + ZEMO_DIAS_RETENCION * 86_400_000),
  };
  // Registro estructurado sin datos de la entrada; sirve para alertas en Cloud Logging.
  logger.warn('intento-detenido', { puerta, paso: rechazo.paso, motivo: rechazo.motivo, sospechoso: rechazo.sospechoso });
  if (!persistir) return;
  try {
    await brulAlmacen.collection(brulAcervos.bitacoraSeguridad).add(asiento);
  } catch (falla) {
    logger.error('bitacora-seguridad-no-escrita', { puerta, error: String(falla) });
  }
}
