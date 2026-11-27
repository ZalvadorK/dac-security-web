/**
 * Puertas de escritura del contenido del catálogo y del sitio (diseño, apartado 5, «Puntos de escritura»).
 * Cada una es una declaración para el tubo de tres pasos; ninguna toca la entrada cruda.
 */
import type { Transaction } from 'firebase-admin/firestore';
import { brulAcervos, brulVetas, quimPuertas } from '@dac/nomenclatura';
import {
  ORVO_CUERPO_BYTES,
  veloTransiciones,
  quimEsquemaArticulo,
  quimEsquemaComentario,
  quimEsquemaEstado,
  quimEsquemaFicha,
  quimEsquemaPaquete,
  quimEsquemaPromocion,
  quimEsquemaSucursal,
  quimEsquemaTrabajo,
  type VeloAcervoConEstado,
  type VeloEstado,
} from '@dac/dominio';
import { brulAlmacen, brulDeposito } from '../plataforma';
import { quimTubo } from '../compuerta/tubo';

/* ---------------------------------------------------------------- utilidades de verificación con datos */

/** El modelo es la clave del catálogo y no se repite (AMB-04). */
async function quimModeloLibre(modelo: string, propio: string | null, tx?: Transaction): Promise<boolean> {
  const consulta = brulAlmacen.collection(brulAcervos.ficha).where('modelo', '==', modelo).limit(2);
  const encontrados = tx ? await tx.get(consulta) : await consulta.get();
  return encontrados.docs.every((d) => d.id === propio);
}

/** Toda referencia a un archivo debe existir como objeto en Storage. Solo la puerta de archivos escribe ahí, y lo que escribe ya está regenerado o inspeccionado. */
export async function quimArchivosExisten(ids: ReadonlyArray<string | null>, clase: 'foto' | 'fichaTecnica'): Promise<boolean> {
  const reales = ids.filter((x): x is string => typeof x === 'string');
  if (reales.length === 0) return true;
  const prefijo = clase === 'foto' ? `${brulVetas.foto}/` : `${brulVetas.fichaTecnica}/`;
  const extension = clase === 'foto' ? '.webp' : '.pdf';
  const cubeta = brulDeposito.bucket();
  const existen = await Promise.all(reales.map((id) => cubeta.file(prefijo + id + extension).exists()));
  return existen.every(([si]) => si);
}

/* ---------------------------------------------------------------- paquetes ↔ fichas */

/** Todas las fichas indicadas existen y están publicadas. */
export async function quimFichasPublicadas(ids: ReadonlyArray<string>): Promise<boolean> {
  const docs = await Promise.all(ids.map((id) => brulAlmacen.collection(brulAcervos.ficha).doc(id).get()));
  return docs.every((d) => d.exists && d.get('estado') === 'publicado');
}

/** Ningún paquete publicado contiene esta ficha (se filtra en memoria para no requerir índice compuesto). */
export async function quimFichaSinPaquetePublicado(ficha: string): Promise<boolean> {
  const consulta = await brulAlmacen.collection(brulAcervos.paquete).where('fichas', 'array-contains', ficha).get();
  return consulta.docs.every((d) => d.get('estado') !== 'publicado');
}

/* ---------------------------------------------------------------- fichas */

export const asenFichaPuerta = quimTubo({
  puerta: quimPuertas.fichaAsentar,
  esquema: quimEsquemaFicha,
  tope: ORVO_CUERPO_BYTES,
  reglasConDatos: async (f) => {
    if (!(await quimModeloLibre(f.modelo, f.id))) return 'modelo';
    if (!(await quimArchivosExisten([f.foto], 'foto'))) return 'foto';
    if (!(await quimArchivosExisten([f.fichaTecnica], 'fichaTecnica'))) return 'fichaTecnica';
    return null;
  },
  planear: ({ contenido: f }) => ({
    coleccion: brulAcervos.ficha,
    acervo: 'ficha',
    id: f.id,
    operacion: f.id ? 'cambio' : 'alta',
    campos: {
      nombre: f.nombre,
      modelo: f.modelo,
      claveCatalogo: f.claveCatalogo,
      marca: f.marca,
      descripcion: f.descripcion,
      familia: f.familia,
      necesidades: f.necesidades,
      costoReferencia: f.costoReferencia,
      garantia: f.garantia,
      caracteristicas: f.caracteristicas.map(([etiqueta, valor]) => ({ etiqueta, valor })),
      foto: f.foto,
      fichaTecnica: f.fichaTecnica,
      // Toda ficha nueva nace como borrador; se publica con la puerta de estado (P5, ADM-08).
      ...(f.id ? {} : { estado: 'borrador' }),
    },
  }),
  invariante: async ({ contenido: f }, tx) => ((await quimModeloLibre(f.modelo, f.id, tx)) ? null : 'modelo'),
});

/* ---------------------------------------------------------------- estado: borrador · publicado · retirado */

/** Colección de cada acervo con ciclo de vida. Las sucursales no tienen estado. */
const BRUL_ACERVOS_CON_ESTADO: Readonly<Record<VeloAcervoConEstado, string>> = {
  ficha: brulAcervos.ficha,
  promocion: brulAcervos.promocion,
  articulo: brulAcervos.articulo,
  trabajo: brulAcervos.trabajo,
  comentario: brulAcervos.comentario,
  paquete: brulAcervos.paquete,
};

export const asenEstadoPuerta = quimTubo({
  puerta: quimPuertas.fichaEstado,
  esquema: quimEsquemaEstado,
  tope: ORVO_CUERPO_BYTES,
  reglasConDatos: async (e) => {
    const actual = await brulAlmacen.collection(BRUL_ACERVOS_CON_ESTADO[e.acervo as VeloAcervoConEstado]).doc(e.id).get();
    if (!actual.exists) return 'id';
    const desde = actual.get('estado') as VeloEstado;
    if (!veloTransiciones[desde]?.includes(e.destino as VeloEstado)) return 'destino';
    // Un paquete solo se publica si todos sus productos están publicados (nunca enlaza a una ficha oculta).
    if (e.acervo === 'paquete' && e.destino === 'publicado' && !(await quimFichasPublicadas((actual.get('fichas') as string[]) ?? []))) return 'fichas';
    // Y una ficha que forma parte de un paquete publicado no se retira mientras el paquete siga publicado.
    if (e.acervo === 'ficha' && desde === 'publicado' && !(await quimFichaSinPaquetePublicado(e.id))) return 'paquete';
    return null;
  },
  planear: ({ contenido: e }) => ({
    coleccion: BRUL_ACERVOS_CON_ESTADO[e.acervo as VeloAcervoConEstado],
    acervo: e.acervo,
    id: e.id,
    operacion: 'estado',
    campos: { estado: e.destino },
  }),
});

/* ---------------------------------------------------------------- promociones */

export const asenPromocionPuerta = quimTubo({
  puerta: quimPuertas.promocionAsentar,
  esquema: quimEsquemaPromocion,
  tope: ORVO_CUERPO_BYTES,
  reglasConDatos: async (p) => ((await quimArchivosExisten([p.foto], 'foto')) ? null : 'foto'),
  planear: ({ contenido: p }) => ({
    coleccion: brulAcervos.promocion,
    acervo: 'promocion',
    id: p.id,
    operacion: p.id ? 'cambio' : 'alta',
    campos: {
      titulo: p.titulo,
      descripcion: p.descripcion,
      inicio: p.inicio,
      termino: p.termino,
      foto: p.foto,
      aprobadaPorDireccion: true,
      ...(p.id ? {} : { estado: 'borrador' }),
    },
  }),
});

/* ---------------------------------------------------------------- artículos */

export const asenArticuloPuerta = quimTubo({
  puerta: quimPuertas.articuloAsentar,
  esquema: quimEsquemaArticulo,
  tope: ORVO_CUERPO_BYTES,
  planear: ({ contenido: a }) => ({
    coleccion: brulAcervos.articulo,
    acervo: 'articulo',
    id: a.id,
    operacion: a.id ? 'cambio' : 'alta',
    campos: { titulo: a.titulo, cuerpo: a.cuerpo, autor: a.autor, ...(a.id ? {} : { estado: 'borrador' }) },
  }),
});

/* ---------------------------------------------------------------- trabajos realizados */

export const asenTrabajoPuerta = quimTubo({
  puerta: quimPuertas.trabajoAsentar,
  esquema: quimEsquemaTrabajo,
  tope: ORVO_CUERPO_BYTES,
  reglasConDatos: async (t) => ((await quimArchivosExisten(t.fotos, 'foto')) ? null : 'fotos'),
  planear: ({ contenido: t }) => ({
    coleccion: brulAcervos.trabajo,
    acervo: 'trabajo',
    id: t.id,
    operacion: t.id ? 'cambio' : 'alta',
    campos: { descripcion: t.descripcion, sector: t.sector, fotos: t.fotos, revisadoSinDatosDelCliente: true, ...(t.id ? {} : { estado: 'borrador' }) },
  }),
});

/* ---------------------------------------------------------------- comentarios */

export const asenComentarioPuerta = quimTubo({
  puerta: quimPuertas.comentarioAsentar,
  esquema: quimEsquemaComentario,
  tope: ORVO_CUERPO_BYTES,
  planear: ({ contenido: c }) => ({
    coleccion: brulAcervos.comentario,
    acervo: 'comentario',
    id: c.id,
    operacion: c.id ? 'cambio' : 'alta',
    campos: { texto: c.texto, firma: c.firma, autorizacionRegistrada: true, ...(c.id ? {} : { estado: 'borrador' }) },
  }),
});

/* ---------------------------------------------------------------- sucursales (documento fijo por sucursal) */

export const asenSucursalPuerta = quimTubo({
  puerta: quimPuertas.sucursalAsentar,
  esquema: quimEsquemaSucursal,
  tope: ORVO_CUERPO_BYTES,
  planear: ({ contenido: s }) => ({
    coleccion: brulAcervos.sucursal,
    acervo: 'sucursal',
    // El id es el identificador cerrado de la sucursal (valor de lista); se crea si aún no existe.
    id: s.sucursal,
    crearSiFalta: true,
    operacion: 'cambio',
    campos: {
      sucursal: s.sucursal,
      domicilio: s.domicilio,
      horario: s.horario,
      telefono: s.telefono,
      whatsapp: s.whatsapp,
      consultaMapa: s.consultaMapa,
    },
  }),
});

/* ---------------------------------------------------------------- paquetes */

export const asenPaquetePuerta = quimTubo({
  puerta: quimPuertas.paqueteAsentar,
  esquema: quimEsquemaPaquete,
  tope: ORVO_CUERPO_BYTES,
  reglasConDatos: async (p) => {
    const fichas = await Promise.all(p.fichas.map((id) => brulAlmacen.collection(brulAcervos.ficha).doc(id).get()));
    if (!fichas.every((d) => d.exists)) return 'fichas';
    // Un paquete ya publicado solo puede llevar fichas publicadas.
    if (p.id) {
      const actual = await brulAlmacen.collection(brulAcervos.paquete).doc(p.id).get();
      if (actual.get('estado') === 'publicado' && !fichas.every((d) => d.get('estado') === 'publicado')) return 'fichas';
    }
    return null;
  },
  planear: ({ contenido: p }) => ({
    coleccion: brulAcervos.paquete,
    acervo: 'paquete',
    id: p.id,
    operacion: p.id ? 'cambio' : 'alta',
    campos: { nombre: p.nombre, descripcion: p.descripcion, fichas: p.fichas, servicios: p.servicios, ...(p.id ? {} : { estado: 'borrador' }) },
  }),
});
