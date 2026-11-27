/**
 * PASO 2 · VERIFICACIÓN (ADR-0007).
 *
 * Compuerta: lista blanca por operación. Cada campo declara tipo, longitud, caracteres permitidos
 * y, cuando aplica, valores cerrados (P4). Un campo no declarado se rechaza. Después se aplican las
 * reglas de negocio de la operación. Como segunda capa, todo texto pasa por el detector de código.
 *
 * Si algo falla, la operación termina aquí: no se ejecuta ninguna línea del paso 3.
 * Solo este módulo puede fabricar un `QuimAvalado`.
 */
import { quimPareceCodigo } from './detector';
import type { OndraBruto, QuimAvalado, QuimRechazo, QuimResultado } from './tipos';

/* ---------------------------------------------------------------- patrones de caracteres */

/** Nombres y textos cortos: letras (con acentos), números, espacio y puntuación común del catálogo. */
export const QUIM_PATRON_LINEA = /^[\p{L}\p{M}\p{N} .,;:()\-/°×%"'¿?¡!+&#·–—]*$/u;
/** Párrafos: lo mismo que una línea, más saltos de línea. */
export const QUIM_PATRON_PARRAFO = /^[\p{L}\p{M}\p{N} .,;:()\-/°×%"'¿?¡!+&#·–—\n]*$/u;
/** Texto con formato mínimo de artículo: párrafos, listas con «- », **negritas** y [enlaces](https://…). */
export const QUIM_PATRON_ARTICULO = /^[\p{L}\p{M}\p{N} .,;:()\-/°×%"'¿?¡!+&#·–—\n*[\]]*$/u;
/** Modelo o clave del catálogo. */
export const QUIM_PATRON_MODELO = /^[A-Za-z0-9][A-Za-z0-9 .\-/]*$/;
/** Teléfono en formato nacional o internacional. */
export const QUIM_PATRON_TELEFONO = /^\+?[0-9][0-9 ()-]{8,18}[0-9]$/;
/** Identificador opaco de Firestore (20 caracteres). */
export const QUIM_PATRON_ID = /^[A-Za-z0-9]{20}$/;
/** Clave de operación para idempotencia. */
export const QUIM_PATRON_CLAVE_OPERACION = /^[A-Za-z0-9_-]{16,64}$/;
/** Fecha de calendario AAAA-MM-DD (se captura con selector, nunca tecleada; P4). */
export const QUIM_PATRON_FECHA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/* ---------------------------------------------------------------- definición de campos */

interface QuimBase {
  readonly opcional?: boolean;
}
export type QuimCampo =
  | (QuimBase & { readonly tipo: 'texto'; readonly min: number; readonly max: number; readonly patron: RegExp })
  | (QuimBase & { readonly tipo: 'opcion'; readonly valores: readonly string[] })
  | (QuimBase & { readonly tipo: 'opciones'; readonly valores: readonly string[]; readonly min: number; readonly max: number })
  | (QuimBase & { readonly tipo: 'decimal'; readonly min: number; readonly max: number; readonly decimales: number })
  | (QuimBase & { readonly tipo: 'entero'; readonly min: number; readonly max: number })
  | (QuimBase & { readonly tipo: 'fecha' })
  | (QuimBase & { readonly tipo: 'booleano'; readonly exigeVerdadero?: boolean })
  | (QuimBase & { readonly tipo: 'id' })
  | (QuimBase & { readonly tipo: 'ids'; readonly min: number; readonly max: number })
  | (QuimBase & {
      readonly tipo: 'pares';
      readonly max: number;
      readonly etiquetaMax: number;
      readonly valorMax: number;
    })
  | (QuimBase & { readonly tipo: 'enlace'; readonly dominios: readonly string[] });

export interface QuimEsquema<T> {
  /** Nombre de la operación; el paso 3 comprueba que coincide. */
  readonly nombre: string;
  readonly campos: { readonly [K in keyof T]-?: QuimCampo };
  /** Reglas de negocio sobre el objeto ya tipado. Devuelven el campo culpable o null. */
  readonly reglas?: ReadonlyArray<(dato: T) => string | null>;
}

/* ---------------------------------------------------------------- verificación */

const rechazo = (motivo: QuimRechazo['motivo'], campo?: string, sospechoso = false): QuimRechazo => ({
  ok: false,
  paso: 'verificacion',
  motivo,
  campo,
  sospechoso,
});

function quimTextos(valor: unknown): string[] {
  if (typeof valor === 'string') return [valor];
  if (Array.isArray(valor)) return valor.flatMap(quimTextos);
  if (valor && typeof valor === 'object') return Object.values(valor).flatMap(quimTextos);
  return [];
}

function quimEnlacesValidos(texto: string, dominios: readonly string[]): boolean {
  for (const m of texto.matchAll(/\[([^\]]{1,120})\]\(([^)\s]{1,300})\)/g)) {
    // El sitio solo dibuja destinos que empiezan con «https://» literal: se exige lo mismo aquí.
    if (!m[2].startsWith('https://')) return false;
    let destino: URL;
    try {
      destino = new URL(m[2]);
    } catch {
      return false;
    }
    if (destino.protocol !== 'https:') return false;
    if (dominios.length && !dominios.includes(destino.hostname)) return false;
  }
  // Fuera de la sintaxis [texto](https://…) no se admiten corchetes ni paréntesis de enlace sueltos.
  return !/\]\s*\(/.test(texto.replace(/\[([^\]]{1,120})\]\(([^)\s]{1,300})\)/g, ''));
}

function quimCampo(nombre: string, regla: QuimCampo, valor: unknown): QuimRechazo | null {
  if (valor === undefined || valor === null || valor === '') {
    return regla.opcional ? null : rechazo('campo-faltante', nombre);
  }
  switch (regla.tipo) {
    case 'texto': {
      if (typeof valor !== 'string') return rechazo('tipo', nombre);
      const recortado = valor.trim();
      if (recortado.length < regla.min || recortado.length > regla.max) return rechazo('longitud', nombre);
      if (!regla.patron.test(recortado)) return rechazo('caracteres', nombre);
      if (regla.patron === QUIM_PATRON_ARTICULO && !quimEnlacesValidos(recortado, [])) return rechazo('caracteres', nombre);
      return null;
    }
    case 'opcion':
      return typeof valor === 'string' && regla.valores.includes(valor) ? null : rechazo('valor-cerrado', nombre);
    case 'opciones': {
      if (!Array.isArray(valor)) return rechazo('tipo', nombre);
      if (valor.length < regla.min || valor.length > regla.max) return rechazo('longitud', nombre);
      if (new Set(valor).size !== valor.length) return rechazo('valor-cerrado', nombre);
      return valor.every((v) => typeof v === 'string' && regla.valores.includes(v)) ? null : rechazo('valor-cerrado', nombre);
    }
    case 'decimal': {
      if (typeof valor !== 'number' || !Number.isFinite(valor)) return rechazo('tipo', nombre);
      if (valor < regla.min || valor > regla.max) return rechazo('rango', nombre);
      const escala = 10 ** regla.decimales;
      return Math.abs(Math.round(valor * escala) - valor * escala) < 1e-6 ? null : rechazo('rango', nombre);
    }
    case 'entero':
      if (typeof valor !== 'number' || !Number.isInteger(valor)) return rechazo('tipo', nombre);
      return valor >= regla.min && valor <= regla.max ? null : rechazo('rango', nombre);
    case 'fecha': {
      if (typeof valor !== 'string' || !QUIM_PATRON_FECHA.test(valor)) return rechazo('tipo', nombre);
      const [a, m, d] = valor.split('-').map(Number);
      const f = new Date(Date.UTC(a, m - 1, d));
      return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d && a >= 2026 && a <= 2100
        ? null
        : rechazo('rango', nombre);
    }
    case 'booleano':
      if (typeof valor !== 'boolean') return rechazo('tipo', nombre);
      return regla.exigeVerdadero && !valor ? rechazo('regla-negocio', nombre) : null;
    case 'id':
      return typeof valor === 'string' && QUIM_PATRON_ID.test(valor) ? null : rechazo('caracteres', nombre);
    case 'ids': {
      if (!Array.isArray(valor)) return rechazo('tipo', nombre);
      if (valor.length < regla.min || valor.length > regla.max) return rechazo('longitud', nombre);
      if (new Set(valor).size !== valor.length) return rechazo('regla-negocio', nombre);
      return valor.every((v) => typeof v === 'string' && QUIM_PATRON_ID.test(v)) ? null : rechazo('caracteres', nombre);
    }
    case 'pares': {
      if (!Array.isArray(valor) || valor.length > regla.max) return rechazo('longitud', nombre);
      for (const par of valor) {
        if (!Array.isArray(par) || par.length !== 2) return rechazo('forma', nombre);
        const [etiqueta, dato] = par as unknown[];
        if (typeof etiqueta !== 'string' || typeof dato !== 'string') return rechazo('tipo', nombre);
        if (!etiqueta.trim() || etiqueta.length > regla.etiquetaMax || !dato.trim() || dato.length > regla.valorMax)
          return rechazo('longitud', nombre);
        if (!QUIM_PATRON_LINEA.test(etiqueta) || !QUIM_PATRON_LINEA.test(dato)) return rechazo('caracteres', nombre);
      }
      return null;
    }
    case 'enlace': {
      if (typeof valor !== 'string' || valor.length > 300) return rechazo('tipo', nombre);
      let destino: URL;
      try {
        destino = new URL(valor);
      } catch {
        return rechazo('caracteres', nombre);
      }
      if (destino.protocol !== 'https:' || destino.username || destino.password) return rechazo('caracteres', nombre);
      return regla.dominios.includes(destino.hostname) ? null : rechazo('valor-cerrado', nombre);
    }
  }
}

/** Convierte un `OndraBruto` en `QuimAvalado` o lo detiene con un rechazo. */
export function quimVerificar<T>(bruto: OndraBruto, esquema: QuimEsquema<T>): QuimResultado<T> {
  const dato = bruto.contenido;
  if (dato === null || typeof dato !== 'object' || Array.isArray(dato)) return rechazo('forma');

  // Segunda capa primero, para clasificar el intento; la decisión final sigue siendo la lista blanca.
  const sospechoso = quimTextos(dato).some(quimPareceCodigo);

  const declarados = Object.keys(esquema.campos);
  for (const clave of Object.keys(dato)) {
    if (!declarados.includes(clave)) return rechazo('campo-desconocido', clave, sospechoso);
  }
  for (const clave of declarados) {
    const fallo = quimCampo(clave, (esquema.campos as Record<string, QuimCampo>)[clave], (dato as Record<string, unknown>)[clave]);
    if (fallo) return { ...fallo, sospechoso: fallo.sospechoso || sospechoso };
  }
  if (sospechoso) return rechazo('patron-codigo', undefined, true);

  // Textos recortados y campos opcionales ausentes normalizados a null.
  const limpio: Record<string, unknown> = {};
  for (const clave of declarados) {
    const v = (dato as Record<string, unknown>)[clave];
    limpio[clave] = typeof v === 'string' ? v.trim() : v === undefined || v === '' ? null : v;
  }
  for (const regla of esquema.reglas ?? []) {
    const culpable = regla(limpio as T);
    if (culpable) return rechazo('regla-negocio', culpable);
  }
  return {
    ok: true,
    avalado: { contenido: Object.freeze(limpio) as Readonly<T>, esquema: esquema.nombre } as unknown as QuimAvalado<T>,
  };
}
