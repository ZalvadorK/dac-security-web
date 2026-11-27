/**
 * Publicar, revertir y reconstrucción programada (RF-21, RF-29, RF-30, CU-08, diseño flujos 3 y 4).
 *
 * El sitio público es estático: publicar significa pedir una reconstrucción. En F2 (local) la
 * petición queda registrada y la atiende `npm run yalt:local`; en F4 se dispara Cloud Build o
 * GitHub Actions con un secreto de Secret Manager. Ninguna de estas puertas toca el sitio público.
 */
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret, defineString } from 'firebase-functions/params';
import { logger } from 'firebase-functions/v2';
import { FieldValue } from 'firebase-admin/firestore';
import { brulAcervos, quimPuertas, teskLlaves } from '@dac/nomenclatura';
import { ORVO_CUERPO_BYTES, quimEsquemaPublicar, quimEsquemaRevertir } from '@dac/dominio';
import { brulAlmacen, teskEnEmulador } from '../plataforma';
import { quimTubo } from '../compuerta/tubo';
import { quimFichaSinPaquetePublicado, quimFichasPublicadas } from './contenido';

export const YALT_DISPARO_SECRETO = defineSecret(teskLlaves.disparoSecreto);
export const YALT_DISPARO_DESTINO = defineString(teskLlaves.disparoDestino, { default: '' });
export const YALT_HORA_DIARIA = '10 0 * * *';
export const YALT_ZONA = 'America/Mexico_City';

/** Pide una reconstrucción. Nunca envía contenido: solo la orden y un identificador. */
export async function yaltPedirReconstruccion(origen: string, solicitud: string): Promise<void> {
  if (teskEnEmulador()) {
    logger.info('reconstruccion-local-pendiente', { origen, solicitud });
    return;
  }
  const destino = YALT_DISPARO_DESTINO.value();
  if (!destino.startsWith('https://')) {
    logger.error('reconstruccion-sin-destino', { origen });
    return;
  }
  const respuesta = await fetch(destino, {
    method: 'POST',
    headers: { authorization: `Bearer ${YALT_DISPARO_SECRETO.value()}`, 'content-type': 'application/json' },
    body: JSON.stringify({ origen, solicitud }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!respuesta.ok) logger.error('reconstruccion-rechazada', { origen, estado: respuesta.status });
}

export const yaltPublicarPuerta = quimTubo({
  puerta: quimPuertas.publicarSitio,
  esquema: quimEsquemaPublicar,
  tope: ORVO_CUERPO_BYTES,
  planear: ({ contenido: p }) => ({
    coleccion: brulAcervos.publicacion,
    acervo: 'publicacion',
    id: null,
    operacion: 'publicacion',
    campos: { motivo: p.motivo, estado: 'solicitada' },
  }),
  opciones: { secrets: [YALT_DISPARO_SECRETO] },
  despues: async (resultado) => yaltPedirReconstruccion('panel', resultado.id),
});

/**
 * Revertir: restaura los valores «antes» de un asiento de bitácora. La restauración es una escritura
 * nueva que deja su propio asiento; la historia nunca se reescribe.
 */
export const yaltRevertirPuerta = quimTubo({
  puerta: quimPuertas.revertir,
  esquema: quimEsquemaRevertir,
  tope: ORVO_CUERPO_BYTES,
  reglasConDatos: async (r) => {
    const asiento = await brulAlmacen.collection(brulAcervos.bitacora).doc(r.registro).get();
    if (!asiento.exists) return 'registro';
    const acervo = asiento.get('acervo') as string;
    if (!['ficha', 'promocion', 'articulo', 'trabajo', 'comentario', 'sucursal', 'paquete'].includes(acervo)) return 'registro';
    // La reversión no puede dejar un paquete publicado con fichas ocultas, ni ocultar una ficha de un paquete publicado.
    const cambios = (asiento.get('cambios') ?? {}) as Record<string, { antes: unknown }>;
    const actual = await brulAlmacen.collection(brulAcervos[acervo as keyof typeof brulAcervos]).doc(asiento.get('documento') as string).get();
    const estadoFinal = 'estado' in cambios ? cambios.estado!.antes : actual.get('estado');
    if (acervo === 'paquete' && estadoFinal === 'publicado') {
      const fichasFinales = ('fichas' in cambios ? cambios.fichas!.antes : actual.get('fichas')) as string[] | undefined;
      if (!(await quimFichasPublicadas(fichasFinales ?? []))) return 'registro';
    }
    if (acervo === 'ficha' && actual.get('estado') === 'publicado' && estadoFinal !== 'publicado' && !(await quimFichaSinPaquetePublicado(actual.id))) return 'registro';
    return null;
  },
  planear: async ({ contenido: r }) => {
    const asiento = await brulAlmacen.collection(brulAcervos.bitacora).doc(r.registro).get();
    const acervo = asiento.get('acervo') as keyof typeof brulAcervos;
    const cambios = (asiento.get('cambios') ?? {}) as Record<string, { antes: unknown }>;
    const campos = Object.fromEntries(Object.entries(cambios).map(([campo, c]) => [campo, c.antes ?? null]));
    return {
      coleccion: brulAcervos[acervo],
      acervo,
      id: asiento.get('documento') as string,
      operacion: 'reversion' as const,
      campos,
    };
  },
});

/** Reconstrucción diaria 00:10 (Ciudad de México): retira del sitio las promociones vencidas (CA-11). */
export const yaltReconstruccionDiaria = onSchedule(
  { schedule: YALT_HORA_DIARIA, timeZone: YALT_ZONA, secrets: [YALT_DISPARO_SECRETO], retryCount: 2 },
  async () => {
    const ref = await brulAlmacen.collection(brulAcervos.publicacion).add({
      motivo: 'reconstruccion-diaria',
      estado: 'solicitada',
      creado: FieldValue.serverTimestamp(),
      actualizadoPor: 'programada',
    });
    await yaltPedirReconstruccion('programada', ref.id);
  },
);
