/**
 * Necesidades del cliente final. Salen de la entrevista del 26 de septiembre.
 * La clasificación definitiva de productos por necesidad la confirma el cliente (CAT-08).
 */
export const veloNecesidadesSitio = [
  { id: 'hogar', nombre: 'Hogar', texto: 'Alarmas, cámaras y detección de humo para su casa y su familia.' },
  { id: 'comercio', nombre: 'Comercio', texto: 'Videovigilancia, alarma y control de acceso para su negocio.' },
  {
    id: 'empresa',
    nombre: 'Empresa e industria',
    texto: 'Control de acceso, perímetro, protección contra incendio y monitoreo térmico.',
  },
  { id: 'gobierno', nombre: 'Gobierno', texto: 'Videovigilancia, control de acceso y protección civil para dependencias.' },
  { id: 'escuelas', nombre: 'Escuelas', texto: 'Detección de incendio, alertamiento sísmico y acceso controlado.' },
  { id: 'condominios', nombre: 'Condominios', texto: 'Acceso vehicular y peatonal, y cámaras en las áreas comunes.' },
] as const;

export type VeloIdNecesidad = (typeof veloNecesidadesSitio)[number]['id'];

export function veloNombreNecesidad(id: VeloIdNecesidad | string): string {
  return veloNecesidadesSitio.find((n) => n.id === id)?.nombre ?? id;
}
