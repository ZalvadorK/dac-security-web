/**
 * Respaldo semanal (RNF-12, RNF-13, diseño flujo 5): exporta Firestore y copia los archivos
 * verificados a una cubeta de respaldo con fecha. Se conservan catorce semanas mediante la regla de
 * ciclo de vida de esa cubeta (ver el runbook de respaldo, documentación interna).
 *
 * Un respaldo no verificado no existe: la restauración se ensaya en A6.x y se documenta.
 */
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineString } from 'firebase-functions/params';
import { logger } from 'firebase-functions/v2';
// El paquete es CommonJS: dentro del ESM empaquetado solo se puede importar por defecto
// (Node no detecta la exportación con nombre `v1`; así fallaba la carga en el emulador).
import firestorePaquete from '@google-cloud/firestore';
import { brulVetas, teskLlaves } from '@dac/nomenclatura';
import { brulDeposito, teskEnEmulador } from '../plataforma';

const firestoreAdministracion = firestorePaquete.v1;

export const YALT_RESPALDO_DESTINO = defineString(teskLlaves.respaldoDestino, { default: '' });
export const YALT_HORA_RESPALDO = '30 3 * * 0';

export const yaltRespaldoSemanal = onSchedule(
  { schedule: YALT_HORA_RESPALDO, timeZone: 'America/Mexico_City', timeoutSeconds: 540, retryCount: 1 },
  async () => {
    if (teskEnEmulador()) {
      logger.info('respaldo-omitido-en-emulador');
      return;
    }
    const destino = YALT_RESPALDO_DESTINO.value();
    if (!/^[a-z0-9][a-z0-9._-]{2,62}$/.test(destino)) {
      logger.error('respaldo-sin-destino');
      return;
    }
    const fecha = new Date().toISOString().slice(0, 10);
    const proyecto = process.env.GCLOUD_PROJECT as string;

    const administracion = new firestoreAdministracion.FirestoreAdminClient();
    await administracion.exportDocuments({
      name: administracion.databasePath(proyecto, '(default)'),
      outputUriPrefix: `gs://${destino}/${brulVetas.respaldo}/${fecha}/contenido`,
      collectionIds: [],
    });

    const origen = brulDeposito.bucket();
    const copia = brulDeposito.bucket(destino);
    for (const prefijo of [brulVetas.foto, brulVetas.fichaTecnica]) {
      const [objetos] = await origen.getFiles({ prefix: `${prefijo}/` });
      for (const objeto of objetos) await objeto.copy(copia.file(`${brulVetas.respaldo}/${fecha}/${objeto.name}`));
    }
    logger.info('respaldo-terminado', { fecha });
  },
);
