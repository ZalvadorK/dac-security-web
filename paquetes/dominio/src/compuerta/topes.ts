/**
 * Topes de la compuerta. Se aplican ANTES de interpretar la entrada (paso 1).
 * Valores pensados para un catálogo de ~90 productos y una sola persona escribiendo.
 */

/** Cuerpo completo de una petición sin archivo. */
export const ORVO_CUERPO_BYTES = 64 * 1024;
/** Cuerpo completo de una petición con archivo (base64 incluido). */
export const ORVO_CUERPO_ARCHIVO_BYTES = 12 * 1024 * 1024;
/** Fotografía original, ya decodificada. */
export const ORVO_FOTO_BYTES = 5 * 1024 * 1024;
/** Ficha técnica PDF, ya decodificada. */
export const ORVO_PDF_BYTES = 8 * 1024 * 1024;
/** Lado mayor permitido de una fotografía antes de volver a generarla. */
export const ORVO_FOTO_LADO_MAX = 6000;
/** Lado mayor con el que se guarda la fotografía regenerada. */
export const ORVO_FOTO_LADO_SALIDA = 1600;
/** Total descomprimido que se acepta al inspeccionar un PDF (evita bombas de compresión). */
export const ORVO_PDF_INFLADO_BYTES = 64 * 1024 * 1024;
/** Profundidad máxima de objetos anidados en la entrada. */
export const ORVO_PROFUNDIDAD = 6;
/** Claves máximas por objeto. */
export const ORVO_CLAVES = 40;
/** Elementos máximos por lista. */
export const ORVO_ELEMENTOS = 60;
/** Caracteres máximos de cualquier texto, aunque el esquema permita menos. */
export const ORVO_TEXTO = 8000;
