/**
 * Lector del contenido publicado (S4.2.1). Lee los JSON que escribe `npm run local:extraer` (en F4,
 * la extracción con cuenta de solo lectura) en `src/contenido/` y los prepara para las páginas.
 *
 * - Solo trae lo que está en estado «publicado» (la extracción ya filtró) y solo campos públicos.
 * - No hay precio, garantía ni ficha técnica: se confirman en la cotización personal (CR-0003).
 * - La clave que ve el visitante es la clave del sitio (DAC-VV-001…); la del catálogo impreso no
 *   sale de la base.
 * - Si un archivo de contenido falta o está vacío, la página muestra su estado vacío; nunca se rompe.
 */
import { veloFamilias, veloNecesidades, veloServiciosPaquete, veloSucursales } from '@dac/dominio';
import fichasCrudas from '../contenido/ficha.json';
import paquetesCrudos from '../contenido/paquete.json';
import promocionesCrudas from '../contenido/promocion.json';
import articulosCrudos from '../contenido/articulo.json';
import trabajosCrudos from '../contenido/trabajo.json';
import comentariosCrudos from '../contenido/comentario.json';
import sucursalesCrudas from '../contenido/sucursal.json';

/* ---------------------------------------------------------------- tipos públicos */

export interface VeloFicha {
  id: string;
  slug: string;
  nombre: string;
  clave: string;
  marca: string | null;
  descripcion: string[];
  familia: string;
  familiaNombre: string;
  necesidades: string[];
  caracteristicas: Array<{ etiqueta: string; valor: string }>;
  foto: string | null;
  /** Texto normalizado para la búsqueda del catálogo (sin acentos, en minúsculas). */
  indice: string;
}

export interface VeloPaquete {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string[];
  fichas: VeloFicha[];
  servicios: string[];
  familias: string[];
  necesidades: string[];
}

export interface VeloSucursalPublica {
  id: string;
  estado: string;
  nombre: string;
  domicilio: string;
  horario: string;
  telefono: string;
  whatsapp: string;
  consultaMapa: string;
}

export interface VeloPromocion {
  id: string;
  titulo: string;
  descripcion: string[];
  inicio: string;
  termino: string;
  foto: string | null;
}

export interface VeloTrabajo {
  id: string;
  descripcion: string;
  sector: string;
  fotos: string[];
}

export interface VeloComentario {
  id: string;
  texto: string;
  firma: string;
}

/** Bloques de un artículo: el formato acotado del panel (párrafos, listas, negritas y enlaces https). */
export type VeloTramo = { texto: string; negrita?: boolean; enlace?: string };
export type VeloBloque = { tipo: 'parrafo'; tramos: VeloTramo[] } | { tipo: 'lista'; elementos: VeloTramo[][] };

export interface VeloArticulo {
  id: string;
  slug: string;
  titulo: string;
  autor: string;
  bloques: VeloBloque[];
  resumen: string;
}

/* ---------------------------------------------------------------- utilidades */

/** Minúsculas sin acentos y solo letras y números: lo mismo en el sitio construido y en el navegador. */
export function veloNormalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();
}

export function veloSlug(texto: string): string {
  return veloNormalizar(texto).replace(/ñ/g, 'n').replace(/\s+/g, '-').slice(0, 80).replace(/-+$/, '');
}

/**
 * Ruta única y nunca vacía: un nombre que no deja letras latinas
 * («¿¿¿», cirílico) o que repite otro toma la clave o el id como respaldo, y al final un número.
 */
export function veloRutaUnica(usados: Set<string>, texto: string, ...respaldos: string[]): string {
  const base = veloSlug(texto);
  const candidatos = [base, ...respaldos.map((r) => [base, veloSlug(r)].filter(Boolean).join('-'))].filter(Boolean);
  let ruta = candidatos.find((c) => !usados.has(c)) ?? candidatos[candidatos.length - 1] ?? 'elemento';
  for (let n = 2; usados.has(ruta); n++) ruta = `${candidatos[candidatos.length - 1] ?? 'elemento'}-${n}`;
  usados.add(ruta);
  return ruta;
}

const parrafos = (t: unknown) => (typeof t === 'string' ? t.split(/\n+/).map((x) => x.trim()).filter(Boolean) : []);
const lista = <T>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
const textoDe = (x: unknown) => (typeof x === 'string' ? x : '');
const rutaFoto = (id: unknown) => (typeof id === 'string' && /^[A-Za-z0-9]{20}$/.test(id) ? `/medios/${id}.webp` : null);

export const veloNombreFamilia = (id: string) => veloFamilias.find((f) => f.id === id)?.nombre ?? id;
export const veloNombreNecesidadDominio = (id: string) => veloNecesidades.find((n) => n.id === id)?.nombre ?? id;
export const veloNombreServicio = (id: string) => veloServiciosPaquete.find((s) => s.id === id)?.nombre ?? id;

/* ---------------------------------------------------------------- fichas */

const ORDEN_FAMILIA = new Map<string, number>(veloFamilias.map((f, i) => [f.id, i]));

function construirFichas(): VeloFicha[] {
  const usados = new Set<string>();
  return lista<Record<string, unknown>>(fichasCrudas)
    .filter((f) => typeof f.id === 'string' && typeof f.nombre === 'string' && typeof f.modelo === 'string')
    .map((f) => {
      const nombre = textoDe(f.nombre);
      const clave = textoDe(f.modelo);
      const slug = veloRutaUnica(usados, nombre, clave, textoDe(f.id));
      const caracteristicas = lista<{ etiqueta: string; valor: string }>(f.caracteristicas).filter((c) => c && c.etiqueta && c.valor);
      const familia = textoDe(f.familia);
      const marca = typeof f.marca === 'string' && f.marca ? f.marca : null;
      const descripcion = parrafos(f.descripcion);
      return {
        id: textoDe(f.id),
        slug,
        nombre,
        clave,
        marca,
        descripcion,
        familia,
        familiaNombre: veloNombreFamilia(familia),
        necesidades: lista<string>(f.necesidades),
        caracteristicas,
        foto: rutaFoto(f.foto),
        indice: veloNormalizar([nombre, clave, clave.replace(/-/g, ''), marca ?? '', veloNombreFamilia(familia), descripcion.join(' '), ...caracteristicas.map((c) => c.valor)].join(' ')),
      };
    })
    .sort((a, b) => (ORDEN_FAMILIA.get(a.familia) ?? 99) - (ORDEN_FAMILIA.get(b.familia) ?? 99) || a.clave.localeCompare(b.clave));
}

export const veloFichas: ReadonlyArray<VeloFicha> = construirFichas();
const fichaPorId = new Map(veloFichas.map((f) => [f.id, f]));

/** Familias que de verdad tienen productos publicados, en el orden del catálogo. */
export const veloFamiliasConProductos = veloFamilias
  .map((f) => ({ ...f, total: veloFichas.filter((x) => x.familia === f.id).length }))
  .filter((f) => f.total > 0);

/* ---------------------------------------------------------------- paquetes */

const rutasPaquete = new Set<string>();
export const veloPaquetes: ReadonlyArray<VeloPaquete> = lista<Record<string, unknown>>(paquetesCrudos)
  .map((p) => {
    const fichas = lista<string>(p.fichas).map((id) => fichaPorId.get(id)).filter((f): f is VeloFicha => Boolean(f));
    const unir = (sel: (f: VeloFicha) => string[]) => Array.from(new Set(fichas.flatMap(sel)));
    return {
      id: textoDe(p.id),
      slug: veloRutaUnica(rutasPaquete, textoDe(p.nombre), textoDe(p.id)),
      nombre: textoDe(p.nombre),
      descripcion: parrafos(p.descripcion),
      fichas,
      servicios: lista<string>(p.servicios),
      familias: unir((f) => [f.familia]),
      necesidades: veloNecesidades.map((n) => n.id).filter((n) => unir((f) => f.necesidades).includes(n)),
    };
  })
  // Un paquete cuyos productos no están publicados no se muestra (la puerta de estado también lo impide).
  .filter((p) => p.nombre && p.fichas.length > 0)
  .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

export const veloPaquetesDeFicha = (id: string) => veloPaquetes.filter((p) => p.fichas.some((f) => f.id === id));

/* ---------------------------------------------------------------- sucursales */

/** Respaldo si la extracción aún no trae sucursales: los mismos datos que confirmó el cliente (11 nov). */
const SUCURSALES_RESPALDO: Record<string, Omit<VeloSucursalPublica, 'id' | 'estado' | 'nombre'>> = {
  puebla: {
    domicilio: 'Calle 19 Sur 1105-1209, Barrio de Santiago, Puebla, Pue., C.P. 72410',
    horario: 'Por confirmar',
    telefono: '246 466 5159',
    whatsapp: '246 232 8094',
    consultaMapa: 'Calle 19 Sur 1105, Barrio de Santiago, Puebla, 72410',
  },
  tlaxcala: {
    domicilio: 'Priv. Vicente Guerrero 7, Santa María Acuitlapilco, Tlaxcala, C.P. 90110',
    horario: 'Por confirmar',
    telefono: '246 466 5159',
    whatsapp: '246 232 8094',
    consultaMapa: 'Privada Vicente Guerrero 7, Santa María Acuitlapilco, Tlaxcala, 90110',
  },
};

export const veloSucursalesPublicas: ReadonlyArray<VeloSucursalPublica> = veloSucursales.map((s) => {
  const guardada = lista<Record<string, unknown>>(sucursalesCrudas).find((x) => x.id === s.id);
  const base = SUCURSALES_RESPALDO[s.id];
  const dato = (c: keyof typeof base) => (guardada && typeof guardada[c] === 'string' && guardada[c] ? (guardada[c] as string) : base[c]);
  return {
    id: s.id,
    estado: s.estado,
    nombre: s.nombre,
    domicilio: dato('domicilio'),
    horario: dato('horario'),
    telefono: dato('telefono'),
    whatsapp: dato('whatsapp'),
    consultaMapa: dato('consultaMapa'),
  };
});

/* ---------------------------------------------------------------- promociones, trabajos y comentarios */

export const veloPromociones: ReadonlyArray<VeloPromocion> = lista<Record<string, unknown>>(promocionesCrudas).map((p) => ({
  id: textoDe(p.id),
  titulo: textoDe(p.titulo),
  descripcion: parrafos(p.descripcion),
  inicio: textoDe(p.inicio),
  termino: textoDe(p.termino),
  foto: rutaFoto(p.foto),
}));

export const veloTrabajos: ReadonlyArray<VeloTrabajo> = lista<Record<string, unknown>>(trabajosCrudos).map((t) => ({
  id: textoDe(t.id),
  descripcion: textoDe(t.descripcion),
  sector: textoDe(t.sector),
  fotos: lista<string>(t.fotos).map(rutaFoto).filter((x): x is string => Boolean(x)),
}));

export const veloComentarios: ReadonlyArray<VeloComentario> = lista<Record<string, unknown>>(comentariosCrudos).map((c) => ({
  id: textoDe(c.id),
  texto: textoDe(c.texto),
  firma: textoDe(c.firma),
}));

export const VELO_SECTORES: Record<string, string> = {
  hogar: 'Hogar',
  comercio: 'Comercio',
  industria: 'Industria',
  gobierno: 'Gobierno',
  educacion: 'Educación',
  condominio: 'Condominio',
};

/* ---------------------------------------------------------------- artículos */

/** Convierte el formato acotado del panel en bloques. Nada se interpreta como HTML. */
function veloTramos(linea: string): VeloTramo[] {
  const tramos: VeloTramo[] = [];
  const patron = /\*\*([^*]+)\*\*|\[([^\]]{1,120})\]\((https:\/\/[^)\s]{1,300})\)/g;
  let desde = 0;
  for (const m of linea.matchAll(patron)) {
    if (m.index! > desde) tramos.push({ texto: linea.slice(desde, m.index) });
    if (m[1]) tramos.push({ texto: m[1], negrita: true });
    else tramos.push({ texto: m[2], enlace: m[3] });
    desde = m.index! + m[0].length;
  }
  if (desde < linea.length) tramos.push({ texto: linea.slice(desde) });
  return tramos;
}

export function veloBloques(cuerpo: string): VeloBloque[] {
  const bloques: VeloBloque[] = [];
  for (const parte of cuerpo.split(/\n\s*\n/)) {
    const lineas = parte.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lineas.length === 0) continue;
    if (lineas.every((l) => l.startsWith('- '))) bloques.push({ tipo: 'lista', elementos: lineas.map((l) => veloTramos(l.slice(2))) });
    else bloques.push({ tipo: 'parrafo', tramos: veloTramos(lineas.join(' ')) });
  }
  return bloques;
}

const rutasArticulo = new Set<string>();
export const veloArticulos: ReadonlyArray<VeloArticulo> = lista<Record<string, unknown>>(articulosCrudos).map((a) => {
  const cuerpo = textoDe(a.cuerpo);
  const plano = cuerpo.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\n+/g, ' ');
  return {
    id: textoDe(a.id),
    slug: veloRutaUnica(rutasArticulo, textoDe(a.titulo), textoDe(a.id)),
    titulo: textoDe(a.titulo),
    autor: textoDe(a.autor),
    bloques: veloBloques(cuerpo),
    resumen: plano.length > 180 ? `${plano.slice(0, 177).trimEnd()}…` : plano,
  };
});

/** Total que cuenta para la meta firmada de «al menos noventa productos» (RF-07; AMB-02: los paquetes cuentan). */
export const VELO_TOTAL_CATALOGO = veloFichas.length + veloPaquetes.length;
