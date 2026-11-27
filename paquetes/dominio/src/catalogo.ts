/**
 * Valores cerrados del dominio (Constitución P4: nada con conjunto conocido se captura como texto libre).
 *
 * Origen:
 *  - Familias: catálogo 2026 del cliente (siete familias técnicas).
 *  - Necesidades: entrevista del 26 sep 2026. Clasificación definitiva pendiente (CAT-08).
 *  - Estados: ciclo de vida del diseño de la solución (apartado 6, AMB-06).
 *
 * Los identificadores internos (`id`) son estables: el sitio, el panel y las funciones los comparten.
 * Cambiar uno es D1 antes de A4.1 y D2 después (hay datos guardados con él).
 */

export const veloFamilias = [
  { id: 'videovigilancia', nombre: 'Videovigilancia' },
  { id: 'control-acceso', nombre: 'Control de acceso' },
  { id: 'unidades-moviles', nombre: 'Unidades móviles' },
  { id: 'proteccion-personal', nombre: 'Protección personal' },
  { id: 'incendios', nombre: 'Incendios' },
  { id: 'perimetral', nombre: 'Seguridad perimetral' },
  { id: 'alarma-intrusion', nombre: 'Alarma e intrusión' },
] as const;

export const veloNecesidades = [
  { id: 'hogar', nombre: 'Hogar' },
  { id: 'comercio', nombre: 'Comercio' },
  { id: 'empresa', nombre: 'Empresa e industria' },
  { id: 'gobierno', nombre: 'Gobierno' },
  { id: 'escuelas', nombre: 'Escuelas' },
  { id: 'condominios', nombre: 'Condominios' },
] as const;

/** Ciclo de vida de ficha, promoción y artículo. Nada se borra desde el panel (P5). */
export const veloEstados = ['borrador', 'publicado', 'retirado'] as const;

/** Transiciones válidas del ciclo de vida. Sin estados atrapados: retirado puede volver a publicarse. */
export const veloTransiciones: Readonly<Record<VeloEstado, readonly VeloEstado[]>> = {
  borrador: ['publicado', 'retirado'],
  publicado: ['retirado', 'borrador'],
  retirado: ['publicado', 'borrador'],
};

/**
 * Sucursales confirmadas por el cliente. El domicilio fiscal no es una sucursal y no se presenta como tal.
 */
export const veloSucursales = [
  { id: 'puebla', nombre: 'Barrio de Santiago', estado: 'Puebla' },
  { id: 'tlaxcala', nombre: 'Santa María Acuitlapilco', estado: 'Tlaxcala' },
] as const;

/**
 * Acervos con ciclo de vida (borrador, publicado, retirado). Las sucursales no lo tienen: son
 * documentos fijos que siempre se publican.
 */
export const veloAcervosConEstado = ['ficha', 'promocion', 'articulo', 'trabajo', 'comentario', 'paquete'] as const;

/** Servicios «Cómo trabajamos» que puede incluir un paquete (RF-12). */
export const veloServiciosPaquete = [
  { id: 'diseno', nombre: 'Diseño del sistema' },
  { id: 'instalacion', nombre: 'Instalación' },
  { id: 'mantenimiento', nombre: 'Mantenimiento' },
] as const;

/** Sectores de los trabajos realizados (sin identificar al cliente final, RN-09). */
export const veloSectores = ['hogar', 'comercio', 'industria', 'gobierno', 'educacion', 'condominio'] as const;

export type VeloFamilia = (typeof veloFamilias)[number]['id'];
export type VeloNecesidad = (typeof veloNecesidades)[number]['id'];
export type VeloEstado = (typeof veloEstados)[number];
export type VeloSucursal = (typeof veloSucursales)[number]['id'];
export type VeloSector = (typeof veloSectores)[number];
export type VeloAcervoConEstado = (typeof veloAcervosConEstado)[number];

export const veloIdsFamilia: readonly string[] = veloFamilias.map((f) => f.id);
export const veloIdsNecesidad: readonly string[] = veloNecesidades.map((n) => n.id);
export const veloIdsSucursal: readonly string[] = veloSucursales.map((s) => s.id);
