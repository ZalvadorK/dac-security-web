/**
 * Lecturas del panel. Las reglas niegan la lectura directa incluso al panel (P2), así que toda
 * consulta pasa por aquí: misma identidad, misma lectura con tope y misma lista blanca de entrada.
 * No escriben datos de dominio.
 */
import { onCall, type CallableRequest } from 'firebase-functions/v2/https';
import { brulAcervos, quimPuertas } from '@dac/nomenclatura';
import { ORVO_CUERPO_BYTES, ondraLeer, quimVerificar, quimEsquemaListar, type QuimEsquema } from '@dac/dominio';
import { brulAlmacen } from '../plataforma';
import { teskExigirSesion } from '../identidad/tesk';
import { fendaResponder } from '../fenda';
import { zemoAnotarIntento } from '../zemo';
import { quimOpcionesLectura } from '../compuerta/tubo';

export const ORVO_PAGINA = 50;

const ACERVOS_LEGIBLES = {
  ficha: brulAcervos.ficha,
  promocion: brulAcervos.promocion,
  articulo: brulAcervos.articulo,
  trabajo: brulAcervos.trabajo,
  comentario: brulAcervos.comentario,
  sucursal: brulAcervos.sucursal,
  paquete: brulAcervos.paquete,
} as const;

/** Paso 1 y 2 para lecturas: la entrada de una consulta también es entrada no confiable. */
async function quimEntradaDeLectura<T>(req: CallableRequest<unknown>, puerta: string, persona: string, esquema: QuimEsquema<T>): Promise<Readonly<T>> {
  const lectura = ondraLeer(req.data, req.rawRequest?.rawBody?.length, ORVO_CUERPO_BYTES);
  if (!lectura.ok) {
    await zemoAnotarIntento(puerta, persona, lectura, req.data);
    throw fendaResponder('entradaRechazada');
  }
  const verificacion = quimVerificar(lectura.bruto, esquema);
  if (!verificacion.ok) {
    await zemoAnotarIntento(puerta, persona, verificacion, req.data);
    throw fendaResponder('entradaRechazada', verificacion.campo);
  }
  return verificacion.avalado.contenido;
}

export const quimListarPuerta = onCall(quimOpcionesLectura(), async (req) => {
  const quien = await teskExigirSesion(req, quimPuertas.listar);
  const consulta = await quimEntradaDeLectura(req, quimPuertas.listar, quien.persona, quimEsquemaListar);
  const coleccion = brulAlmacen.collection(ACERVOS_LEGIBLES[consulta.acervo as keyof typeof ACERVOS_LEGIBLES]);
  if (consulta.id) {
    // Lectura de un solo documento para el editor del panel.
    const uno = await coleccion.doc(consulta.id).get();
    if (!uno.exists) throw fendaResponder('noEncontrado');
    return { elementos: [{ id: uno.id, ...uno.data() }], siguiente: null };
  }
  let q = coleccion.orderBy('__name__').limit(ORVO_PAGINA);
  if (consulta.estado) q = q.where('estado', '==', consulta.estado);
  if (consulta.despuesDe) q = q.startAfter(consulta.despuesDe);
  const pagina = await q.get();
  return {
    elementos: pagina.docs.map((d) => ({ id: d.id, ...d.data() })),
    siguiente: pagina.size === ORVO_PAGINA ? pagina.docs[pagina.size - 1].id : null,
  };
});

interface BitacoraEntrada {
  despuesDe: string | null;
}
const quimEsquemaBitacora: QuimEsquema<BitacoraEntrada> = {
  nombre: 'bitacora-lectura',
  campos: { despuesDe: { tipo: 'id', opcional: true } },
};

/** ADM-07: bitácora de solo lectura, de lo más reciente a lo más antiguo. */
export const zemoBitacoraPuerta = onCall(quimOpcionesLectura(), async (req) => {
  const quien = await teskExigirSesion(req, quimPuertas.bitacoraLeer);
  const consulta = await quimEntradaDeLectura(req, quimPuertas.bitacoraLeer, quien.persona, quimEsquemaBitacora);
  let q = brulAlmacen.collection(brulAcervos.bitacora).orderBy('cuando', 'desc').limit(ORVO_PAGINA);
  if (consulta.despuesDe) {
    const ancla = await brulAlmacen.collection(brulAcervos.bitacora).doc(consulta.despuesDe).get();
    if (!ancla.exists) throw fendaResponder('noEncontrado');
    q = q.startAfter(ancla);
  }
  const pagina = await q.get();
  return {
    elementos: pagina.docs.map((d) => ({ id: d.id, ...d.data() })),
    siguiente: pagina.size === ORVO_PAGINA ? pagina.docs[pagina.size - 1].id : null,
  };
});

/** Pulso de actividad: el panel lo llama mientras hay interacción real (no en segundo plano). */
export const teskPulsoPuerta = onCall(quimOpcionesLectura(), async (req) => {
  await teskExigirSesion(req, quimPuertas.pulsoSesion);
  return { vigente: true };
});
