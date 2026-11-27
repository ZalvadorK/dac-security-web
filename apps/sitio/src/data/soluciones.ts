/**
 * Las catorce soluciones del catálogo 2026 del cliente. Se presentan como «Soluciones» y los
 * tres servicios como «Cómo trabajamos»: propuesta del equipo aceptada por el cliente el
 * 11 nov (AMB-07).
 */
export interface VeloSolucion {
  num: string;
  nombre: string;
  texto: string;
  /** Familia del catálogo con productos de esta solución; null si se cotiza solo como servicio. */
  familia: string | null;
}

const base: ReadonlyArray<readonly [string, string, string | null]> = [
  ['Videovigilancia', 'Cámaras MOBOTIX con analítica de video, imagen térmica y termográfica.', 'videovigilancia'],
  ['Sistemas de alarma', 'Paneles con comunicación WiFi, teclados y sensores de interior de grado 2 y 3.', 'alarma-intrusion'],
  ['Niebla de seguridad', 'Disuasión inmediata en el momento de una intrusión.', null],
  ['Seguridad perimetral', 'Sensores de fibra de hasta ocho zonas y detección exterior.', 'perimetral'],
  ['Alertamiento sísmico', 'Aviso oportuno para evacuar a tiempo.', null],
  ['Control de acceso', 'Torniquetes, barreras peatonales y vehiculares, bolardos y biométricos.', 'control-acceso'],
  ['Detección y combate de incendios', 'Paneles, detectores, rociadores, bombeo y extintores.', 'incendios'],
  ['Unidades móviles', 'Video en tiempo real, GPS y reporte de rutas para su flotilla.', 'unidades-moviles'],
  ['Protección Civil', 'Equipo de protección personal para cabeza, vías respiratorias y trabajo en alturas.', 'proteccion-personal'],
  ['Radiocomunicación', 'Comunicación directa entre sus equipos de trabajo y de seguridad.', null],
  ['Redes', 'Infraestructura de red para que sus sistemas trabajen juntos.', null],
  ['Telefonía IP', 'Comunicación interna sobre su red de datos.', null],
  ['Climatización', 'Equipos de climatización para sus instalaciones.', null],
  ['Botón de pánico', 'Aviso inmediato en caso de emergencia.', null],
];

export const veloSoluciones: ReadonlyArray<VeloSolucion> = base.map(([nombre, texto, familia], i) => ({
  num: String(i + 1).padStart(2, '0'),
  nombre,
  texto,
  familia,
}));

/** Las seis que se destacan en el inicio. */
export const veloSolucionesDestacadas: ReadonlyArray<Omit<VeloSolucion, 'familia'>> = [
  { num: '01', nombre: 'Videovigilancia con inteligencia artificial', texto: 'Cámaras MOBOTIX, de imagen térmica y analítica de video.' },
  { num: '02', nombre: 'Control de acceso', texto: 'Torniquetes, barreras y terminales biométricas.' },
  { num: '03', nombre: 'Detección y combate de incendios', texto: 'Paneles, detectores, rociadores, bombeo y extintores.' },
  { num: '04', nombre: 'Seguridad perimetral', texto: 'Sensores de fibra y detección exterior por zonas.' },
  { num: '05', nombre: 'Alarma e intrusión', texto: 'Paneles con comunicación WiFi y sensores de grado 2 y 3.' },
  { num: '06', nombre: 'Unidades móviles', texto: 'Video en tiempo real, GPS y mapa de rutas.' },
];

/** Los tres servicios que acompañan a cada solución (RF-05). Se presentan como «Cómo trabajamos». */
export const veloServicios = [
  { id: 'diseno', paso: 'Paso 1', nombre: 'Diseño', nombreLargo: 'Diseño de sistemas', texto: 'Revisamos el lugar y proponemos el sistema que cubre su necesidad.' },
  { id: 'instalacion', paso: 'Paso 2', nombre: 'Instalación', nombreLargo: 'Instalación', texto: 'Ingenieros y técnicos especializados instalan y configuran el sistema completo.' },
  { id: 'mantenimiento', paso: 'Paso 3', nombre: 'Mantenimiento', nombreLargo: 'Mantenimiento', texto: 'Revisiones periódicas para que el sistema responda cuando se necesita.' },
] as const;
