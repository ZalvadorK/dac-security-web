/**
 * Tubo de los tres pasos: la ÚNICA forma de construir una puerta que escribe.
 *
 *   identidad (tesk) → 1 lectura (ondra) → 2 verificación (quim + reglas con datos) → 3 escritura (asen)
 *
 * Una puerta solo declara su esquema, sus reglas de solo lectura y cómo se convierte el dato avalado
 * en un plan de escritura. El orden, los cortes y la bitácora de seguridad los impone el tubo; ninguna
 * puerta puede saltarse un paso porque no tiene acceso a la entrada cruda después del paso 1.
 */
import { onCall, type CallableOptions, type CallableRequest } from 'firebase-functions/v2/https';
import type { Transaction } from 'firebase-admin/firestore';
import { ondraSobre } from '@dac/nomenclatura';
import {
  ondraLeer,
  quimVerificar,
  QUIM_PATRON_CLAVE_OPERACION,
  type QuimAvalado,
  type QuimEsquema,
  type QuimRechazo,
} from '@dac/dominio';
import { teskEnEmulador } from '../plataforma';
import { teskExigirSesion, type TeskContexto } from '../identidad/tesk';
import { fendaResponder } from '../fenda';
import { zemoAnotarIntento } from '../zemo';
import { asenGuardarConHuella, asenHuellaPrevia, type AsenPlan, type AsenResultado } from './asen';

export interface QuimDeclaracion<T> {
  /** Nombre interno de la puerta para la bitácora (el del registro quimPuertas). */
  readonly puerta: string;
  readonly esquema: QuimEsquema<T>;
  /** Tope de bytes del cuerpo completo. */
  readonly tope: number;
  /** Reglas que necesitan leer datos (siguen siendo verificación: no escriben nada). */
  readonly reglasConDatos?: (dato: Readonly<T>) => Promise<string | null>;
  /** Paso 3: cómo se convierte el dato avalado en un plan de escritura. */
  readonly planear: (avalado: QuimAvalado<T>, quien: TeskContexto) => Promise<AsenPlan> | AsenPlan;
  /** Invariante revisada dentro de la transacción (por ejemplo, modelo único). */
  readonly invariante?: (avalado: QuimAvalado<T>, tx: Transaction, plan: AsenPlan) => Promise<string | null>;
  /** Opciones adicionales de la plataforma (p. ej. secretos). Nunca pueden apagar la atestación. */
  readonly opciones?: Pick<CallableOptions, 'secrets' | 'timeoutSeconds' | 'memory'>;
  /** Trabajo posterior a la escritura que no altera datos de dominio (p. ej. pedir reconstrucción). */
  readonly despues?: (resultado: AsenResultado, avalado: QuimAvalado<T>, quien: TeskContexto) => Promise<void>;
}

/** Opciones comunes de toda puerta de escritura: atestación obligatoria y de un solo uso. */
export function quimOpcionesEscritura(): CallableOptions {
  const enEmulador = teskEnEmulador();
  return { enforceAppCheck: !enEmulador, consumeAppCheckToken: !enEmulador, cors: false };
}

/** Opciones comunes de toda puerta de lectura. */
export function quimOpcionesLectura(): CallableOptions {
  return { enforceAppCheck: !teskEnEmulador(), cors: false };
}

async function quimCortar(puerta: string, persona: string, rechazo: QuimRechazo, entrada: unknown): Promise<never> {
  await zemoAnotarIntento(puerta, persona, rechazo, entrada);
  throw fendaResponder('entradaRechazada', rechazo.paso === 'verificacion' ? rechazo.campo : undefined);
}

export function quimTubo<T>(decl: QuimDeclaracion<T>) {
  return onCall({ ...decl.opciones, ...quimOpcionesEscritura() }, async (req: CallableRequest<unknown>) => {
    // Identidad: no lee la entrada de la operación.
    const quien = await teskExigirSesion(req, decl.puerta);

    // PASO 1 · lectura del sobre completo, con tope ANTES de recorrerlo.
    const bytesCrudos = req.rawRequest?.rawBody?.length;
    const lectura = ondraLeer(req.data, bytesCrudos, decl.tope);
    if (!lectura.ok) return quimCortar(decl.puerta, quien.persona, lectura, req.data);

    const sobre = lectura.bruto.contenido as Record<string, unknown> | null;
    const claves = sobre && typeof sobre === 'object' ? Object.keys(sobre) : [];
    const claveOperacion = sobre?.[ondraSobre.clave];
    const sobreValido =
      claves.length === 2 &&
      claves.includes(ondraSobre.clave) &&
      claves.includes(ondraSobre.cuerpo) &&
      typeof claveOperacion === 'string' &&
      QUIM_PATRON_CLAVE_OPERACION.test(claveOperacion);
    if (!sobreValido) {
      return quimCortar(decl.puerta, quien.persona, { ok: false, paso: 'lectura', motivo: 'forma', sospechoso: false }, req.data);
    }

    // PASO 2 · verificación con lista blanca + segunda capa + reglas.
    const cuerpo = { ...lectura.bruto, contenido: (sobre as Record<string, unknown>)[ondraSobre.cuerpo] };
    const verificacion = quimVerificar(cuerpo, decl.esquema);
    if (!verificacion.ok) return quimCortar(decl.puerta, quien.persona, verificacion, req.data);
    const plan = await decl.planear(verificacion.avalado, quien);
    // Un reenvío del mismo sobre responde con el resultado anterior antes de volver a correr las reglas.
    const previa = await asenHuellaPrevia(quien.persona, plan.acervo, claveOperacion as string);
    if (previa) return { id: previa.id, repetida: true };
    if (decl.reglasConDatos) {
      const culpable = await decl.reglasConDatos(verificacion.avalado.contenido);
      if (culpable) {
        return quimCortar(decl.puerta, quien.persona, { ok: false, paso: 'verificacion', motivo: 'regla-negocio', campo: culpable, sospechoso: false }, req.data);
      }
    }

    // PASO 3 · escritura con el dato avalado; la entrada original ya no está en juego.
    let resultado: AsenResultado;
    try {
      resultado = await asenGuardarConHuella(
        verificacion.avalado,
        decl.esquema.nombre,
        plan,
        quien,
        claveOperacion as string,
        decl.invariante ? (tx) => decl.invariante!(verificacion.avalado, tx, plan) : undefined,
      );
    } catch (falla) {
      const texto = String((falla as Error)?.message ?? falla);
      if (texto === 'no-encontrado') throw fendaResponder('noEncontrado');
      if (texto.startsWith('invariante:')) throw fendaResponder('conflicto', texto.slice('invariante:'.length));
      throw fendaResponder('interno');
    }
    if (decl.despues && !resultado.repetida) await decl.despues(resultado, verificacion.avalado, quien);
    return { id: resultado.id, repetida: resultado.repetida };
  });
}
