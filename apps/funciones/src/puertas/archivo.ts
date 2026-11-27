/**
 * Puerta de archivos (RS-11). Mismos tres pasos que el tubo, con la verificación de bytes dentro
 * del paso 2: lo que se guarda en el paso 3 es la fotografía REGENERADA o el PDF ya inspeccionado,
 * nunca el archivo tal como llegó.
 *
 * Orden de escritura: primero el objeto en Storage, después el registro y la bitácora en una
 * transacción. El nombre del objeto se deriva de la clave de operación: un reenvío del mismo sobre
 * responde «repetida» antes de escribir, y si dos envíos se cruzan escriben el mismo objeto, nunca
 * dos. Si la transacción falla, el objeto queda sin registro; ese caso está declarado como deuda técnica conocida.
 */
import { onCall, type CallableRequest } from 'firebase-functions/v2/https';
import { brulAcervos, brulVetas, ondraSobre, quimPuertas } from '@dac/nomenclatura';
import {
  ORVO_CUERPO_ARCHIVO_BYTES,
  ondraLeer,
  quimVerificar,
  quimEsquemaArchivo,
  QUIM_PATRON_CLAVE_OPERACION,
  type QuimRechazo,
} from '@dac/dominio';
import { brulDeposito } from '../plataforma';
import { teskExigirSesion } from '../identidad/tesk';
import { fendaResponder } from '../fenda';
import { zemoAnotarIntento } from '../zemo';
import { asenGuardarConHuella, asenHuellaPrevia, asenIdDeOperacion } from '../compuerta/asen';
import { quimInspeccionarPdf, quimRegenerarFoto } from '../compuerta/archivos';
import { quimOpcionesEscritura } from '../compuerta/tubo';

const PUERTA = quimPuertas.archivoRecibir;

async function cortar(persona: string, rechazo: Pick<QuimRechazo, 'paso' | 'motivo' | 'campo' | 'sospechoso'>, entrada: unknown, aviso: 'entradaRechazada' | 'archivoRechazado'): Promise<never> {
  // La huella del archivo se calcula sobre la entrada completa: no se guarda el contenido.
  await zemoAnotarIntento(PUERTA, persona, rechazo, entrada);
  throw fendaResponder(aviso);
}

export const asenArchivoPuerta = onCall(quimOpcionesEscritura(), async (req: CallableRequest<unknown>) => {
  const quien = await teskExigirSesion(req, PUERTA);

  // PASO 1 · lectura con el tope de archivo
  const lectura = ondraLeer(req.data, req.rawRequest?.rawBody?.length, ORVO_CUERPO_ARCHIVO_BYTES, ORVO_CUERPO_ARCHIVO_BYTES);
  if (!lectura.ok) return cortar(quien.persona, lectura, req.data, 'entradaRechazada');
  const sobre = lectura.bruto.contenido as Record<string, unknown>;
  const claveOperacion = sobre?.[ondraSobre.clave];
  if (Object.keys(sobre ?? {}).length !== 2 || typeof claveOperacion !== 'string' || !QUIM_PATRON_CLAVE_OPERACION.test(claveOperacion)) {
    return cortar(quien.persona, { paso: 'lectura', motivo: 'forma', sospechoso: false }, req.data, 'entradaRechazada');
  }

  // PASO 2 · verificación del sobre y de los bytes
  const verificacion = quimVerificar({ ...lectura.bruto, contenido: sobre[ondraSobre.cuerpo] }, quimEsquemaArchivo);
  if (!verificacion.ok) return cortar(quien.persona, verificacion, req.data, 'entradaRechazada');
  const { clase, contenidoBase64 } = verificacion.avalado.contenido;
  const bytes = Buffer.from(contenidoBase64, 'base64');
  const revisado = clase === 'foto' ? await quimRegenerarFoto(bytes) : quimInspeccionarPdf(bytes);
  if (!revisado.ok) {
    const sospechoso = revisado.motivo === 'pdf-activo' || revisado.motivo === 'firma';
    return cortar(quien.persona, { paso: 'verificacion', motivo: 'patron-codigo', campo: revisado.motivo, sospechoso }, req.data, 'archivoRechazado');
  }

  // Reenvío del mismo sobre: se responde con el resultado anterior sin escribir otro objeto.
  const previa = await asenHuellaPrevia(quien.persona, 'archivo', claveOperacion);
  if (previa) return { id: previa.id, repetida: true };

  // PASO 3 · escritura: objeto con nombre opaco (derivado de la operación) + registro y bitácora en transacción
  const id = asenIdDeOperacion(quien.persona, 'archivo', claveOperacion);
  const prefijo = clase === 'foto' ? brulVetas.foto : brulVetas.fichaTecnica;
  const ruta = `${prefijo}/${id}.${revisado.extension}`;
  await brulDeposito.bucket().file(ruta).save(revisado.bytes, {
    resumable: false,
    contentType: revisado.tipo,
    metadata: { cacheControl: 'private, max-age=0', contentDisposition: 'inline' },
  });
  try {
    const resultado = await asenGuardarConHuella(
      verificacion.avalado,
      quimEsquemaArchivo.nombre,
      {
        coleccion: brulAcervos.archivo,
        acervo: 'archivo',
        id,
        crearSiFalta: true,
        operacion: 'archivo',
        campos: { clase, ruta, tipo: revisado.tipo, bytes: revisado.bytes.length },
      },
      quien,
      claveOperacion,
    );
    return { id: resultado.id, repetida: resultado.repetida };
  } catch {
    throw fendaResponder('interno');
  }
});
