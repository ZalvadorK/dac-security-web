/**
 * PASO 1 · LECTURA (ADR-0007).
 *
 * - Aplica el tope de tamaño antes de recorrer nada.
 * - Trata la entrada como dato: nunca la evalúa ni la ejecuta.
 * - Normaliza Unicode (NFC) y rechaza caracteres de control (salvo salto de línea y tabulador).
 * - Rechaza claves que permiten contaminar prototipos (`__proto__`, `constructor`, `prototype`).
 * - Limita profundidad, número de claves y largo de listas.
 *
 * El resultado es un `OndraBruto`: todavía no confiable. Solo el paso 2 lo convierte en avalado.
 */
import { ORVO_CLAVES, ORVO_ELEMENTOS, ORVO_PROFUNDIDAD, ORVO_TEXTO } from './topes';
import type { OndraBruto, OndraResultado, QuimRechazo } from './tipos';

const ONDRA_CLAVES_VEDADAS = new Set(['__proto__', 'constructor', 'prototype']);
// Controles C0 (salvo \t y \n), DEL, C1, separadores de línea Unicode y marcas bidireccionales.
const ONDRA_CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069\uFEFF]/;

class OndraCorte extends Error {
  constructor(readonly rechazo: QuimRechazo) {
    super(rechazo.motivo);
  }
}

const cortar = (motivo: QuimRechazo['motivo'], campo?: string): never => {
  throw new OndraCorte({ ok: false, paso: 'lectura', motivo, campo, sospechoso: motivo === 'clave-prohibida' });
};

function ondraCopiar(valor: unknown, ruta: string, nivel: number, textoMax: number): unknown {
  if (nivel > ORVO_PROFUNDIDAD) cortar('profundidad', ruta);
  if (valor === null || typeof valor === 'boolean') return valor;
  if (typeof valor === 'number') {
    if (!Number.isFinite(valor)) cortar('tipo', ruta);
    return valor;
  }
  if (typeof valor === 'string') {
    if (valor.length > textoMax) cortar('longitud', ruta);
    const normal = valor.normalize('NFC').replace(/\r\n?/g, '\n');
    if (ONDRA_CONTROL.test(normal)) cortar('control', ruta);
    return normal;
  }
  if (Array.isArray(valor)) {
    if (valor.length > ORVO_ELEMENTOS) cortar('longitud', ruta);
    return valor.map((v, i) => ondraCopiar(v, `${ruta}[${i}]`, nivel + 1, textoMax));
  }
  if (typeof valor === 'object') {
    const proto = Object.getPrototypeOf(valor);
    if (proto !== Object.prototype && proto !== null) cortar('forma', ruta);
    const claves = Object.keys(valor as object);
    if (claves.length > ORVO_CLAVES) cortar('longitud', ruta);
    // Objeto sin prototipo: ninguna clave puede alcanzar Object.prototype.
    const limpio: Record<string, unknown> = Object.create(null);
    for (const clave of claves) {
      if (ONDRA_CLAVES_VEDADAS.has(clave)) cortar('clave-prohibida', `${ruta}.${clave}`);
      if (clave.length > 64 || ONDRA_CONTROL.test(clave)) cortar('forma', ruta);
      limpio[clave] = ondraCopiar((valor as Record<string, unknown>)[clave], ruta ? `${ruta}.${clave}` : clave, nivel + 1, textoMax);
    }
    return limpio;
  }
  // undefined, funciones, símbolos, bigint: nada de eso es un dato aceptable.
  return cortar('tipo', ruta);
}

/**
 * Lee una entrada ya decodificada como JSON por la plataforma.
 * @param entrada       objeto recibido
 * @param bytesCrudos   tamaño del cuerpo original tal como llegó por la red (si se conoce)
 * @param tope          bytes máximos aceptados para esta operación
 * @param textoMax      caracteres máximos de cualquier texto. Por omisión ORVO_TEXTO; solo la puerta de
 *                      archivos lo sube, porque una fotografía en base64 es un texto largo (el tope de
 *                      bytes del cuerpo completo sigue aplicando antes de recorrer nada).
 */
export function ondraLeer(entrada: unknown, bytesCrudos: number | undefined, tope: number, textoMax: number = ORVO_TEXTO): OndraResultado {
  const medidos = bytesCrudos ?? ondraMedir(entrada);
  if (medidos > tope) return { ok: false, paso: 'lectura', motivo: 'tamano', sospechoso: false };
  try {
    const contenido = ondraCopiar(entrada, '', 0, textoMax);
    return { ok: true, bruto: { contenido, bytes: medidos } as unknown as OndraBruto };
  } catch (e) {
    if (e instanceof OndraCorte) return e.rechazo;
    return { ok: false, paso: 'lectura', motivo: 'forma', sospechoso: false };
  }
}

/** Tamaño aproximado en bytes de una entrada sin cuerpo crudo disponible. */
export function ondraMedir(entrada: unknown): number {
  try {
    return new TextEncoder().encode(JSON.stringify(entrada) ?? '').length;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}
