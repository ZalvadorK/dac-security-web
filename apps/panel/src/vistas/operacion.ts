/**
 * ADM-02 Tablero · ADM-07 Bitácora · ADM-08 Publicar. Las pantallas de contenido están en
 * `acervo.ts` y `contenido.ts`. Cada una con sus seis estados.
 */
import { fendaAvisos } from '@dac/nomenclatura';
import { pliqAviso, pliqCrear, pliqMontar } from '../nucleo/dom';
import { pliqEscribir, pliqLeer, pliqTraducirFalla, PLIQ_AVISOS_SESION } from '../nucleo/puertas';
import { pliqHref, type PliqSenda } from '../nucleo/rutas';

interface PliqAsiento {
  id: string;
  quien: string;
  correo: string | null;
  acervo: string;
  documento: string;
  operacion: string;
  cuando?: { _seconds?: number; seconds?: number };
  cambios?: Record<string, { antes: unknown; despues: unknown }>;
}

function pliqFecha(c: PliqAsiento['cuando']): string {
  const s = c?._seconds ?? c?.seconds;
  return s ? new Date(s * 1000).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
}

async function pliqProteger<T>(contenedor: HTMLElement, alSesionPerdida: () => void, tarea: () => Promise<T>): Promise<T | null> {
  try {
    return await tarea();
  } catch (falla) {
    const f = pliqTraducirFalla(falla);
    if (PLIQ_AVISOS_SESION.has(f.aviso)) {
      alSesionPerdida();
      return null;
    }
    pliqMontar(contenedor, pliqAviso('error', f.aviso === fendaAvisos.sinPermiso ? 'Esta cuenta no puede ver esta sección.' : f.mensaje));
    return null;
  }
}

/* ---------------------------------------------------------------- ADM-02 · Tablero */

export function pliqVistaTablero(contenedor: HTMLElement): void {
  const accesos: Array<[PliqSenda, string, string]> = [
    ['fichas', 'Fichas de producto', 'Alta, cambios y estado de los productos del catálogo.'],
    ['paquetes', 'Paquetes', 'Soluciones armadas con productos del catálogo.'],
    ['promociones', 'Promociones', 'Ofertas con fecha de inicio y de término.'],
    ['articulos', 'Artículos', 'Consejos de seguridad y protección civil.'],
    ['trabajos', 'Trabajos realizados', 'Instalaciones hechas, sin datos del cliente.'],
    ['comentarios', 'Comentarios', 'Opiniones de clientes que autorizaron publicarlas.'],
    ['sucursales', 'Sucursales', 'Dirección, horario y teléfonos.'],
    ['publicar', 'Publicar', 'Llevar los cambios al sitio y volver atrás si algo sale mal.'],
    ['bitacora', 'Bitácora', 'Quién cambió qué y cuándo.'],
  ];
  pliqMontar(
    contenedor,
    pliqCrear('h1', { texto: 'Estado del sitio' }),
    pliqCrear('p', { class: 'ayuda', texto: 'Los cambios se guardan como borrador y aparecen en el sitio solo después de publicar.' }),
    pliqCrear('div', { class: 'rejilla' }, ...accesos.map(([senda, titulo, texto]) =>
      pliqCrear('a', { href: pliqHref(senda), class: 'tarjeta acceso' }, pliqCrear('h2', { texto: titulo }), pliqCrear('p', { texto })),
    )),
  );
}

/* ---------------------------------------------------------------- ADM-07 · Bitácora (solo lectura) */

export async function pliqVistaBitacora(contenedor: HTMLElement, alSesionPerdida: () => void): Promise<void> {
  pliqMontar(contenedor, pliqCrear('h1', { texto: 'Bitácora' }), pliqAviso('neutro', 'Cargando…'));
  const pagina = await pliqProteger(contenedor, alSesionPerdida, () => pliqLeer<{ elementos: PliqAsiento[]; siguiente: string | null }>('bitacoraLeer', { despuesDe: null }));
  if (!pagina) return;
  if (pagina.elementos.length === 0) {
    pliqMontar(contenedor, pliqCrear('h1', { texto: 'Bitácora' }), pliqAviso('neutro', 'Aún no hay cambios registrados.'));
    return;
  }
  pliqMontar(
    contenedor,
    pliqCrear('h1', { texto: 'Bitácora' }),
    pliqCrear('p', { class: 'ayuda', texto: 'Cada cambio guarda el valor anterior. Nadie puede editar ni borrar esta lista.' }),
    pliqCrear('table', { class: 'tabla' },
      pliqCrear('thead', {}, pliqCrear('tr', {}, ...['Cuándo', 'Quién', 'Qué', 'Operación', 'Campos'].map((c) => pliqCrear('th', { scope: 'col', texto: c })))),
      pliqCrear('tbody', {}, ...pagina.elementos.map((a) =>
        pliqCrear('tr', {},
          pliqCrear('td', { texto: pliqFecha(a.cuando) }),
          pliqCrear('td', { texto: a.correo ?? a.quien }),
          pliqCrear('td', { texto: a.acervo }),
          pliqCrear('td', { texto: a.operacion }),
          pliqCrear('td', { texto: Object.keys(a.cambios ?? {}).join(', ') || '—' }),
        ),
      )),
    ),
    pagina.siguiente ? pliqAviso('neutro', 'Se muestran los 50 cambios más recientes.') : null,
  );
}

/* ---------------------------------------------------------------- ADM-08 · Publicar */

const PLIQ_MOTIVOS = ['Cambios en el catálogo', 'Paquete nuevo o modificado', 'Promoción nueva o retirada', 'Artículo nuevo', 'Trabajos o comentarios', 'Datos de sucursales', 'Corrección de datos'] as const;

export function pliqVistaPublicar(contenedor: HTMLElement, alSesionPerdida: () => void): void {
  const avisos = pliqCrear('div', { 'aria-live': 'polite' });
  const motivo = pliqCrear('select', { id: 'publicar-motivo' }, ...PLIQ_MOTIVOS.map((m) => pliqCrear('option', { value: m, texto: m })));
  const boton = pliqCrear('button', { type: 'submit', class: 'boton-primario', texto: 'Publicar ahora' });
  pliqMontar(
    contenedor,
    pliqCrear('form', {
      class: 'tarjeta',
      novalidate: true,
      alSubmit: async (e: Event) => {
        e.preventDefault();
        boton.disabled = true;
        const hecho = await pliqProteger(avisos, alSesionPerdida, () => pliqEscribir<{ id: string }>('publicarSitio', { motivo: motivo.value }));
        if (hecho) pliqMontar(avisos, pliqAviso('exito', 'Publicación solicitada. El sitio se actualiza en unos minutos.'));
        boton.disabled = false;
      },
    },
      pliqCrear('h1', { texto: 'Publicar el sitio' }),
      pliqCrear('p', { class: 'ayuda', texto: 'Se publica todo lo que está marcado como «publicado»: fichas, paquetes, promociones vigentes, artículos, trabajos y comentarios, además de las sucursales. Cada publicación queda guardada en la bitácora.' }),
      pliqCrear('label', { for: 'publicar-motivo', texto: 'Motivo' }),
      motivo,
      avisos,
      boton,
    ),
  );
}
