/**
 * Datos de contacto y navegación del sitio.
 *
 * Los teléfonos, el WhatsApp y las redes salen del catálogo 2026 del cliente y siguen
 * «por confirmar» como oficiales del sitio (supuesto S-04, P-04). Se centralizan aquí para
 * que un cambio se haga en un solo lugar.
 */

export const veloEmpresa = {
  nombre: 'DAC Security',
  nombreCompleto: 'DAC Security Corporation',
  razonSocial: 'Seguridad Electrónica DAC, S.A. de C.V.',
  lema: 'Seguridad electrónica y protección civil',
  anio: 2026,
  /** Mientras no se publique (A7.1), el prototipo no debe indexarse. */
  indexar: false,
  telefono: { texto: '(246) 466 5159', href: 'tel:2464665159' },
  whatsapp: { texto: '246 232 8094', numero: '522462328094' },
  correo: 'solucionesdacsecurity@hotmail.com',
  horario: 'por confirmar',
  redes: [
    { nombre: 'Facebook', usuario: '@Seguridad.DAC', href: 'https://www.facebook.com/Seguridad.DAC' },
    { nombre: 'Instagram', usuario: '@security_dac03', href: 'https://www.instagram.com/security_dac03' },
  ],
} as const;

export type VeloClaveMenu = 'soluciones' | 'catalogo' | 'paquetes' | 'guias' | 'empresa' | 'sucursales';

export const veloMenu: ReadonlyArray<{ id: VeloClaveMenu; etiqueta: string; href: string }> = [
  { id: 'soluciones', etiqueta: 'Soluciones', href: '/soluciones' },
  { id: 'catalogo', etiqueta: 'Catálogo', href: '/catalogo' },
  { id: 'paquetes', etiqueta: 'Paquetes', href: '/paquetes' },
  { id: 'guias', etiqueta: 'Guías', href: '/guias' },
  { id: 'empresa', etiqueta: 'Empresa', href: '/empresa' },
  { id: 'sucursales', etiqueta: 'Sucursales', href: '/sucursales' },
];

/** Enlace de WhatsApp con mensaje prellenado. Solo abre la aplicación; no envía nada. */
export function veloEnlaceMensaje(mensaje?: string): string {
  const base = `https://wa.me/${veloEmpresa.whatsapp.numero}`;
  return mensaje ? `${base}?text=${encodeURIComponent(mensaje)}` : base;
}

// Las sucursales salen del contenido publicado (src/lib/contenido.ts → veloSucursalesPublicas).
