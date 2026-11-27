/**
 * Tipos de la regla de escritura en tres pasos (ADR-0007, Constitución P9).
 *
 *   Paso 1 · ondra  → produce `OndraBruto<T>`   (dato leído, todavía NO confiable)
 *   Paso 2 · quim   → produce `QuimAvalado<T>`  (dato verificado contra lista blanca)
 *   Paso 3 · asen   → solo acepta `QuimAvalado<T>`; nunca la entrada original
 *
 * Las marcas son símbolos únicos: un `OndraBruto` no puede pasarse donde se pide un
 * `QuimAvalado`, y nadie fuera de `quim.ts` puede fabricar un `QuimAvalado`. Es la versión
 * concreta del `NoVerificado<T>` / `Verificado<T>` que describe ADR-0007.
 */

declare const ondraMarca: unique symbol;
declare const quimMarca: unique symbol;

export interface OndraBruto<T = unknown> {
  readonly [ondraMarca]: true;
  readonly contenido: T;
  /** Tamaño de la entrada leída, en bytes, para la bitácora de seguridad. */
  readonly bytes: number;
}

export interface QuimAvalado<T> {
  readonly [quimMarca]: true;
  readonly contenido: Readonly<T>;
  /** Nombre del esquema que lo verificó: la escritura comprueba que coincide con la operación. */
  readonly esquema: string;
}

/** Motivo de un rechazo. Al cliente solo llega un aviso genérico; esto va a la bitácora de seguridad. */
export interface QuimRechazo {
  readonly ok: false;
  readonly paso: 'lectura' | 'verificacion';
  readonly motivo:
    | 'tamano'
    | 'forma'
    | 'profundidad'
    | 'control'
    | 'clave-prohibida'
    | 'campo-desconocido'
    | 'campo-faltante'
    | 'tipo'
    | 'longitud'
    | 'caracteres'
    | 'valor-cerrado'
    | 'rango'
    | 'regla-negocio'
    | 'patron-codigo';
  readonly campo?: string;
  /** Verdadero si la segunda capa reconoció una estructura de código o de inyección. */
  readonly sospechoso: boolean;
}

export type OndraResultado<T = unknown> = { readonly ok: true; readonly bruto: OndraBruto<T> } | QuimRechazo;
export type QuimResultado<T> = { readonly ok: true; readonly avalado: QuimAvalado<T> } | QuimRechazo;
