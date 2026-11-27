/**
 * PASO 3 · ESCRITURA (ADR-0007).
 *
 * - Recibe solo un `QuimAvalado`; la entrada original nunca llega aquí.
 * - Escribe el cambio y su asiento de bitácora en UNA transacción: o quedan los dos, o ninguno.
 * - Idempotente: la clave de operación se guarda como huella; un reintento devuelve el resultado
 *   anterior sin repetir efectos (fábrica, Redes: «idempotencia o duplicados»).
 * - Nada se borra: los cambios de estado son campos, no eliminaciones (P5).
 */
import { createHash } from 'node:crypto';
import { FieldValue, type DocumentData, type Transaction } from 'firebase-admin/firestore';
import { brulAcervos } from '@dac/nomenclatura';
import type { QuimAvalado } from '@dac/dominio';
import { brulAlmacen } from '../plataforma';
import type { TeskContexto } from '../identidad/tesk';

export const ASEN_HUELLA_DIAS = 7;

export interface AsenPlan {
  /** Colección destino (valor del registro brulAcervos). */
  readonly coleccion: string;
  /** Nombre del dominio para la bitácora (ficha, promocion…), nunca el nombre de la colección. */
  readonly acervo: string;
  /** Documento a crear (null) o modificar (id opaco). */
  readonly id: string | null;
  /** Campos a escribir, ya derivados del dato avalado. */
  readonly campos: DocumentData;
  /** Operación para la bitácora. */
  readonly operacion: 'alta' | 'cambio' | 'estado' | 'reversion' | 'archivo' | 'publicacion';
  /** Solo para documentos con identificador cerrado (sucursales): crear si aún no existe. */
  readonly crearSiFalta?: boolean;
}

export interface AsenResultado {
  readonly id: string;
  readonly repetida: boolean;
}

/** Diferencias campo por campo, con el valor anterior (RF-28: «qué cambió y cuál era el valor anterior»). */
export function asenDiferencias(antes: DocumentData | undefined, despues: DocumentData): Record<string, { antes: unknown; despues: unknown }> {
  const cambios: Record<string, { antes: unknown; despues: unknown }> = {};
  for (const [campo, valor] of Object.entries(despues)) {
    const previo = antes?.[campo] ?? null;
    if (JSON.stringify(previo) !== JSON.stringify(valor)) cambios[campo] = { antes: previo, despues: valor };
  }
  return cambios;
}

function asenRefHuella(persona: string, acervo: string, claveOperacion: string) {
  const huellaId = createHash('sha256').update(`${persona}:${acervo}:${claveOperacion}`).digest('hex').slice(0, 40);
  return brulAlmacen.collection(brulAcervos.huellaOperacion).doc(huellaId);
}

/**
 * Consulta previa de la huella: un reenvío del mismo sobre responde
 * «repetida» antes de correr reglas que ya no se cumplirían (el modelo ya existe, la transición ya
 * ocurrió) y que dejarían un rechazo falso en la bitácora de seguridad. La transacción del paso 3
 * vuelve a consultarla: esta lectura solo adelanta la respuesta, no sustituye a la otra.
 */
export async function asenHuellaPrevia(persona: string, acervo: string, claveOperacion: string): Promise<AsenResultado | null> {
  const previa = await asenRefHuella(persona, acervo, claveOperacion).get();
  return previa.exists ? { id: previa.get('id') as string, repetida: true } : null;
}

/** Identificador de 20 caracteres derivado de la clave de operación: un reenvío reusa el mismo nombre de objeto. */
export function asenIdDeOperacion(persona: string, acervo: string, claveOperacion: string): string {
  return createHash('sha256').update(`${persona}:${acervo}:objeto:${claveOperacion}`).digest('hex').slice(0, 20);
}

/**
 * Ejecuta el paso 3. `avalado` se exige por tipo aunque el plan ya venga derivado de él: así nadie
 * puede invocar la escritura sin haber pasado por la verificación.
 */
export async function asenGuardarConHuella<T>(
  avalado: QuimAvalado<T>,
  esquemaEsperado: string,
  plan: AsenPlan,
  quien: TeskContexto,
  claveOperacion: string,
  invariante?: (tx: Transaction) => Promise<string | null>,
): Promise<AsenResultado> {
  if (avalado.esquema !== esquemaEsperado) throw new Error('esquema-no-coincide');

  const refHuella = asenRefHuella(quien.persona, plan.acervo, claveOperacion);
  const coleccion = brulAlmacen.collection(plan.coleccion);
  const refDoc = plan.id ? coleccion.doc(plan.id) : coleccion.doc();
  const refBitacora = brulAlmacen.collection(brulAcervos.bitacora).doc();

  return brulAlmacen.runTransaction(async (tx) => {
    const previa = await tx.get(refHuella);
    if (previa.exists) return { id: previa.get('id') as string, repetida: true };

    const actual = await tx.get(refDoc);
    if (plan.id && !actual.exists && !plan.crearSiFalta) throw new Error('no-encontrado');

    // Invariantes que dependen de otros documentos (p. ej. modelo único), revisadas dentro de la transacción.
    if (invariante) {
      const culpable = await invariante(tx);
      if (culpable) throw new Error(`invariante:${culpable}`);
    }

    const antes = actual.exists ? actual.data() : undefined;
    const sello = {
      ...plan.campos,
      actualizado: FieldValue.serverTimestamp(),
      actualizadoPor: quien.persona,
      ...(actual.exists ? {} : { creado: FieldValue.serverTimestamp() }),
    };
    tx.set(refDoc, sello, { merge: true });
    tx.set(refBitacora, {
      cuando: FieldValue.serverTimestamp(),
      quien: quien.persona,
      correo: quien.correo,
      acervo: plan.acervo,
      documento: refDoc.id,
      operacion: plan.operacion,
      cambios: asenDiferencias(antes, plan.campos),
      claveOperacion,
    });
    tx.create(refHuella, {
      id: refDoc.id,
      cuando: FieldValue.serverTimestamp(),
      caduca: new Date(Date.now() + ASEN_HUELLA_DIAS * 86_400_000),
    });
    return { id: refDoc.id, repetida: false };
  });
}
