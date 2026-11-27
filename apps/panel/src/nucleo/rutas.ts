/**
 * Rutas del panel por fragmento (#/…). Los nombres salen del registro `pliqSendas` (ADR-0009):
 * ninguna ruta es /admin, /login ni /dashboard. La ruta no da acceso a nada: cada vista vuelve a
 * exigir sesión y cada operación la exige otra vez en el servidor.
 */
import { pliqSendas } from '@dac/nomenclatura';

export type PliqSenda = keyof typeof pliqSendas;

export function pliqSendaActual(): PliqSenda {
  const fragmento = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  const encontrada = (Object.keys(pliqSendas) as PliqSenda[]).find((k) => pliqSendas[k] === fragmento);
  return encontrada ?? 'tablero';
}

export function pliqIr(senda: PliqSenda, parametro?: string): void {
  const sufijo = parametro ? `?${new URLSearchParams({ id: parametro })}` : '';
  window.location.hash = `#/${pliqSendas[senda]}${sufijo}`;
}

export function pliqParametro(): string | null {
  const consulta = window.location.hash.split('?')[1] ?? '';
  const valor = new URLSearchParams(consulta).get('id');
  return valor && /^[A-Za-z0-9]{20}$/.test(valor) ? valor : null;
}

export function pliqHref(senda: PliqSenda): string {
  return `#/${pliqSendas[senda]}`;
}
