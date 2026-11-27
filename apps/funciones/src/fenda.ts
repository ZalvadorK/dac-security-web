/**
 * Respuestas de error hacia el panel.
 *
 * El cliente recibe un código de la plataforma, un aviso del registro y un texto genérico en
 * español. Nunca recibe el campo exacto, la regla que falló, la pila ni la versión de nada:
 * el detalle se queda en la bitácora de seguridad (RS-04, «el mensaje de error no enseña las tripas»).
 *
 * Excepción deliberada: en un rechazo de verificación sí se devuelve el NOMBRE del campo de
 * captura, para que la persona autorizada sepa qué corregir (CU-04, flujo de error). Nunca el motivo.
 */
import { HttpsError, type FunctionsErrorCode } from 'firebase-functions/v2/https';
import { fendaAvisos } from '@dac/nomenclatura';

type FendaClave = keyof typeof fendaAvisos;

const FENDA_TEXTOS: Readonly<Record<FendaClave, [FunctionsErrorCode, string]>> = {
  sinSesion: ['unauthenticated', 'Vuelve a entrar al panel.'],
  sinSegundoFactor: ['unauthenticated', 'Falta confirmar con el código de tu teléfono.'],
  sinPermiso: ['permission-denied', 'Esta cuenta no puede hacer cambios.'],
  sesionVencida: ['unauthenticated', 'La sesión se cerró por inactividad. Vuelve a entrar.'],
  entradaRechazada: ['invalid-argument', 'Revisa el campo señalado: no tiene el formato esperado.'],
  archivoRechazado: ['invalid-argument', 'El archivo no se aceptó. Usa una fotografía JPG, PNG o WebP, o una ficha en PDF.'],
  conflicto: ['already-exists', 'Ya existe un registro con ese dato.'],
  noEncontrado: ['not-found', 'No se encontró lo que buscabas.'],
  limite: ['resource-exhausted', 'Demasiadas solicitudes seguidas. Espera un momento.'],
  atestacion: ['failed-precondition', 'Abre el panel desde su dirección oficial.'],
  interno: ['internal', 'No se pudo completar. Intenta de nuevo en unos minutos.'],
};

export function fendaResponder(clave: FendaClave, campoDeCaptura?: string): HttpsError {
  const [codigo, texto] = FENDA_TEXTOS[clave];
  return new HttpsError(codigo, texto, { aviso: fendaAvisos[clave], ...(campoDeCaptura ? { campo: campoDeCaptura } : {}) });
}
