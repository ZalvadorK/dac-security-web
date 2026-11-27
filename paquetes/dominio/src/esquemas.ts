/**
 * Esquemas de lista blanca de cada punto de escritura (diseño de la solución, apartado 5).
 *
 * Un esquema por operación. Los nombres de campo son términos del glosario en español; las claves
 * del sobre (clave de operación y cuerpo) salen del registro de nomenclatura.
 *
 * Límites tomados del mapa de captura del brief del panel (ADM-04) y de RN-01 (costo de referencia
 * con su leyenda). Cambiar un límite es D1; quitar un campo o abrir un valor cerrado es D2.
 *
 * Costo de referencia, garantía y ficha técnica siguen en el esquema como opcionales: el cliente
 * pidió que el sitio no los muestre (CR-0003, por firmar) y el panel ya no los captura. Quitarlos
 * del esquema es D2 y espera la firma.
 */
import {
  veloAcervosConEstado,
  veloIdsFamilia,
  veloIdsNecesidad,
  veloIdsSucursal,
  veloEstados,
  veloSectores,
  veloServiciosPaquete,
} from './catalogo';
import {
  QUIM_PATRON_ARTICULO,
  QUIM_PATRON_LINEA,
  QUIM_PATRON_MODELO,
  QUIM_PATRON_PARRAFO,
  QUIM_PATRON_TELEFONO,
  type QuimEsquema,
} from './compuerta/quim';

/* ---------------------------------------------------------------- fichas de producto */

export interface VeloFichaEntrada {
  id: string | null;
  nombre: string;
  /** Clave del sitio (DAC-VV-001…). Única. Es la que ve el visitante. */
  modelo: string;
  /** Clave o modelo con que aparece en el catálogo impreso. Interna: nunca se publica. */
  claveCatalogo: string | null;
  /** Marca, solo cuando el catálogo la nombra. */
  marca: string | null;
  descripcion: string;
  familia: string;
  necesidades: string[];
  costoReferencia: number | null;
  garantia: string | null;
  caracteristicas: [string, string][];
  foto: string | null;
  fichaTecnica: string | null;
}

export const quimEsquemaFicha: QuimEsquema<VeloFichaEntrada> = {
  nombre: 'ficha',
  campos: {
    id: { tipo: 'id', opcional: true },
    nombre: { tipo: 'texto', min: 3, max: 90, patron: QUIM_PATRON_LINEA },
    modelo: { tipo: 'texto', min: 1, max: 40, patron: QUIM_PATRON_MODELO },
    claveCatalogo: { tipo: 'texto', min: 1, max: 40, patron: QUIM_PATRON_MODELO, opcional: true },
    marca: { tipo: 'texto', min: 2, max: 40, patron: QUIM_PATRON_LINEA, opcional: true },
    descripcion: { tipo: 'texto', min: 20, max: 1200, patron: QUIM_PATRON_PARRAFO },
    familia: { tipo: 'opcion', valores: veloIdsFamilia },
    necesidades: { tipo: 'opciones', valores: veloIdsNecesidad, min: 1, max: veloIdsNecesidad.length },
    costoReferencia: { tipo: 'decimal', min: 0, max: 9_999_999, decimales: 2, opcional: true },
    garantia: { tipo: 'texto', min: 3, max: 120, patron: QUIM_PATRON_LINEA, opcional: true },
    caracteristicas: { tipo: 'pares', max: 12, etiquetaMax: 40, valorMax: 120 },
    foto: { tipo: 'id', opcional: true },
    fichaTecnica: { tipo: 'id', opcional: true },
  },
};

/* ---------------------------------------------------------------- cambio de estado */

export interface VeloEstadoEntrada {
  /** Acervo del documento (ficha, promoción, artículo, trabajo, comentario o paquete). */
  acervo: string;
  id: string;
  destino: string;
}

export const quimEsquemaEstado: QuimEsquema<VeloEstadoEntrada> = {
  nombre: 'estado',
  campos: {
    acervo: { tipo: 'opcion', valores: veloAcervosConEstado },
    id: { tipo: 'id' },
    destino: { tipo: 'opcion', valores: veloEstados },
  },
};

/* ---------------------------------------------------------------- promociones (RF-21, RN-04) */

export interface VeloPromocionEntrada {
  id: string | null;
  titulo: string;
  descripcion: string;
  inicio: string;
  termino: string;
  foto: string | null;
  aprobadaPorDireccion: boolean;
}

export const quimEsquemaPromocion: QuimEsquema<VeloPromocionEntrada> = {
  nombre: 'promocion',
  campos: {
    id: { tipo: 'id', opcional: true },
    titulo: { tipo: 'texto', min: 3, max: 80, patron: QUIM_PATRON_LINEA },
    descripcion: { tipo: 'texto', min: 10, max: 600, patron: QUIM_PATRON_PARRAFO },
    inicio: { tipo: 'fecha' },
    termino: { tipo: 'fecha' },
    foto: { tipo: 'id', opcional: true },
    aprobadaPorDireccion: { tipo: 'booleano', exigeVerdadero: true },
  },
  reglas: [(p) => (p.termino < p.inicio ? 'termino' : null)],
};

/* ---------------------------------------------------------------- artículos (RF-22, RF-26) */

export interface VeloArticuloEntrada {
  id: string | null;
  titulo: string;
  cuerpo: string;
  autor: string;
}

export const quimEsquemaArticulo: QuimEsquema<VeloArticuloEntrada> = {
  nombre: 'articulo',
  campos: {
    id: { tipo: 'id', opcional: true },
    titulo: { tipo: 'texto', min: 5, max: 110, patron: QUIM_PATRON_LINEA },
    cuerpo: { tipo: 'texto', min: 80, max: 7000, patron: QUIM_PATRON_ARTICULO },
    autor: { tipo: 'texto', min: 3, max: 80, patron: QUIM_PATRON_LINEA },
  },
};

/* ---------------------------------------------------------------- trabajos realizados (RF-19, RN-09) */

export interface VeloTrabajoEntrada {
  id: string | null;
  descripcion: string;
  sector: string;
  fotos: string[];
  revisadoSinDatosDelCliente: boolean;
}

export const quimEsquemaTrabajo: QuimEsquema<VeloTrabajoEntrada> = {
  nombre: 'trabajo',
  campos: {
    id: { tipo: 'id', opcional: true },
    descripcion: { tipo: 'texto', min: 20, max: 600, patron: QUIM_PATRON_PARRAFO },
    sector: { tipo: 'opcion', valores: veloSectores },
    fotos: { tipo: 'ids', min: 1, max: 6 },
    revisadoSinDatosDelCliente: { tipo: 'booleano', exigeVerdadero: true },
  },
};

/* ---------------------------------------------------------------- comentarios de clientes (RF-20) */

export interface VeloComentarioEntrada {
  id: string | null;
  texto: string;
  firma: string;
  autorizacionRegistrada: boolean;
}

export const quimEsquemaComentario: QuimEsquema<VeloComentarioEntrada> = {
  nombre: 'comentario',
  campos: {
    id: { tipo: 'id', opcional: true },
    texto: { tipo: 'texto', min: 10, max: 500, patron: QUIM_PATRON_PARRAFO },
    firma: { tipo: 'texto', min: 2, max: 60, patron: QUIM_PATRON_LINEA },
    autorizacionRegistrada: { tipo: 'booleano', exigeVerdadero: true },
  },
};

/* ---------------------------------------------------------------- sucursales (RF-04, IE-03) */

export interface VeloSucursalEntrada {
  sucursal: string;
  domicilio: string;
  horario: string;
  telefono: string;
  whatsapp: string;
  consultaMapa: string;
}

export const quimEsquemaSucursal: QuimEsquema<VeloSucursalEntrada> = {
  nombre: 'sucursal',
  campos: {
    sucursal: { tipo: 'opcion', valores: veloIdsSucursal },
    domicilio: { tipo: 'texto', min: 10, max: 200, patron: QUIM_PATRON_LINEA },
    horario: { tipo: 'texto', min: 5, max: 120, patron: QUIM_PATRON_LINEA },
    telefono: { tipo: 'texto', min: 10, max: 20, patron: QUIM_PATRON_TELEFONO },
    whatsapp: { tipo: 'texto', min: 10, max: 20, patron: QUIM_PATRON_TELEFONO },
    consultaMapa: { tipo: 'texto', min: 10, max: 200, patron: QUIM_PATRON_LINEA },
  },
};

/* ---------------------------------------------------------------- paquetes (RF-12) */

export interface VeloPaqueteEntrada {
  id: string | null;
  nombre: string;
  descripcion: string;
  fichas: string[];
  servicios: string[];
}

export const quimEsquemaPaquete: QuimEsquema<VeloPaqueteEntrada> = {
  nombre: 'paquete',
  campos: {
    id: { tipo: 'id', opcional: true },
    nombre: { tipo: 'texto', min: 3, max: 90, patron: QUIM_PATRON_LINEA },
    descripcion: { tipo: 'texto', min: 20, max: 800, patron: QUIM_PATRON_PARRAFO },
    fichas: { tipo: 'ids', min: 1, max: 20 },
    servicios: { tipo: 'opciones', valores: veloServiciosPaquete.map((s) => s.id), min: 0, max: 3 },
  },
};

/* ---------------------------------------------------------------- archivos (RS-11) */

export interface VeloArchivoEntrada {
  clase: string;
  contenidoBase64: string;
}

export const quimEsquemaArchivo: QuimEsquema<VeloArchivoEntrada> = {
  nombre: 'archivo',
  campos: {
    clase: { tipo: 'opcion', valores: ['foto', 'fichaTecnica'] },
    // El contenido se valida aparte, por firma de bytes (archivos.ts en funciones).
    contenidoBase64: { tipo: 'texto', min: 16, max: 12 * 1024 * 1024, patron: /^[A-Za-z0-9+/]+={0,2}$/ },
  },
};

/* ---------------------------------------------------------------- publicar y revertir (RF-29, RF-30) */

export interface VeloPublicarEntrada {
  motivo: string;
}

export const quimEsquemaPublicar: QuimEsquema<VeloPublicarEntrada> = {
  nombre: 'publicar',
  campos: { motivo: { tipo: 'texto', min: 3, max: 160, patron: QUIM_PATRON_LINEA } },
};

export interface VeloRevertirEntrada {
  registro: string;
}

export const quimEsquemaRevertir: QuimEsquema<VeloRevertirEntrada> = {
  nombre: 'revertir',
  // Solo registros creados por el propio sistema en la bitácora.
  campos: { registro: { tipo: 'id' } },
};

/* ---------------------------------------------------------------- lecturas del panel */

export interface VeloListarEntrada {
  acervo: string;
  despuesDe: string | null;
  estado: string | null;
  /** Si viene, se devuelve solo ese documento (editor del panel). */
  id: string | null;
}

export const quimEsquemaListar: QuimEsquema<VeloListarEntrada> = {
  nombre: 'listar',
  campos: {
    // Nombres de acervo del dominio, no colecciones: la función los traduce con el registro.
    acervo: { tipo: 'opcion', valores: ['ficha', 'promocion', 'articulo', 'trabajo', 'comentario', 'sucursal', 'paquete'] },
    despuesDe: { tipo: 'id', opcional: true },
    estado: { tipo: 'opcion', valores: veloEstados, opcional: true },
    id: { tipo: 'id', opcional: true },
  },
};
