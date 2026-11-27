/**
 * ADM-03 · Fichas de producto (RF-24): buscar, filtrar por familia y estado, publicar o retirar, y
 * abrir el editor. Seis estados: vacío · cargando · con datos · error · sin permiso · parcial.
 *
 * Se leen todas las páginas (un catálogo de ~90 a 150 productos cabe en dos o tres) para que la
 * búsqueda encuentre cualquier ficha, no solo las primeras 50.
 */
import { fendaAvisos } from '@dac/nomenclatura';
import { veloEstados, veloFamilias } from '@dac/dominio';
import { pliqAviso, pliqCrear, pliqMontar, type PliqEstados } from '../nucleo/dom';
import { pliqTraducirFalla, PLIQ_AVISOS_SESION } from '../nucleo/puertas';
import { pliqHref, pliqIr } from '../nucleo/rutas';
import { pliqCambiarEstado, pliqLeerTodo, pliqTextoEstado, type PliqElemento } from './acervo';

const nombreFamilia = (id: unknown) => veloFamilias.find((f) => f.id === id)?.nombre ?? String(id ?? '—');
const PLIQ_ACCIONES: Record<string, ReadonlyArray<readonly [string, string]>> = {
  borrador: [['publicado', 'Publicar']],
  publicado: [['retirado', 'Retirar']],
  retirado: [['publicado', 'Publicar de nuevo']],
};

export function pliqVistaFichas(contenedor: HTMLElement, alSesionPerdida: () => void): void {
  let fichas: PliqElemento[] = [];
  const filtro = { estado: '', familia: '', texto: '' };
  const avisos = pliqCrear('div', { 'aria-live': 'polite' });
  const lista = pliqCrear('div', { class: 'lista', 'aria-live': 'polite' });
  const conteo = pliqCrear('p', { class: 'ayuda', role: 'status' });

  const estados: PliqEstados<PliqElemento[]> = {
    vacio: () => pliqCrear('div', { class: 'vacio tarjeta' }, pliqCrear('p', { texto: 'Aún no hay fichas. Empieza por la primera.' }),
      pliqCrear('a', { href: pliqHref('fichaEditar'), class: 'boton-primario boton-enlace', texto: 'Crear la primera ficha' })),
    cargando: () => pliqCrear('div', { 'aria-busy': 'true' }, pliqAviso('neutro', 'Cargando fichas…')),
    conDatos: (filas) => tabla(filas),
    error: (m) => pliqCrear('div', {}, pliqAviso('error', `No se pudieron cargar las fichas. ${m}`),
      pliqCrear('button', { type: 'button', class: 'boton-secundario', texto: 'Reintentar', alClick: () => void cargar() })),
    sinPermiso: () => pliqAviso('error', 'Esta cuenta no puede ver las fichas.'),
    parcial: (filas, aviso) => pliqCrear('div', {}, pliqAviso('neutro', aviso), tabla(filas)),
  };

  function visibles(): PliqElemento[] {
    const t = filtro.texto.toLowerCase();
    return fichas.filter((f) =>
      (!filtro.estado || f.estado === filtro.estado) &&
      (!filtro.familia || f.familia === filtro.familia) &&
      (!t || `${f.nombre} ${f.modelo} ${f.claveCatalogo ?? ''} ${f.marca ?? ''}`.toLowerCase().includes(t)));
  }

  function pintar(): void {
    if (fichas.length === 0) return pliqMontar(lista, estados.vacio());
    const filas = visibles();
    conteo.textContent = `Se muestran ${filas.length} de ${fichas.length} fichas.`;
    const borradores = fichas.filter((f) => f.estado === 'borrador').length;
    pliqMontar(lista, borradores
      ? estados.parcial(filas, `${borradores} ficha(s) en borrador: no aparecen en el sitio hasta que las publiques.`)
      : estados.conDatos(filas));
  }

  function tabla(filas: PliqElemento[]): HTMLElement {
    if (filas.length === 0) return pliqAviso('neutro', 'Ninguna ficha coincide con la búsqueda o los filtros.');
    return pliqCrear('table', { class: 'tabla' },
      pliqCrear('thead', {}, pliqCrear('tr', {}, ...['Clave', 'Nombre', 'Familia', 'Estado', 'Acciones'].map((c) => pliqCrear('th', { scope: 'col', texto: c })))),
      pliqCrear('tbody', {}, ...filas.map((f) =>
        pliqCrear('tr', {},
          pliqCrear('td', { class: 'clave', texto: String(f.modelo ?? '') }),
          pliqCrear('td', { texto: String(f.nombre ?? '') }),
          pliqCrear('td', { texto: nombreFamilia(f.familia) }),
          pliqCrear('td', {}, pliqCrear('span', { class: `estado estado-${f.estado ?? 'borrador'}`, texto: pliqTextoEstado(f.estado) })),
          pliqCrear('td', { class: 'acciones-fila' },
            pliqCrear('button', { type: 'button', class: 'boton-secundario', texto: 'Editar', alClick: () => pliqIr('fichaEditar', f.id) }),
            ...(PLIQ_ACCIONES[f.estado ?? 'borrador'] ?? []).map(([destino, texto]) => pliqCrear('button', {
              type: 'button',
              class: 'boton-secundario',
              texto,
              alClick: async (e: Event) => {
                const boton = e.currentTarget as HTMLButtonElement;
                boton.disabled = true;
                try {
                  await pliqCambiarEstado('ficha', f.id, destino);
                  f.estado = destino;
                  pliqMontar(avisos, pliqAviso('exito', `«${String(f.nombre)}» quedó como ${pliqTextoEstado(destino).toLowerCase()}. Llega al sitio cuando publiques.`));
                  pintar();
                } catch (falla) {
                  const x = pliqTraducirFalla(falla);
                  if (PLIQ_AVISOS_SESION.has(x.aviso)) return alSesionPerdida();
                  const motivo = x.campo === 'paquete' ? ' Este producto forma parte de un paquete publicado: retira primero el paquete o quítalo de él.' : '';
                  pliqMontar(avisos, pliqAviso('error', `No se pudo cambiar el estado.${motivo} ${x.mensaje}`));
                  boton.disabled = false;
                }
              },
            })),
          ),
        ),
      )),
    );
  }

  async function cargar(): Promise<void> {
    pliqMontar(lista, estados.cargando());
    try {
      fichas = (await pliqLeerTodo('ficha')).sort((a, b) => String(a.modelo).localeCompare(String(b.modelo)));
      pintar();
    } catch (falla) {
      const f = pliqTraducirFalla(falla);
      if (PLIQ_AVISOS_SESION.has(f.aviso)) return alSesionPerdida();
      pliqMontar(lista, f.aviso === fendaAvisos.sinPermiso ? estados.sinPermiso() : estados.error(f.mensaje));
    }
  }

  const buscador = pliqCrear('input', { type: 'search', id: 'fichas-buscar', placeholder: 'Nombre, clave o marca', maxlength: 60 });
  buscador.addEventListener('input', () => { filtro.texto = buscador.value.trim(); pintar(); });
  const selectorEstado = pliqCrear('select', { id: 'fichas-estado', alChange: (e: Event) => { filtro.estado = (e.target as HTMLSelectElement).value; pintar(); } },
    pliqCrear('option', { value: '', texto: 'Todos los estados' }),
    ...veloEstados.map((x) => pliqCrear('option', { value: x, texto: pliqTextoEstado(x) })));
  const selectorFamilia = pliqCrear('select', { id: 'fichas-familia', alChange: (e: Event) => { filtro.familia = (e.target as HTMLSelectElement).value; pintar(); } },
    pliqCrear('option', { value: '', texto: 'Todas las familias' }),
    ...veloFamilias.map((f) => pliqCrear('option', { value: f.id, texto: f.nombre })));

  pliqMontar(
    contenedor,
    pliqCrear('header', { class: 'encabezado-vista' },
      pliqCrear('h1', { texto: 'Fichas de producto' }),
      pliqCrear('button', { type: 'button', class: 'boton-primario', texto: 'Nueva ficha', alClick: () => pliqIr('fichaEditar') }),
    ),
    pliqCrear('p', { class: 'ayuda', texto: 'Cada producto del catálogo. Las fichas nuevas nacen como borrador; publícalas aquí y luego usa «Publicar» para llevar los cambios al sitio.' }),
    pliqCrear('div', { class: 'filtros filtros-tres' },
      pliqCrear('div', {}, pliqCrear('label', { for: 'fichas-buscar', texto: 'Buscar' }), buscador),
      pliqCrear('div', {}, pliqCrear('label', { for: 'fichas-familia', texto: 'Familia' }), selectorFamilia),
      pliqCrear('div', {}, pliqCrear('label', { for: 'fichas-estado', texto: 'Estado' }), selectorEstado),
    ),
    conteo,
    avisos,
    lista,
  );
  void cargar();
}
