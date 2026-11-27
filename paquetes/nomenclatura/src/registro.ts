/**
 * REGISTRO DE NOMENCLATURA RESERVADA · ADR-0009
 *
 * Único lugar del proyecto donde se decide cómo se llama todo lo que cruza una frontera o
 * nombra un recurso (ámbito A de la skill `dac-nomenclatura-reservada`). En ningún otro
 * archivo se escribe el literal: se importa desde aquí.
 *
 * Cada valor lleva su significado en el comentario. Los documentos citan el
 * significado, nunca el valor.
 *
 * Recordatorio permanente: estos nombres frenan la huella automatizada; NO son un control
 * de acceso. La seguridad real está en las reglas en `false`, la compuerta de tres pasos y
 * la identidad con segundo factor. Si un control real falla, cambiar un nombre no lo arregla.
 *
 * Cambiar un valor ya desplegado es D1 si nada está en producción y D2 después de A7.1
 * (implica migrar datos o volver a desplegar funciones con otro nombre).
 */

/** Colecciones de Firestore. Solo las usan las funciones; las reglas niegan todo acceso directo. */
export const brulAcervos = {
  /** Fichas de producto del catálogo (PANT-04, PANT-05). */
  ficha: 'hehome98',
  /** Familias técnicas del catálogo (siete, del catálogo 2026). */
  familia: 'mokija73',
  /** Necesidades del cliente final (hogar, comercio, empresa e industria, gobierno, escuelas, condominios). */
  necesidad: 'vohuna96',
  /** Paquetes prediseñados (PANT-06). */
  paquete: 'baseki44',
  /** Soluciones del catálogo (catorce). */
  solucion: 'bugede39',
  /** Servicios «Cómo trabajamos» (instalación, mantenimiento, diseño). */
  servicio: 'kasuno13',
  /** Sucursales y contacto (PANT-10). */
  sucursal: 'sonubi62',
  /** Promociones con vigencia (PANT-08). */
  promocion: 'vahuru35',
  /** Artículos de consejos (PANT-09). */
  articulo: 'rovufe11',
  /** Trabajos realizados, sin datos del cliente final (PANT-07, RN-09). */
  trabajo: 'lilego35',
  /** Comentarios de clientes con autorización (PANT-07). */
  comentario: 'rusupa26',
  /** Bitácora de cambios: quién, cuándo, qué y valor anterior (RF-28). Nadie la edita. */
  bitacora: 'pejase58',
  /** Bitácora de seguridad: intentos detenidos en la verificación, con huella de la entrada. */
  bitacoraSeguridad: 'lobaso02',
  /** Pulso de actividad por persona autorizada (cierre a los 30 minutos sin actividad). */
  pulso: 'zedabe33',
  /** Huellas de operación para que un reintento no duplique efectos (idempotencia). */
  huellaOperacion: 'zihise11',
  /** Solicitudes de publicación y su resultado (RF-29, RF-30). */
  publicacion: 'sovetu79',
  /** Archivos recibidos y verificados (fotografías regeneradas y fichas PDF inspeccionadas). */
  archivo: 'supoza67',
} as const;

/** Prefijos de Cloud Storage. Reglas en `false`; solo escriben las funciones. */
export const brulVetas = {
  /** Fotografías ya verificadas y vueltas a generar. */
  foto: 'huza37',
  /** Fichas técnicas PDF ya verificadas. */
  fichaTecnica: 'zuto82',
  /** Exportaciones del respaldo semanal. */
  respaldo: 'jifo10',
} as const;

/**
 * Funciones desplegadas. El nombre exportado en `apps/funciones/src/index.ts` ES el nombre
 * público de la función; el vigía exige que cada exportación esté aquí.
 */
export const quimPuertas = {
  /** Crear o modificar una ficha de producto (CU-04). */
  fichaAsentar: 'tazaVituFa30',
  /** Cambiar el estado de una ficha, promoción, artículo, trabajo, comentario o paquete: borrador, publicado, retirado. */
  fichaEstado: 'bajaVigiDi64',
  /** Crear o modificar una promoción (CU-05). */
  promocionAsentar: 'havuPusiNo56',
  /** Crear o modificar un artículo (RF-26). */
  articuloAsentar: 'lagiHokaHu93',
  /** Crear o modificar un trabajo realizado (RF-19). */
  trabajoAsentar: 'sakeLahaMe48',
  /** Crear o modificar un comentario autorizado (RF-20). */
  comentarioAsentar: 'puteRiluFe61',
  /** Modificar los datos de una sucursal (RF-04). */
  sucursalAsentar: 'gukuLijuZe56',
  /** Crear o modificar un paquete prediseñado (RF-12). */
  paqueteAsentar: 'fekaRisoLe32',
  /** Recibir una fotografía o una ficha técnica PDF (RS-11). */
  archivoRecibir: 'fodaGobeMa36',
  /** Pedir una reconstrucción y publicación del sitio (RF-29). */
  publicarSitio: 'rojiReseBo33',
  /** Restaurar un valor anterior registrado en la bitácora (RF-30, CU-08). */
  revertir: 'didiTaveBi67',
  /** Lecturas del panel: listados y detalle (las reglas niegan la lectura directa). */
  listar: 'zihiSaviTe79',
  /** Lectura paginada de la bitácora de cambios (RF-28). */
  bitacoraLeer: 'ritaBufiKo78',
  /** Pulso de actividad: mantiene viva la sesión mientras hay uso real del panel. */
  pulsoSesion: 'tuziBepiKi82',
  /** Reconstrucción programada diaria 00:10 (promociones que vencen, RF-21). */
  reconstruccionDiaria: 'kafoSafeSo88',
  /** Respaldo semanal de contenido y archivos (RNF-12). */
  respaldoSemanal: 'nanoGutoVo38',
} as const;

/**
 * Claves del sobre de cada petición del panel a una función. Dentro de `cuerpo` van los campos
 * del dominio con los nombres del glosario en español (nunca los nombres en inglés de tutorial).
 */
export const ondraSobre = {
  /** Clave de operación para que un reintento no duplique efectos (16 a 64 caracteres). */
  clave: 'tevu5',
  /** Contenido de la operación, que se verifica campo por campo con lista blanca. */
  cuerpo: 'subi9',
} as const;

/** Claim de permiso dentro del token. Lo asigna solo la cuenta propietaria con un script fuera del panel. */
export const teskSello = {
  clave: 'rora1',
  valor: 'fini1',
} as const;

/** Rutas del panel (hash). Ninguna es /admin, /login ni /dashboard. */
export const pliqSendas = {
  /** ADM-01 · Acceso con correo, contraseña y código TOTP. */
  umbral: 'boli-vune-78',
  /** Alta del segundo factor la primera vez. */
  enrolar: 'posa-jodi-45',
  /** ADM-02 · Estado del sitio. */
  tablero: 'muse-higo-01',
  /** ADM-03 · Lista de fichas. */
  fichas: 'ramu-guzu-15',
  /** ADM-04 · Editor de ficha con vista previa. */
  fichaEditar: 'vovu-kulu-91',
  /** ADM-05 · Promociones. */
  promociones: 'meni-pope-02',
  /** ADM-06 · Artículos. */
  articulos: 'vajo-sugu-46',
  /** ADM-09 · Trabajos realizados (AMB-08: se editan desde el panel). */
  trabajos: 'fiza-fafe-89',
  /** ADM-10 · Comentarios de clientes con autorización. */
  comentarios: 'saku-zeji-89',
  /** ADM-11 · Sucursales (dos documentos fijos). */
  sucursales: 'mije-sogu-99',
  /** ADM-12 · Paquetes prediseñados. */
  paquetes: 'zuko-kize-01',
  /** ADM-07 · Bitácora de solo lectura. */
  bitacora: 'koza-naho-10',
  /** ADM-08 · Publicar y revertir. */
  publicar: 'furo-bero-83',
} as const;

/** Avisos devueltos al cliente. Siempre van con un texto genérico; el detalle queda en la bitácora. */
export const fendaAvisos = {
  sinSesion: 'haje812',
  sinSegundoFactor: 'tozi563',
  sinPermiso: 'kara971',
  sesionVencida: 'mike540',
  entradaRechazada: 'dapu227',
  archivoRechazado: 'jamo211',
  conflicto: 'libe294',
  noEncontrado: 'bihi176',
  limite: 'vejo695',
  atestacion: 'bahu911',
  interno: 'reza073',
} as const;

/** Eventos de medición enviados a Umami Cloud (RF-35). Sin datos personales. */
export const zemoSenales = {
  clicWhatsApp: 'pavisu2',
  clicLlamada: 'disuha9',
  mapaAbierto: 'mezuji6',
} as const;

/**
 * Nombres de parámetros, secretos y variables de entorno propias.
 * Los del navegador llevan el prefijo PUBLIC_ que impone Astro (y por eso son públicos por diseño).
 */
export const teskLlaves = {
  /** Secreto: credencial del disparador de reconstrucción (Secret Manager). */
  disparoSecreto: 'MIVUKIRI75',
  /** Parámetro: dirección del disparador de reconstrucción (Cloud Build o GitHub Actions). */
  disparoDestino: 'HALORODE15',
  /** Parámetro: cubeta de exportación del respaldo semanal. */
  respaldoDestino: 'BIHETUBE88',
  /** Solo en emulador: permite operar sin TOTP porque el emulador de Auth no lo soporta. Se ignora fuera del emulador. */
  emuladorSinTotp: 'BEJIREGO13',
  /** Navegador del panel: configuración web de Firebase (pública por diseño). */
  webLlave: 'PUBLIC_MUVEJA52',
  webDominio: 'PUBLIC_HESAHA02',
  webProyecto: 'PUBLIC_BOMOVO09',
  webAplicacion: 'PUBLIC_RISEHO55',
  /** Navegador del panel: llave de sitio de reCAPTCHA Enterprise para App Check. */
  webAtestacion: 'PUBLIC_RAFAPU46',
  /** Navegador del panel: usar emuladores locales (F2, ADR-0008). */
  webEmuladores: 'PUBLIC_KOHIMU17',
  /** Sitio público: identificador del sitio en Umami Cloud. */
  medicionSitio: 'PUBLIC_SOTAPE73',
  /** Sitio público: ruta propia desde la que se sirve el script de medición. */
  medicionScript: 'PUBLIC_GIHIBI88',
} as const;

/** Destinos de Hosting (alias locales en firebase.json; los ID reales de sitio viven fuera del repositorio). */
export const yaltDestinos = {
  sitioPublico: 'zime-faki-28',
  panel: 'lina-sibu-64',
  /**
   * Tramo de ruta del panel que Hosting reescribe hacia las funciones (mismo origen: sin CORS y con
   * `connect-src 'self'` en la política de seguridad). firebase.json se genera desde este registro.
   */
  tramoPuertas: 'guza01',
  /** Propuesta de subdominio del panel. Visible en los registros de certificados: no lo oculta, solo evita el patrón admin.* */
  subdominioPanel: 'sipi-hudo-40',
} as const;

/** Claves de almacenamiento del navegador del panel (solo comodidades, nunca credenciales). */
export const pliqCofres = {
  ultimaVista: 'mihi58',
} as const;

export type ColeccionReservada = (typeof brulAcervos)[keyof typeof brulAcervos];
export type PuertaReservada = (typeof quimPuertas)[keyof typeof quimPuertas];
export type AvisoReservado = (typeof fendaAvisos)[keyof typeof fendaAvisos];
