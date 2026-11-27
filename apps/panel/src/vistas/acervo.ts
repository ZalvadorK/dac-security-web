/**
 * Listas y editores de contenido con ciclo de vida (ADM-05, ADM-06, ADM-09, ADM-10, ADM-12):
 * promociones, artículos, trabajos realizados, comentarios y paquetes. Una sola mecánica para que la
 * persona que entra cada tres meses encuentre siempre lo mismo.
 *
 * Seis estados de la lista: vacío · cargando · con datos · error · sin permiso · parcial (hay más
 * páginas). Mapa de captura: ningún valor conocido se teclea (P4). Las fechas usan selector de fecha,
 * los valores cerrados son listas o casillas, los productos de un paquete se eligen de la lista real.
 *
 * Todo se guarda como borrador; publicar, retirar o volver a borrador son botones aparte que usan la
 * puerta de estado. El navegador revisa antes solo para avisar: el servidor vuelve a verificar todo.
 */
import { fendaAvisos } from '@dac/nomenclatura';
import { ORVO_FOTO_BYTES, veloEstados, type QuimEsquema } from '@dac/dominio';
import { pliqAviso, pliqCrear, pliqMontar, type PliqEstados } from '../nucleo/dom';
import { pliqEscribir, pliqLeer, pliqRevisarAntes, pliqTraducirFalla, PLIQ_AVISOS_SESION, type PliqPuerta } from '../nucleo/puertas';

export type PliqAcervoEditable = 'promocion' | 'articulo' | 'trabajo' | 'comentario' | 'paquete';

export interface PliqOpcion {
  readonly id: string;
  readonly nombre: string;
}

export interface PliqCampoDef {
  readonly clave: string;
  readonly etiqueta: string;
  readonly ayuda?: string;
  readonly tipo: 'linea' | 'parrafo' | 'fecha' | 'opcion' | 'opciones' | 'casilla' | 'fotos' | 'foto' | 'fichas';
  readonly max?: number;
  readonly filas?: number;
  readonly valores?: ReadonlyArray<PliqOpcion>;
  readonly maxFotos?: number;
}

export interface PliqAcervoDef {
  readonly acervo: PliqAcervoEditable;
  readonly titulo: string;
  readonly singular: string;
  /** Una frase: qué hace esta pantalla (contrato del panel). */
  readonly explicacion: string;
  readonly puerta: PliqPuerta;
  readonly esquema: QuimEsquema<Record<string, unknown>>;
  readonly campos: ReadonlyArray<PliqCampoDef>;
  /** Columnas de la lista: encabezado y cómo se obtiene el texto. */
  readonly columnas: ReadonlyArray<readonly [string, (e: PliqElemento) => string]>;
  /** Texto con el que se busca en la lista. */
  readonly textoBusqueda: (e: PliqElemento) => string;
}

export type PliqElemento = Record<string, unknown> & { id: string; estado?: string };

interface PliqPagina {
  elementos: PliqElemento[];
  siguiente: string | null;
}

const PLIQ_ACCIONES_ESTADO: Record<string, ReadonlyArray<readonly [string, string]>> = {
  borrador: [['publicado', 'Publicar'], ['retirado', 'Retirar']],
  publicado: [['retirado', 'Retirar'], ['borrador', 'Volver a borrador']],
  retirado: [['publicado', 'Publicar de nuevo'], ['borrador', 'Volver a borrador']],
};

export const pliqTextoEstado = (estado?: string) => (estado ? estado.charAt(0).toUpperCase() + estado.slice(1) : '—');

/* ---------------------------------------------------------------- utilidades compartidas */

export async function pliqLeerArchivoBase64(archivo: File): Promise<string> {
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  let binario = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binario);
}

/** Envía una fotografía a la puerta de archivos; el servidor la verifica y la vuelve a generar. */
export async function pliqSubirFoto(archivo: File): Promise<string> {
  if (archivo.size > ORVO_FOTO_BYTES) throw new Error(`La fotografía pesa más de ${Math.round(ORVO_FOTO_BYTES / 1048576)} MB.`);
  if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) throw new Error('La fotografía debe ser JPG, PNG o WebP.');
  const resultado = await pliqEscribir<{ id: string }>('archivoRecibir', { clase: 'foto', contenidoBase64: await pliqLeerArchivoBase64(archivo) });
  return resultado.id;
}

/** Lee todas las páginas de un acervo (para elegir productos de un paquete o buscar en la lista completa). */
export async function pliqLeerTodo(acervo: string, estado: string | null = null): Promise<PliqElemento[]> {
  const todos: PliqElemento[] = [];
  let despuesDe: string | null = null;
  for (let vuelta = 0; vuelta < 20; vuelta++) {
    const pagina: PliqPagina = await pliqLeer<PliqPagina>('listar', { acervo, despuesDe, estado, id: null });
    todos.push(...pagina.elementos);
    if (!pagina.siguiente) break;
    despuesDe = pagina.siguiente;
  }
  return todos;
}

/** Cambia el estado de un documento (borrador, publicado, retirado). */
export async function pliqCambiarEstado(acervo: string, id: string, destino: string): Promise<void> {
  await pliqEscribir('fichaEstado', { acervo, id, destino });
}

function pliqCampoTexto(id: string, max: number, filas?: number) {
  const control = filas ? pliqCrear('textarea', { id, maxlength: max, rows: filas }) : pliqCrear('input', { id, type: 'text', maxlength: max });
  const contador = pliqCrear('span', { class: 'contador', 'aria-live': 'polite', texto: `0 / ${max}` });
  const actualizar = () => (contador.textContent = `${control.value.length} / ${max}`);
  control.addEventListener('input', actualizar);
  return { control, contador, actualizar };
}

/* ---------------------------------------------------------------- lista */

export function pliqVistaAcervo(contenedor: HTMLElement, def: PliqAcervoDef, alSesionPerdida: () => void): void {
  let estado: string | null = null;
  let elementos: PliqElemento[] = [];
  let siguiente: string | null = null;
  const avisos = pliqCrear('div', { 'aria-live': 'polite' });
  const lista = pliqCrear('div', { class: 'lista', 'aria-live': 'polite' });
  const buscador = pliqCrear('input', { type: 'search', id: `${def.acervo}-buscar`, placeholder: 'Escribe para buscar', maxlength: 60 });

  const manejarFalla = (falla: unknown, destino: HTMLElement) => {
    const f = pliqTraducirFalla(falla);
    if (PLIQ_AVISOS_SESION.has(f.aviso)) return alSesionPerdida();
    pliqMontar(destino, f.aviso === fendaAvisos.sinPermiso ? estados.sinPermiso() : estados.error(f.mensaje));
  };

  const tabla = (filas: PliqElemento[]): HTMLElement => {
    const t = buscador.value.trim().toLowerCase();
    const visibles = t ? filas.filter((e) => def.textoBusqueda(e).toLowerCase().includes(t)) : filas;
    if (visibles.length === 0) return pliqAviso('neutro', 'Nada coincide con la búsqueda.');
    return pliqCrear('table', { class: 'tabla' },
      pliqCrear('thead', {}, pliqCrear('tr', {}, ...[...def.columnas.map(([c]) => c), 'Estado', 'Acciones'].map((c) => pliqCrear('th', { scope: 'col', texto: c })))),
      pliqCrear('tbody', {}, ...visibles.map((e) =>
        pliqCrear('tr', {},
          ...def.columnas.map(([, valor]) => pliqCrear('td', { texto: valor(e) })),
          pliqCrear('td', {}, pliqCrear('span', { class: `estado estado-${e.estado ?? 'borrador'}`, texto: pliqTextoEstado(e.estado) })),
          pliqCrear('td', { class: 'acciones-fila' },
            pliqCrear('button', { type: 'button', class: 'boton-secundario', texto: 'Editar', alClick: () => void pliqEditorAcervo(contenedor, def, e.id, alSesionPerdida) }),
            ...(PLIQ_ACCIONES_ESTADO[e.estado ?? 'borrador'] ?? []).map(([destino, texto]) =>
              pliqCrear('button', {
                type: 'button',
                class: 'boton-secundario',
                texto,
                alClick: async (ev: Event) => {
                  const boton = ev.currentTarget as HTMLButtonElement;
                  boton.disabled = true;
                  try {
                    await pliqCambiarEstado(def.acervo, e.id, destino);
                    pliqMontar(avisos, pliqAviso('exito', `Listo: quedó como «${pliqTextoEstado(destino)}». Los cambios llegan al sitio cuando publiques.`));
                    void cargar();
                  } catch (falla) {
                    const f = pliqTraducirFalla(falla);
                    if (PLIQ_AVISOS_SESION.has(f.aviso)) return alSesionPerdida();
                    const motivo = f.campo === 'fichas' ? ' Algún producto del paquete no está publicado.' : '';
                    pliqMontar(avisos, pliqAviso('error', `No se pudo cambiar el estado.${motivo} ${f.mensaje}`));
                    boton.disabled = false;
                  }
                },
              }),
            ),
          ),
        ),
      )),
    );
  };

  const estados: PliqEstados<PliqElemento[]> = {
    vacio: () => pliqCrear('div', { class: 'vacio tarjeta' },
      pliqCrear('p', { texto: estado ? `No hay ${def.titulo.toLowerCase()} en estado «${estado}».` : `Aún no hay ${def.titulo.toLowerCase()}. Empieza por el primero.` }),
      pliqCrear('button', { type: 'button', class: 'boton-primario', texto: `Crear ${def.singular}`, alClick: () => void pliqEditorAcervo(contenedor, def, null, alSesionPerdida) }),
    ),
    cargando: () => pliqCrear('div', { class: 'esqueleto', 'aria-busy': 'true' }, pliqAviso('neutro', 'Cargando…')),
    conDatos: (filas) => tabla(filas),
    error: (m) => pliqCrear('div', {}, pliqAviso('error', `No se pudo cargar la lista. ${m}`),
      pliqCrear('button', { type: 'button', class: 'boton-secundario', texto: 'Reintentar', alClick: () => void cargar() })),
    sinPermiso: () => pliqAviso('error', 'Esta cuenta no puede ver esta sección.'),
    parcial: (filas, aviso) => pliqCrear('div', {}, tabla(filas), pliqAviso('neutro', aviso),
      pliqCrear('button', { type: 'button', class: 'boton-secundario', texto: 'Cargar más', alClick: () => void cargarMas() })),
  };

  const pintar = () => {
    if (elementos.length === 0) pliqMontar(lista, estados.vacio());
    else if (siguiente) pliqMontar(lista, estados.parcial(elementos, `Se muestran ${elementos.length}. Hay más.`));
    else pliqMontar(lista, estados.conDatos(elementos));
  };

  async function cargar() {
    pliqMontar(lista, estados.cargando());
    try {
      const pagina = await pliqLeer<PliqPagina>('listar', { acervo: def.acervo, despuesDe: null, estado, id: null });
      elementos = pagina.elementos;
      siguiente = pagina.siguiente;
      pintar();
    } catch (falla) {
      manejarFalla(falla, lista);
    }
  }

  async function cargarMas() {
    if (!siguiente) return;
    try {
      const pagina = await pliqLeer<PliqPagina>('listar', { acervo: def.acervo, despuesDe: siguiente, estado, id: null });
      elementos = elementos.concat(pagina.elementos);
      siguiente = pagina.siguiente;
      pintar();
    } catch (falla) {
      manejarFalla(falla, lista);
    }
  }

  const filtro = pliqCrear(
    'select',
    { id: `${def.acervo}-estado`, alChange: (e: Event) => { estado = (e.target as HTMLSelectElement).value || null; void cargar(); } },
    pliqCrear('option', { value: '', texto: 'Todos los estados' }),
    ...veloEstados.map((x) => pliqCrear('option', { value: x, texto: pliqTextoEstado(x) })),
  );
  buscador.addEventListener('input', () => { if (elementos.length) pintar(); });

  pliqMontar(
    contenedor,
    pliqCrear('header', { class: 'encabezado-vista' },
      pliqCrear('h1', { texto: def.titulo }),
      pliqCrear('button', { type: 'button', class: 'boton-primario', texto: `Nuevo: ${def.singular}`, alClick: () => void pliqEditorAcervo(contenedor, def, null, alSesionPerdida) }),
    ),
    pliqCrear('p', { class: 'ayuda', texto: def.explicacion }),
    pliqCrear('div', { class: 'filtros' },
      pliqCrear('label', { for: `${def.acervo}-buscar`, texto: 'Buscar' }), buscador,
      pliqCrear('label', { for: `${def.acervo}-estado`, texto: 'Estado' }), filtro),
    avisos,
    lista,
  );
  void cargar();
}

/* ---------------------------------------------------------------- editor */

interface PliqControl {
  leer: () => Promise<unknown>;
  poner: (valor: unknown) => void;
  nodo: HTMLElement;
}

function pliqControlPara(def: PliqAcervoDef, campo: PliqCampoDef, fichasDisponibles: PliqElemento[]): PliqControl {
  const id = `${def.acervo}-${campo.clave}`;
  const etiqueta = pliqCrear('label', { for: id, texto: campo.etiqueta });
  const ayuda = campo.ayuda ? pliqCrear('p', { class: 'ayuda', texto: campo.ayuda }) : null;
  switch (campo.tipo) {
    case 'linea':
    case 'parrafo': {
      const t = pliqCampoTexto(id, campo.max ?? 120, campo.tipo === 'parrafo' ? (campo.filas ?? 6) : undefined);
      return {
        leer: async () => t.control.value.trim(),
        poner: (v) => { t.control.value = typeof v === 'string' ? v : ''; t.actualizar(); },
        nodo: pliqCrear('div', { class: 'campo' }, etiqueta, ayuda, t.control, t.contador),
      };
    }
    case 'fecha': {
      const control = pliqCrear('input', { id, type: 'date', min: '2026-01-01', max: '2100-12-31' });
      return { leer: async () => control.value, poner: (v) => (control.value = typeof v === 'string' ? v : ''), nodo: pliqCrear('div', { class: 'campo' }, etiqueta, ayuda, control) };
    }
    case 'opcion': {
      const control = pliqCrear('select', { id },
        pliqCrear('option', { value: '', texto: `Elige ${campo.etiqueta.toLowerCase()}` }),
        ...(campo.valores ?? []).map((o) => pliqCrear('option', { value: o.id, texto: o.nombre })));
      return { leer: async () => control.value, poner: (v) => (control.value = typeof v === 'string' ? v : ''), nodo: pliqCrear('div', { class: 'campo' }, etiqueta, ayuda, control) };
    }
    case 'opciones': {
      const casillas = (campo.valores ?? []).map((o) => ({ o, c: pliqCrear('input', { type: 'checkbox', id: `${id}-${o.id}`, value: o.id }) }));
      return {
        leer: async () => casillas.filter((x) => x.c.checked).map((x) => x.o.id),
        poner: (v) => { const s = new Set(Array.isArray(v) ? v : []); casillas.forEach((x) => (x.c.checked = s.has(x.o.id))); },
        nodo: pliqCrear('fieldset', { class: 'campo' }, pliqCrear('legend', { texto: campo.etiqueta }), ayuda,
          ...casillas.map((x) => pliqCrear('label', { class: 'casilla', for: x.c.id }, x.c, x.o.nombre))),
      };
    }
    case 'casilla': {
      const control = pliqCrear('input', { type: 'checkbox', id });
      return {
        leer: async () => control.checked,
        poner: (v) => (control.checked = v === true),
        nodo: pliqCrear('div', { class: 'campo confirmacion' }, pliqCrear('label', { class: 'casilla', for: id }, control, campo.etiqueta), ayuda),
      };
    }
    case 'foto':
    case 'fotos': {
      const maximo = campo.tipo === 'foto' ? 1 : (campo.maxFotos ?? 6);
      let actuales: string[] = [];
      const resumen = pliqCrear('p', { class: 'ayuda', 'aria-live': 'polite' });
      const vistas = pliqCrear('div', { class: 'vistas-previas' });
      const control = pliqCrear('input', { id, type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: maximo > 1 });
      const quitar = pliqCrear('button', { type: 'button', class: 'boton-secundario', texto: 'Quitar las fotografías guardadas', alClick: () => { actuales = []; pintar(); } });
      const pintar = () => {
        resumen.textContent = actuales.length ? `${actuales.length} fotografía(s) guardada(s).` : 'Sin fotografías guardadas.';
        quitar.hidden = actuales.length === 0;
      };
      control.addEventListener('change', () => {
        vistas.replaceChildren();
        for (const archivo of Array.from(control.files ?? []).slice(0, maximo)) {
          vistas.append(pliqCrear('img', { src: URL.createObjectURL(archivo), alt: `Vista previa de ${archivo.name}`, class: 'miniatura' }));
        }
      });
      pintar();
      return {
        leer: async () => {
          const nuevos = Array.from(control.files ?? []).slice(0, maximo);
          if (nuevos.length) {
            const ids: string[] = [];
            for (const archivo of nuevos) ids.push(await pliqSubirFoto(archivo));
            actuales = maximo === 1 ? ids : actuales.concat(ids).slice(0, maximo);
            control.value = '';
            vistas.replaceChildren();
            pintar();
          }
          return maximo === 1 ? (actuales[0] ?? null) : actuales;
        },
        poner: (v) => { actuales = Array.isArray(v) ? (v as string[]) : typeof v === 'string' ? [v] : []; pintar(); },
        nodo: pliqCrear('div', { class: 'campo' }, etiqueta, ayuda, control, vistas, resumen, quitar),
      };
    }
    case 'fichas': {
      const buscar = pliqCrear('input', { type: 'search', id: `${id}-buscar`, placeholder: 'Buscar por nombre o clave', maxlength: 60 });
      const seleccion = new Set<string>();
      const conteo = pliqCrear('p', { class: 'ayuda', 'aria-live': 'polite' });
      const caja = pliqCrear('div', { class: 'selector-fichas' });
      const pintar = () => {
        const t = buscar.value.trim().toLowerCase();
        const visibles = fichasDisponibles.filter((f) => !t || `${f.nombre} ${f.modelo}`.toLowerCase().includes(t) || seleccion.has(f.id));
        caja.replaceChildren(...visibles.map((f) => {
          const c = pliqCrear('input', { type: 'checkbox', id: `${id}-${f.id}`, checked: seleccion.has(f.id) });
          c.addEventListener('change', () => { c.checked ? seleccion.add(f.id) : seleccion.delete(f.id); conteo.textContent = `${seleccion.size} producto(s) elegido(s), máximo 20.`; });
          const aviso = f.estado !== 'publicado' ? ` · ${pliqTextoEstado(f.estado)}` : '';
          return pliqCrear('label', { class: 'casilla fila-ficha', for: c.id }, c, `${f.modelo} · ${f.nombre}${aviso}`);
        }));
        conteo.textContent = `${seleccion.size} producto(s) elegido(s), máximo 20.`;
      };
      buscar.addEventListener('input', pintar);
      pintar();
      return {
        leer: async () => fichasDisponibles.filter((f) => seleccion.has(f.id)).map((f) => f.id),
        poner: (v) => { seleccion.clear(); (Array.isArray(v) ? v : []).forEach((x) => seleccion.add(String(x))); pintar(); },
        nodo: pliqCrear('fieldset', { class: 'campo' }, pliqCrear('legend', { texto: campo.etiqueta }), ayuda,
          pliqCrear('label', { for: buscar.id, texto: 'Buscar producto' }), buscar, conteo, caja),
      };
    }
  }
}

export async function pliqEditorAcervo(contenedor: HTMLElement, def: PliqAcervoDef, idActual: string | null, alSesionPerdida: () => void): Promise<void> {
  pliqMontar(contenedor, pliqAviso('neutro', idActual ? 'Cargando…' : 'Preparando…'));
  let fichas: PliqElemento[] = [];
  let actual: PliqElemento | null = null;
  try {
    if (def.campos.some((c) => c.tipo === 'fichas')) fichas = await pliqLeerTodo('ficha');
    if (idActual) actual = (await pliqLeer<PliqPagina>('listar', { acervo: def.acervo, despuesDe: null, estado: null, id: idActual })).elementos[0] ?? null;
  } catch (falla) {
    const f = pliqTraducirFalla(falla);
    if (PLIQ_AVISOS_SESION.has(f.aviso)) return alSesionPerdida();
    pliqMontar(contenedor, pliqAviso('error', f.aviso === fendaAvisos.noEncontrado ? 'No se encontró. Puede que ya no exista.' : f.mensaje),
      pliqCrear('button', { type: 'button', class: 'boton-secundario', texto: 'Volver a la lista', alClick: () => pliqVistaAcervo(contenedor, def, alSesionPerdida) }));
    return;
  }

  const controles = new Map(def.campos.map((c) => [c.clave, pliqControlPara(def, c, fichas)]));
  if (actual) for (const [clave, control] of controles) control.poner(actual[clave]);
  const avisos = pliqCrear('div', { 'aria-live': 'polite' });
  let idGuardado = idActual;
  const etiquetaDe = (campo?: string) => def.campos.find((c) => c.clave === campo)?.etiqueta ?? 'señalado';

  const guardar = async (e: Event) => {
    e.preventDefault();
    const boton = (e.currentTarget as HTMLFormElement).querySelector('button[type=submit]') as HTMLButtonElement;
    boton.disabled = true;
    try {
      pliqMontar(avisos, pliqAviso('neutro', 'Guardando…'));
      const cuerpo: Record<string, unknown> = { id: idGuardado };
      for (const [clave, control] of controles) cuerpo[clave] = await control.leer();
      const revision = pliqRevisarAntes(def.esquema, cuerpo);
      if (!revision.ok) {
        pliqMontar(avisos, pliqAviso('error', `Revisa el campo «${etiquetaDe(revision.campo)}». Tus datos siguen aquí.`));
        return;
      }
      const { id } = await pliqEscribir<{ id: string }>(def.puerta, cuerpo);
      idGuardado = id;
      pliqMontar(avisos, pliqAviso('exito', 'Guardado como borrador. Publícalo desde la lista y después usa «Publicar» para llevarlo al sitio.'));
    } catch (falla) {
      const f = pliqTraducirFalla(falla);
      if (PLIQ_AVISOS_SESION.has(f.aviso)) return alSesionPerdida();
      const campo = f.campo ? ` Campo: «${etiquetaDe(f.campo)}».` : '';
      pliqMontar(avisos, pliqAviso('error', `No se pudo guardar. Tus cambios siguen aquí; intenta de nuevo. ${falla instanceof Error && !f.campo ? falla.message : f.mensaje}${campo}`));
    } finally {
      boton.disabled = false;
    }
  };

  pliqMontar(
    contenedor,
    pliqCrear('form', { class: 'tarjeta editor', novalidate: true, alSubmit: guardar },
      pliqCrear('h1', { texto: idActual ? `Editar ${def.singular}` : `Nuevo: ${def.singular}` }),
      actual ? pliqCrear('p', { class: 'ayuda' }, 'Estado actual: ', pliqCrear('span', { class: `estado estado-${actual.estado ?? 'borrador'}`, texto: pliqTextoEstado(actual.estado) })) : null,
      ...Array.from(controles.values()).map((c) => c.nodo),
      avisos,
      pliqCrear('div', { class: 'acciones' },
        pliqCrear('button', { type: 'submit', class: 'boton-primario', texto: 'Guardar borrador' }),
        pliqCrear('button', { type: 'button', class: 'boton-secundario', texto: 'Volver a la lista', alClick: () => pliqVistaAcervo(contenedor, def, alSesionPerdida) }),
      ),
    ),
  );
}
