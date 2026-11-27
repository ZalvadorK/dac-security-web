/**
 * ADM-04 · Editor de ficha (RF-24, RF-27, CU-04, CA-10). Mapa de captura (brief del panel, adenda del
 * 12 nov):
 *
 *   nombre ............. texto de una línea con contador (3–90)
 *   clave del sitio .... texto corto (DAC-VV-001…), única; la que ve el visitante
 *   clave del catálogo . texto corto opcional; interna, nunca se publica
 *   marca .............. texto corto opcional, solo si el catálogo la nombra
 *   descripción ........ área de texto con contador (20–1200)
 *   familia ............ lista desplegable (siete familias)          · P4: nunca tecleada
 *   necesidades ........ casillas (una o más)                         · P4
 *   características .... pares etiqueta/valor (máx. 12)
 *   fotografía ......... selector de archivo con vista previa → puerta de archivos
 *
 * Precio, garantía y ficha técnica ya no se capturan: se confirman en la cotización personal
 * (indicación del cliente, CR-0003 por firmar). Se envían vacíos.
 *
 * Al lado del formulario se ve la tarjeta tal como la verá el visitante (contrato del panel).
 */
import { quimEsquemaFicha, veloFamilias, veloNecesidades, type VeloFichaEntrada } from '@dac/dominio';
import { pliqAviso, pliqCrear, pliqMontar } from '../nucleo/dom';
import { pliqEscribir, pliqLeer, pliqRevisarAntes, pliqTraducirFalla, PLIQ_AVISOS_SESION } from '../nucleo/puertas';
import { pliqIr, pliqParametro } from '../nucleo/rutas';
import { pliqSubirFoto, pliqTextoEstado } from './acervo';

const PLIQ_ETIQUETAS: Record<string, string> = {
  nombre: 'Nombre',
  modelo: 'Clave del sitio',
  claveCatalogo: 'Clave del catálogo impreso',
  marca: 'Marca',
  descripcion: 'Descripción',
  familia: 'Familia',
  necesidades: 'Para quién es',
  caracteristicas: 'Características',
  foto: 'Fotografía',
};

function pliqCampoTexto(id: string, etiqueta: string, max: number, opciones: { multilinea?: boolean; ayuda?: string } = {}) {
  const control = opciones.multilinea ? pliqCrear('textarea', { id, maxlength: max, rows: 7 }) : pliqCrear('input', { id, type: 'text', maxlength: max });
  const contador = pliqCrear('span', { class: 'contador', 'aria-live': 'polite', texto: `0 / ${max}` });
  const actualizar = () => (contador.textContent = `${control.value.length} / ${max}`);
  control.addEventListener('input', actualizar);
  const nodo = pliqCrear('div', { class: 'campo' }, pliqCrear('label', { for: id, texto: etiqueta }),
    opciones.ayuda ? pliqCrear('p', { class: 'ayuda', texto: opciones.ayuda }) : null, control, contador);
  return { control, nodo, actualizar };
}

export async function pliqVistaFichaEditar(contenedor: HTMLElement, alSesionPerdida: () => void): Promise<void> {
  let idActual = pliqParametro();
  const avisos = pliqCrear('div', { 'aria-live': 'polite' });

  const nombre = pliqCampoTexto('ficha-nombre', 'Nombre', 90, { ayuda: 'Como aparece en el catálogo, sin abreviaturas.' });
  const modelo = pliqCampoTexto('ficha-modelo', 'Clave del sitio', 40, { ayuda: 'Formato DAC-familia-número, por ejemplo DAC-VV-013. No se repite.' });
  const claveCatalogo = pliqCampoTexto('ficha-clave-catalogo', 'Clave del catálogo impreso (interna, no se publica)', 40);
  const marca = pliqCampoTexto('ficha-marca', 'Marca (opcional)', 40);
  const descripcion = pliqCampoTexto('ficha-descripcion', 'Descripción', 1200, { multilinea: true });
  const familia = pliqCrear('select', { id: 'ficha-familia', required: true },
    pliqCrear('option', { value: '', texto: 'Elige una familia' }),
    ...veloFamilias.map((f) => pliqCrear('option', { value: f.id, texto: f.nombre })),
  );
  const necesidades = veloNecesidades.map((n) => ({ id: n.id, casilla: pliqCrear('input', { type: 'checkbox', id: `ficha-nec-${n.id}`, value: n.id }), nombre: n.nombre }));
  const filasCaracteristicas = pliqCrear('div', { class: 'pares' });
  const foto = pliqCrear('input', { type: 'file', id: 'ficha-foto', accept: 'image/jpeg,image/png,image/webp' });
  const fotoEstado = pliqCrear('p', { class: 'ayuda', 'aria-live': 'polite', texto: 'Sin fotografía guardada.' });
  let idFoto: string | null = null;
  let urlVistaPrevia: string | null = null;
  let estadoActual: string | null = null;

  /* ---------------- vista previa de la tarjeta pública */
  const previaImagen = pliqCrear('div', { class: 'previa-foto', role: 'img', 'aria-label': 'Fotografía del producto' });
  const previaFamilia = pliqCrear('span', { class: 'previa-familia' });
  const previaNombre = pliqCrear('span', { class: 'previa-nombre' });
  const previaClave = pliqCrear('span', { class: 'previa-clave' });
  const previaPara = pliqCrear('span', { class: 'previa-para' });
  const previa = pliqCrear('aside', { class: 'previa', 'aria-label': 'Así se verá en el catálogo' },
    pliqCrear('p', { class: 'ayuda', texto: 'Así se verá en el catálogo' }),
    pliqCrear('div', { class: 'previa-tarjeta' }, previaImagen,
      pliqCrear('div', { class: 'previa-texto' }, previaFamilia, previaNombre, previaClave, previaPara, pliqCrear('span', { class: 'previa-accion', texto: 'Cotizar por WhatsApp' }))));
  const refrescarPrevia = () => {
    previaFamilia.textContent = familia.value ? veloFamilias.find((f) => f.id === familia.value)?.nombre ?? '' : 'Familia';
    previaNombre.textContent = nombre.control.value.trim() || 'Nombre del producto';
    previaClave.textContent = modelo.control.value.trim() ? `Clave ${modelo.control.value.trim()}` : 'Clave del sitio';
    const elegidas = necesidades.filter((n) => n.casilla.checked).map((n) => n.nombre);
    previaPara.textContent = elegidas.length ? `Para: ${elegidas.join(', ')}` : 'Para: elige al menos uno';
    previaImagen.replaceChildren(urlVistaPrevia
      ? pliqCrear('img', { src: urlVistaPrevia, alt: '' })
      : pliqCrear('span', { texto: idFoto ? 'Fotografía guardada' : 'Sin fotografía' }));
  };
  [nombre.control, modelo.control, familia].forEach((c) => c.addEventListener('input', refrescarPrevia));
  familia.addEventListener('change', refrescarPrevia);
  necesidades.forEach((n) => n.casilla.addEventListener('change', refrescarPrevia));
  foto.addEventListener('change', () => {
    if (urlVistaPrevia) URL.revokeObjectURL(urlVistaPrevia);
    const archivo = foto.files?.[0];
    urlVistaPrevia = archivo ? URL.createObjectURL(archivo) : null;
    refrescarPrevia();
  });

  const agregarPar = (etiqueta = '', valor = '') => {
    if (filasCaracteristicas.children.length >= 12) return;
    const fila = pliqCrear('div', { class: 'par' },
      pliqCrear('input', { type: 'text', maxlength: 40, 'aria-label': 'Característica', placeholder: 'Por ejemplo: Alcance', value: etiqueta }),
      pliqCrear('input', { type: 'text', maxlength: 120, 'aria-label': 'Valor', placeholder: 'Por ejemplo: 10 m', value: valor }),
    );
    fila.append(pliqCrear('button', { type: 'button', class: 'boton-secundario', texto: 'Quitar', alClick: () => fila.remove() }));
    filasCaracteristicas.append(fila);
  };

  const reunir = (): VeloFichaEntrada => ({
    id: idActual,
    nombre: nombre.control.value.trim(),
    modelo: modelo.control.value.trim().toUpperCase(),
    claveCatalogo: claveCatalogo.control.value.trim() || null,
    marca: marca.control.value.trim() || null,
    descripcion: descripcion.control.value.trim(),
    familia: familia.value,
    necesidades: necesidades.filter((n) => n.casilla.checked).map((n) => n.id),
    costoReferencia: null,
    garantia: null,
    caracteristicas: Array.from(filasCaracteristicas.querySelectorAll('.par'))
      .map((f) => Array.from(f.querySelectorAll('input')).map((i) => i.value.trim()) as [string, string])
      .filter(([e, v]) => e && v),
    foto: idFoto,
    fichaTecnica: null,
  });

  const guardar = async (e: Event) => {
    e.preventDefault();
    const boton = (e.currentTarget as HTMLFormElement).querySelector('button[type=submit]') as HTMLButtonElement;
    boton.disabled = true;
    try {
      pliqMontar(avisos, pliqAviso('neutro', 'Guardando…'));
      const previaRevision = pliqRevisarAntes(quimEsquemaFicha, { ...reunir(), foto: null });
      if (!previaRevision.ok) {
        pliqMontar(avisos, pliqAviso('error', `Revisa el campo «${PLIQ_ETIQUETAS[previaRevision.campo ?? ''] ?? 'señalado'}». Tus datos siguen aquí.`));
        return;
      }
      const archivo = foto.files?.[0];
      if (archivo) {
        idFoto = await pliqSubirFoto(archivo);
        foto.value = '';
        fotoEstado.textContent = 'Fotografía guardada y verificada.';
      }
      const { id } = await pliqEscribir<{ id: string }>('fichaAsentar', reunir());
      pliqMontar(avisos, pliqAviso('exito', estadoActual === 'publicado'
        ? 'Cambios guardados. Usa «Publicar» para llevarlos al sitio.'
        : 'Ficha guardada como borrador. Publícala desde la lista de fichas y después usa «Publicar».'));
      if (!idActual) {
        idActual = id;
        pliqIr('fichaEditar', id);
      }
    } catch (falla) {
      const f = pliqTraducirFalla(falla);
      if (PLIQ_AVISOS_SESION.has(f.aviso)) return alSesionPerdida();
      const campo = f.campo && PLIQ_ETIQUETAS[f.campo] ? ` Campo: «${PLIQ_ETIQUETAS[f.campo]}».` : '';
      const repetida = f.campo === 'modelo' ? ' Esa clave del sitio ya la usa otro producto.' : '';
      pliqMontar(avisos, pliqAviso('error', `No se pudo guardar. Tus cambios siguen aquí.${repetida} ${falla instanceof Error && !f.campo ? falla.message : f.mensaje}${campo}`));
    } finally {
      boton.disabled = false;
    }
  };

  pliqMontar(contenedor, pliqAviso('neutro', idActual ? 'Cargando la ficha…' : 'Preparando…'));
  if (idActual) {
    try {
      const pagina = await pliqLeer<{ elementos: Array<Record<string, unknown>> }>('listar', { acervo: 'ficha', despuesDe: null, estado: null, id: idActual });
      const actual = pagina.elementos[0];
      nombre.control.value = String(actual.nombre ?? '');
      modelo.control.value = String(actual.modelo ?? '');
      claveCatalogo.control.value = String(actual.claveCatalogo ?? '');
      marca.control.value = String(actual.marca ?? '');
      descripcion.control.value = String(actual.descripcion ?? '');
      familia.value = String(actual.familia ?? '');
      const elegidas = new Set((actual.necesidades as string[]) ?? []);
      necesidades.forEach((n) => (n.casilla.checked = elegidas.has(n.id)));
      for (const par of (actual.caracteristicas as Array<{ etiqueta: string; valor: string }>) ?? []) agregarPar(par.etiqueta, par.valor);
      idFoto = (actual.foto as string) ?? null;
      estadoActual = (actual.estado as string) ?? null;
      if (idFoto) fotoEstado.textContent = 'Ya tiene fotografía. Elige otra solo si quieres cambiarla.';
      [nombre, modelo, claveCatalogo, marca, descripcion].forEach((c) => c.actualizar());
    } catch (falla) {
      const f = pliqTraducirFalla(falla);
      if (PLIQ_AVISOS_SESION.has(f.aviso)) return alSesionPerdida();
      pliqMontar(contenedor, pliqAviso('error', f.mensaje || 'No se encontró la ficha.'),
        pliqCrear('button', { type: 'button', class: 'boton-secundario', texto: 'Volver a fichas', alClick: () => pliqIr('fichas') }));
      return;
    }
  }

  pliqMontar(
    contenedor,
    pliqCrear('div', { class: 'editor-con-previa' },
      pliqCrear('form', { class: 'tarjeta editor', novalidate: true, alSubmit: guardar },
        pliqCrear('h1', { texto: idActual ? 'Editar ficha' : 'Nueva ficha' }),
        estadoActual ? pliqCrear('p', { class: 'ayuda' }, 'Estado actual: ', pliqCrear('span', { class: `estado estado-${estadoActual}`, texto: pliqTextoEstado(estadoActual) })) : null,
        nombre.nodo,
        modelo.nodo,
        claveCatalogo.nodo,
        marca.nodo,
        descripcion.nodo,
        pliqCrear('div', { class: 'campo' }, pliqCrear('label', { for: 'ficha-familia', texto: 'Familia' }), familia),
        pliqCrear('fieldset', { class: 'campo' }, pliqCrear('legend', { texto: 'Para quién es (una o más)' }),
          ...necesidades.map((n) => pliqCrear('label', { class: 'casilla', for: n.casilla.id }, n.casilla, n.nombre)),
        ),
        pliqCrear('fieldset', { class: 'campo' }, pliqCrear('legend', { texto: 'Características (máximo 12)' }), filasCaracteristicas,
          pliqCrear('button', { type: 'button', class: 'boton-secundario', texto: 'Agregar característica', alClick: () => agregarPar() }),
        ),
        pliqCrear('div', { class: 'campo' }, pliqCrear('label', { for: 'ficha-foto', texto: 'Fotografía (JPG, PNG o WebP, máximo 5 MB)' }), foto, fotoEstado),
        pliqAviso('neutro', 'El precio, la garantía y la ficha técnica no se publican: se confirman en la cotización personal por WhatsApp o llamada.'),
        avisos,
        pliqCrear('div', { class: 'acciones' },
          pliqCrear('button', { type: 'submit', class: 'boton-primario', texto: idActual ? 'Guardar cambios' : 'Guardar borrador' }),
          pliqCrear('button', { type: 'button', class: 'boton-secundario', texto: 'Volver a fichas', alClick: () => pliqIr('fichas') }),
        ),
      ),
      previa,
    ),
  );
  if (filasCaracteristicas.children.length === 0) agregarPar();
  refrescarPrevia();
}
