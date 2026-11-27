/**
 * Construcción de la interfaz sin HTML en cadenas.
 *
 * Todo texto se asigna con `textContent` y todo atributo con `setAttribute`: ningún dato del servidor
 * o de la persona puede convertirse en marcado ejecutable. El centinela de seguridad prohíbe
 * `innerHTML`, `outerHTML`, `insertAdjacentHTML` y `document.write` en todo el panel.
 */
type PliqHijo = Node | string | number | null | undefined | false;
type PliqAtributos = Record<string, string | number | boolean | null | undefined | ((e: Event) => void)>;

export function pliqCrear<K extends keyof HTMLElementTagNameMap>(etiqueta: K, atributos: PliqAtributos = {}, ...hijos: PliqHijo[]): HTMLElementTagNameMap[K] {
  const nodo = document.createElement(etiqueta);
  for (const [nombre, valor] of Object.entries(atributos)) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (typeof valor === 'function') {
      nodo.addEventListener(nombre.replace(/^al/, '').toLowerCase(), valor);
    } else if (nombre === 'texto') {
      nodo.textContent = String(valor);
    } else {
      if (/^on/i.test(nombre)) throw new Error('Atributo de evento no permitido; use «al<Evento>».');
      nodo.setAttribute(nombre, valor === true ? '' : String(valor));
    }
  }
  for (const hijo of hijos) {
    if (hijo === null || hijo === undefined || hijo === false) continue;
    nodo.append(typeof hijo === 'string' || typeof hijo === 'number' ? document.createTextNode(String(hijo)) : hijo);
  }
  return nodo;
}

/** Reemplaza el contenido de un contenedor. */
export function pliqMontar(contenedor: Element, ...hijos: PliqHijo[]): void {
  contenedor.replaceChildren();
  for (const hijo of hijos) {
    if (hijo === null || hijo === undefined || hijo === false) continue;
    contenedor.append(typeof hijo === 'string' || typeof hijo === 'number' ? document.createTextNode(String(hijo)) : hijo);
  }
}

/**
 * Los seis estados obligatorios de toda pantalla (diseno-casa): vacío, cargando, con datos, error,
 * sin permiso y parcial. Cada vista declara cómo se ve cada uno; este tipo obliga a no olvidarlos.
 */
export interface PliqEstados<D> {
  vacio: () => Node;
  cargando: () => Node;
  conDatos: (datos: D) => Node;
  error: (mensaje: string) => Node;
  sinPermiso: () => Node;
  parcial: (datos: D, aviso: string) => Node;
}

export function pliqAviso(tono: 'neutro' | 'error' | 'exito', texto: string): HTMLElement {
  return pliqCrear('p', { class: `aviso aviso-${tono}`, role: tono === 'error' ? 'alert' : 'status', texto });
}
