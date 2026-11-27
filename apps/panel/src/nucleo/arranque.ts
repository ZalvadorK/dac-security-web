/**
 * Arranque del panel: decide qué ver según la sesión y la ruta, y vigila la inactividad.
 */
import { multiFactor, type User } from 'firebase/auth';
import { pliqAviso, pliqCrear, pliqMontar } from './dom';
import { pliqHref, pliqIr, pliqSendaActual, type PliqSenda } from './rutas';
import { teskObservar, teskSalir, teskVigilarInactividad, type TeskPaso } from './sesion';
import { PLIQ_USA_EMULADORES } from './enlace';
import { pliqVistaUmbral } from '../vistas/umbral';
import { pliqVistaEnrolar } from '../vistas/enrolar';
import { pliqVistaFichas } from '../vistas/fichas';
import { pliqVistaFichaEditar } from '../vistas/fichaEditar';
import { pliqVistaBitacora, pliqVistaPublicar, pliqVistaTablero } from '../vistas/operacion';
import { pliqVistaAcervo } from '../vistas/acervo';
import {
  pliqDefArticulos,
  pliqDefComentarios,
  pliqDefPaquetes,
  pliqDefPromociones,
  pliqDefTrabajos,
  pliqVistaSucursales,
} from '../vistas/contenido';

const raiz = document.getElementById('pliq-raiz') as HTMLElement;
const navegacion = document.getElementById('pliq-navegacion') as HTMLElement;
let dejarDeVigilar: (() => void) | null = null;

const PLIQ_MENU: Array<[PliqSenda, string]> = [
  ['tablero', 'Inicio'],
  ['fichas', 'Fichas'],
  ['paquetes', 'Paquetes'],
  ['promociones', 'Promociones'],
  ['articulos', 'Artículos'],
  ['trabajos', 'Trabajos'],
  ['comentarios', 'Comentarios'],
  ['sucursales', 'Sucursales'],
  ['publicar', 'Publicar'],
  ['bitacora', 'Bitácora'],
];

function pliqSesionPerdida(): void {
  dejarDeVigilar?.();
  dejarDeVigilar = null;
  void teskSalir().finally(() => pliqMostrarFuera('La sesión se cerró. Vuelve a entrar.'));
}

function pliqMostrarFuera(mensaje?: string): void {
  pliqMontar(navegacion);
  const contenedor = pliqCrear('div');
  pliqMontar(raiz, mensaje ? pliqAviso('neutro', mensaje) : null, contenedor);
  pliqVistaUmbral(contenedor, pliqAvanzar);
}

function pliqAvanzar(paso: TeskPaso): void {
  if (paso.etapa === 'enrolar') void pliqVistaEnrolar(raiz, paso.persona, () => pliqMostrarFuera('Listo. Entra de nuevo con tu código.'));
  else if (paso.etapa === 'dentro') pliqMostrarDentro();
}

function pliqMostrarDentro(): void {
  if (!dejarDeVigilar) dejarDeVigilar = teskVigilarInactividad(() => pliqMostrarFuera('Se cerró la sesión por inactividad.'));
  const actual = pliqSendaActual();
  pliqMontar(
    navegacion,
    ...PLIQ_MENU.map(([senda, texto]) => pliqCrear('a', { href: pliqHref(senda), 'aria-current': senda === actual ? 'page' : null, texto })),
    pliqCrear('button', { type: 'button', class: 'boton-secundario', texto: 'Salir', alClick: () => pliqSesionPerdida() }),
  );
  switch (actual) {
    case 'fichas': return pliqVistaFichas(raiz, pliqSesionPerdida);
    case 'fichaEditar': return void pliqVistaFichaEditar(raiz, pliqSesionPerdida);
    case 'bitacora': return void pliqVistaBitacora(raiz, pliqSesionPerdida);
    case 'publicar': return pliqVistaPublicar(raiz, pliqSesionPerdida);
    case 'paquetes': return pliqVistaAcervo(raiz, pliqDefPaquetes, pliqSesionPerdida);
    case 'promociones': return pliqVistaAcervo(raiz, pliqDefPromociones, pliqSesionPerdida);
    case 'articulos': return pliqVistaAcervo(raiz, pliqDefArticulos, pliqSesionPerdida);
    case 'trabajos': return pliqVistaAcervo(raiz, pliqDefTrabajos, pliqSesionPerdida);
    case 'comentarios': return pliqVistaAcervo(raiz, pliqDefComentarios, pliqSesionPerdida);
    case 'sucursales': return void pliqVistaSucursales(raiz, pliqSesionPerdida);
    default: return pliqVistaTablero(raiz);
  }
}

function pliqCuentaLista(persona: User): boolean {
  return PLIQ_USA_EMULADORES || multiFactor(persona).enrolledFactors.length > 0;
}

window.addEventListener('hashchange', () => {
  if (dejarDeVigilar) pliqMostrarDentro();
});

void teskObservar((persona) => {
  if (!persona) return pliqMostrarFuera();
  if (!pliqCuentaLista(persona)) return void pliqVistaEnrolar(raiz, persona, () => pliqMostrarFuera('Listo. Entra de nuevo con tu código.'));
  if (window.location.hash === '') pliqIr('tablero');
  pliqMostrarDentro();
});
