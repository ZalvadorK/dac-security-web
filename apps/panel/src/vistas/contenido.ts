/**
 * Definición de cada pantalla de contenido (brief del panel, adenda del 12 nov) y la pantalla de
 * sucursales (ADM-11). Los nombres de campo son los del esquema del dominio; las etiquetas son las
 * que lee la persona autorizada.
 */
import {
  quimEsquemaArticulo,
  quimEsquemaComentario,
  quimEsquemaPaquete,
  quimEsquemaPromocion,
  quimEsquemaSucursal,
  quimEsquemaTrabajo,
  veloServiciosPaquete,
  veloSucursales,
  type QuimEsquema,
} from '@dac/dominio';
import { pliqAviso, pliqCrear, pliqMontar } from '../nucleo/dom';
import { pliqEscribir, pliqLeer, pliqRevisarAntes, pliqTraducirFalla, PLIQ_AVISOS_SESION } from '../nucleo/puertas';
import type { PliqAcervoDef, PliqElemento } from './acervo';

const comoEsquema = (e: unknown) => e as QuimEsquema<Record<string, unknown>>;
const texto = (v: unknown) => (typeof v === 'string' ? v : '');
const recorte = (v: unknown, n = 70) => { const t = texto(v); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const fechaLegible = (v: unknown) => {
  const t = texto(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return '—';
  const [a, m, d] = t.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const PLIQ_SECTORES = [
  { id: 'hogar', nombre: 'Hogar' },
  { id: 'comercio', nombre: 'Comercio' },
  { id: 'industria', nombre: 'Industria' },
  { id: 'gobierno', nombre: 'Gobierno' },
  { id: 'educacion', nombre: 'Educación' },
  { id: 'condominio', nombre: 'Condominio' },
] as const;

export const pliqDefPromociones: PliqAcervoDef = {
  acervo: 'promocion',
  titulo: 'Promociones',
  singular: 'promoción',
  explicacion: 'Ofertas con fecha de inicio y de término. El sitio deja de mostrarlas solo al día siguiente del término.',
  puerta: 'promocionAsentar',
  esquema: comoEsquema(quimEsquemaPromocion),
  campos: [
    { clave: 'titulo', etiqueta: 'Título', tipo: 'linea', max: 80 },
    { clave: 'descripcion', etiqueta: 'Descripción', tipo: 'parrafo', max: 600, filas: 5 },
    { clave: 'inicio', etiqueta: 'Fecha de inicio', tipo: 'fecha' },
    { clave: 'termino', etiqueta: 'Fecha de término', tipo: 'fecha', ayuda: 'Debe ser igual o posterior al inicio.' },
    { clave: 'foto', etiqueta: 'Imagen (opcional; JPG, PNG o WebP, máximo 5 MB)', tipo: 'foto' },
    { clave: 'aprobadaPorDireccion', etiqueta: 'La Dirección General aprobó el texto de esta promoción', tipo: 'casilla', ayuda: 'Obligatorio (RN-04).' },
  ],
  columnas: [['Título', (e) => texto(e.titulo)], ['Inicio', (e) => fechaLegible(e.inicio)], ['Término', (e) => fechaLegible(e.termino)]],
  textoBusqueda: (e) => `${texto(e.titulo)} ${texto(e.descripcion)}`,
};

export const pliqDefArticulos: PliqAcervoDef = {
  acervo: 'articulo',
  titulo: 'Artículos',
  singular: 'artículo',
  explicacion: 'Consejos de seguridad y protección civil. Formato permitido: párrafos, listas con «- », **negritas** y enlaces [texto](https://…).',
  puerta: 'articuloAsentar',
  esquema: comoEsquema(quimEsquemaArticulo),
  campos: [
    { clave: 'titulo', etiqueta: 'Título', tipo: 'linea', max: 110 },
    { clave: 'autor', etiqueta: 'Autor', tipo: 'linea', max: 80, ayuda: 'Por ejemplo: Dirección General de DAC Security.' },
    { clave: 'cuerpo', etiqueta: 'Texto del artículo', tipo: 'parrafo', max: 7000, filas: 16 },
  ],
  columnas: [['Título', (e) => texto(e.titulo)], ['Autor', (e) => texto(e.autor)]],
  textoBusqueda: (e) => `${texto(e.titulo)} ${texto(e.autor)}`,
};

export const pliqDefTrabajos: PliqAcervoDef = {
  acervo: 'trabajo',
  titulo: 'Trabajos realizados',
  singular: 'trabajo',
  explicacion: 'Instalaciones hechas por DAC, sin nombre, dirección ni datos del cliente (RN-09).',
  puerta: 'trabajoAsentar',
  esquema: comoEsquema(quimEsquemaTrabajo),
  campos: [
    { clave: 'descripcion', etiqueta: 'Descripción del trabajo', tipo: 'parrafo', max: 600, filas: 5, ayuda: 'Qué se instaló y para qué tipo de inmueble.' },
    { clave: 'sector', etiqueta: 'Sector', tipo: 'opcion', valores: PLIQ_SECTORES },
    { clave: 'fotos', etiqueta: 'Fotografías (de 1 a 6)', tipo: 'fotos', maxFotos: 6, ayuda: 'Que no se vean placas, rostros, nombres ni domicilios.' },
    { clave: 'revisadoSinDatosDelCliente', etiqueta: 'Revisé que el texto y las fotos no muestran datos del cliente', tipo: 'casilla' },
  ],
  columnas: [['Descripción', (e) => recorte(e.descripcion)], ['Sector', (e) => PLIQ_SECTORES.find((s) => s.id === e.sector)?.nombre ?? '—']],
  textoBusqueda: (e) => texto(e.descripcion),
};

export const pliqDefComentarios: PliqAcervoDef = {
  acervo: 'comentario',
  titulo: 'Comentarios de clientes',
  singular: 'comentario',
  explicacion: 'Solo comentarios que el cliente autorizó publicar. La firma puede ser nombre y ciudad, o solo el tipo de cliente.',
  puerta: 'comentarioAsentar',
  esquema: comoEsquema(quimEsquemaComentario),
  campos: [
    { clave: 'texto', etiqueta: 'Comentario', tipo: 'parrafo', max: 500, filas: 4 },
    { clave: 'firma', etiqueta: 'Firma', tipo: 'linea', max: 60, ayuda: 'Por ejemplo: «Gerente de una tienda en Puebla».' },
    { clave: 'autorizacionRegistrada', etiqueta: 'El cliente autorizó por escrito que se publique', tipo: 'casilla' },
  ],
  columnas: [['Comentario', (e) => recorte(e.texto)], ['Firma', (e) => texto(e.firma)]],
  textoBusqueda: (e) => `${texto(e.texto)} ${texto(e.firma)}`,
};

export const pliqDefPaquetes: PliqAcervoDef = {
  acervo: 'paquete',
  titulo: 'Paquetes',
  singular: 'paquete',
  explicacion: 'Soluciones armadas con productos del catálogo. Un paquete solo se publica si todos sus productos están publicados.',
  puerta: 'paqueteAsentar',
  esquema: comoEsquema(quimEsquemaPaquete),
  campos: [
    { clave: 'nombre', etiqueta: 'Nombre del paquete', tipo: 'linea', max: 90 },
    { clave: 'descripcion', etiqueta: 'Descripción', tipo: 'parrafo', max: 800, filas: 6, ayuda: 'Qué resuelve y qué se define en la visita.' },
    { clave: 'fichas', etiqueta: 'Productos del paquete (de 1 a 20)', tipo: 'fichas' },
    { clave: 'servicios', etiqueta: 'Servicios incluidos', tipo: 'opciones', valores: veloServiciosPaquete },
  ],
  columnas: [['Nombre', (e) => texto(e.nombre)], ['Productos', (e) => String((e.fichas as unknown[] | undefined)?.length ?? 0)]],
  textoBusqueda: (e) => `${texto(e.nombre)} ${texto(e.descripcion)}`,
};

/* ---------------------------------------------------------------- ADM-11 · Sucursales */

const PLIQ_CAMPOS_SUCURSAL: ReadonlyArray<readonly [string, string, number]> = [
  ['domicilio', 'Domicilio completo', 200],
  ['horario', 'Horario de atención', 120],
  ['telefono', 'Teléfono', 20],
  ['whatsapp', 'WhatsApp', 20],
  ['consultaMapa', 'Dirección para el mapa', 200],
];
const PLIQ_ETIQUETAS_SUCURSAL = Object.fromEntries(PLIQ_CAMPOS_SUCURSAL.map(([c, e]) => [c, e]));

export async function pliqVistaSucursales(contenedor: HTMLElement, alSesionPerdida: () => void): Promise<void> {
  pliqMontar(contenedor, pliqCrear('h1', { texto: 'Sucursales' }), pliqAviso('neutro', 'Cargando…'));
  let guardadas: PliqElemento[] = [];
  try {
    guardadas = (await pliqLeer<{ elementos: PliqElemento[] }>('listar', { acervo: 'sucursal', despuesDe: null, estado: null, id: null })).elementos;
  } catch (falla) {
    const f = pliqTraducirFalla(falla);
    if (PLIQ_AVISOS_SESION.has(f.aviso)) return alSesionPerdida();
    pliqMontar(contenedor, pliqCrear('h1', { texto: 'Sucursales' }), pliqAviso('error', `No se pudieron cargar las sucursales. ${f.mensaje}`));
    return;
  }

  const formulario = (sucursal: (typeof veloSucursales)[number]) => {
    const previa = guardadas.find((g) => g.id === sucursal.id);
    const avisos = pliqCrear('div', { 'aria-live': 'polite' });
    const controles = PLIQ_CAMPOS_SUCURSAL.map(([campo, etiqueta, max]) => {
      const control = pliqCrear('input', {
        id: `sucursal-${sucursal.id}-${campo}`,
        type: campo === 'telefono' || campo === 'whatsapp' ? 'tel' : 'text',
        maxlength: max,
        value: typeof previa?.[campo] === 'string' ? (previa[campo] as string) : '',
      });
      return { campo, control, nodo: pliqCrear('div', { class: 'campo' }, pliqCrear('label', { for: control.id, texto: etiqueta }), control) };
    });
    return pliqCrear('form', {
      class: 'tarjeta',
      novalidate: true,
      alSubmit: async (e: Event) => {
        e.preventDefault();
        const boton = (e.currentTarget as HTMLFormElement).querySelector('button[type=submit]') as HTMLButtonElement;
        const cuerpo: Record<string, unknown> = { sucursal: sucursal.id };
        controles.forEach((c) => (cuerpo[c.campo] = c.control.value.trim()));
        const revision = pliqRevisarAntes(quimEsquemaSucursal, cuerpo);
        if (!revision.ok) return pliqMontar(avisos, pliqAviso('error', `Revisa el campo «${PLIQ_ETIQUETAS_SUCURSAL[revision.campo ?? ''] ?? 'señalado'}».`));
        boton.disabled = true;
        try {
          await pliqEscribir('sucursalAsentar', cuerpo);
          pliqMontar(avisos, pliqAviso('exito', 'Guardado. Aparece en el sitio la próxima vez que publiques.'));
        } catch (falla) {
          const f = pliqTraducirFalla(falla);
          if (PLIQ_AVISOS_SESION.has(f.aviso)) return alSesionPerdida();
          pliqMontar(avisos, pliqAviso('error', `No se pudo guardar. ${f.mensaje}`));
        } finally {
          boton.disabled = false;
        }
      },
    },
      pliqCrear('h2', { texto: `${sucursal.estado} · ${sucursal.nombre}` }),
      previa ? null : pliqAviso('neutro', 'Esta sucursal todavía no tiene datos guardados.'),
      ...controles.map((c) => c.nodo),
      avisos,
      pliqCrear('div', { class: 'acciones' }, pliqCrear('button', { type: 'submit', class: 'boton-primario', texto: 'Guardar' })),
    );
  };

  pliqMontar(
    contenedor,
    pliqCrear('h1', { texto: 'Sucursales' }),
    pliqCrear('p', { class: 'ayuda', texto: 'Dirección, horario y teléfonos de cada sucursal. Las sucursales no se borran ni se retiran.' }),
    pliqCrear('div', { class: 'pila' }, ...veloSucursales.map(formulario)),
  );
}
