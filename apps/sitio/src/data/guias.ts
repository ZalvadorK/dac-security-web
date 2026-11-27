/**
 * Guías por tipo de inmueble (CR-0001, contenido generado por el equipo; el cliente dijo que le
 * interesa el 11 nov y aprueba el texto final antes de publicar en producción, RN-04 y RN-10).
 *
 * Reglas de redacción: nada se afirma de DAC que no esté en su catálogo o en el expediente (diez años,
 * central de monitoreo, marcas, soluciones). Los consejos son generales de seguridad y protección
 * civil, sin citar normas ni cifras que no se puedan comprobar. Los productos y paquetes de cada guía
 * salen del catálogo publicado, por necesidad, al construir el sitio.
 */

export interface VeloGuia {
  id: 'hogar' | 'comercio' | 'empresa' | 'gobierno' | 'escuelas' | 'condominios';
  titulo: string;
  bajada: string;
  /** Qué suele preocupar en este tipo de inmueble. */
  riesgos: ReadonlyArray<{ titulo: string; texto: string }>;
  /** Qué recomendamos y por qué; cada línea apunta a una familia del catálogo o a una solución de servicio. */
  recomendaciones: ReadonlyArray<{ titulo: string; texto: string; familia: string | null }>;
  /** Qué conviene tener a la mano antes de la visita. */
  antesDeLaVisita: ReadonlyArray<string>;
  preguntas: ReadonlyArray<{ pregunta: string; respuesta: string }>;
}

export const veloGuias: ReadonlyArray<VeloGuia> = [
  {
    id: 'hogar',
    titulo: 'Seguridad para su casa',
    bajada: 'Cómo proteger su casa y a su familia sin llenarla de aparatos: lo que conviene revisar primero y qué sistema le recomendamos.',
    riesgos: [
      { titulo: 'Entradas sin vigilancia', texto: 'La mayoría de las intrusiones empiezan por una puerta o una ventana que nadie está viendo: la del patio, la de servicio o una ventana de planta baja.' },
      { titulo: 'Casa sola por horas', texto: 'En horario de trabajo, de escuela o en vacaciones la casa se queda sin nadie. Sin un aviso, un problema se descubre hasta que alguien regresa.' },
      { titulo: 'Humo y monóxido de carbono', texto: 'Calentadores, estufas y chimeneas pueden producir humo o monóxido de carbono. Este último no tiene olor ni color: solo un detector lo nota a tiempo.' },
      { titulo: 'Avisos que no llegan a nadie', texto: 'Una sirena que suena en una calle vacía sirve de poco si el aviso no llega también a su teléfono o a una central de monitoreo.' },
    ],
    recomendaciones: [
      { titulo: 'Alarma contra robo e intrusión', texto: 'Panel con comunicador WiFi, teclado, sensores de apertura en puertas y ventanas, sensores de movimiento en pasillos y sirenas. Si alguien entra, el aviso llega a su teléfono y a la central de monitoreo.', familia: 'alarma-intrusion' },
      { titulo: 'Sensores que toleran mascotas', texto: 'Si tiene perro o gato, hay sensores de doble tecnología que distinguen a una persona de una mascota y evitan falsas alarmas.', familia: 'alarma-intrusion' },
      { titulo: 'Extintor y detector de monóxido', texto: 'Un extintor ABC multipropósito en la cocina o el cuarto de servicio y un detector de monóxido de carbono cerca del calentador y de las recámaras.', familia: 'incendios' },
      { titulo: 'Control desde su celular', texto: 'Con el comunicador puede armar y desarmar la alarma, recibir eventos y ver cámaras desde la aplicación.', familia: null },
    ],
    antesDeLaVisita: [
      'Cuántas puertas y ventanas dan a la calle, al patio o a azoteas.',
      'Si tiene mascotas y de qué tamaño.',
      'Si su casa tiene internet estable (WiFi) para el comunicador.',
      'Quiénes deben recibir los avisos en su teléfono.',
    ],
    preguntas: [
      { pregunta: '¿La alarma funciona si se va la luz?', respuesta: 'Pregúntenos al cotizar: le confirmamos cómo se comporta el equipo que le propongamos durante un corte de energía y qué respaldo conviene para su casa.' },
      { pregunta: '¿Tengo que contratar monitoreo?', respuesta: 'No es obligatorio: el sistema puede avisarle solo a usted en la aplicación. Con monitoreo, además, la central de monitoreo de DAC recibe los avisos las 24 horas del día, los siete días de la semana.' },
      { pregunta: '¿Cuánto cuesta?', respuesta: 'Depende de cuántas puertas, ventanas y espacios hay que proteger. Por eso cotizamos en persona: escríbanos por WhatsApp y le agendamos una visita.' },
    ],
  },
  {
    id: 'comercio',
    titulo: 'Seguridad para su negocio',
    bajada: 'Tiendas, oficinas, consultorios y restaurantes: cómo cuidar mercancía, caja y personal, y estar preparado ante un conato de incendio.',
    riesgos: [
      { titulo: 'Robo fuera de horario', texto: 'De noche y en días de descanso el local queda solo. Una alarma con aviso inmediato reduce el tiempo que un intruso puede estar adentro.' },
      { titulo: 'Pérdidas en horario de atención', texto: 'Faltantes de mercancía o de caja que nadie ve. Las cámaras en caja, pasillos y bodega ayudan a aclarar qué pasó.' },
      { titulo: 'Conato de incendio', texto: 'Cocinas, instalaciones eléctricas y bodegas con cartón son puntos de riesgo. Un extintor adecuado al tipo de fuego hace la diferencia en los primeros minutos.' },
      { titulo: 'Revisiones de protección civil', texto: 'Si su negocio recibe visitas de protección civil, conviene tener extintores vigentes, bien ubicados y con su mantenimiento al día.' },
    ],
    recomendaciones: [
      { titulo: 'Videovigilancia interior', texto: 'Cámaras MOBOTIX para interiores: una panorámica para ver el local completo, una de techo de 360° que registra mapas de calor del recorrido de los clientes y una domo para caja.', familia: 'videovigilancia' },
      { titulo: 'Alarma con sensores de mayor alcance', texto: 'Sensores de doble tecnología con alcance ampliado para pisos de venta y bodegas, más sensores de apertura en accesos y cortinas.', familia: 'alarma-intrusion' },
      { titulo: 'Extintores según el tipo de fuego', texto: 'ABC multipropósito para uso general, CO2 para equipos eléctricos y de cómputo, y clase K para cocinas de restaurante.', familia: 'incendios' },
      { titulo: 'Registro de asistencia', texto: 'Terminales de huella digital para registrar entradas y salidas del personal y exportar los datos a Excel.', familia: 'control-acceso' },
    ],
    antesDeLaVisita: [
      'Plano o medidas aproximadas del local y de la bodega.',
      'Horarios de apertura y cierre.',
      'Cuántos empleados registran asistencia.',
      'Si tiene cocina, equipos eléctricos de alto consumo o servidores.',
    ],
    preguntas: [
      { pregunta: '¿Puedo ver las cámaras desde mi celular?', respuesta: 'Sí. En la visita le explicamos cómo queda la consulta remota según las cámaras y la conexión a internet de su local.' },
      { pregunta: '¿Qué extintor necesito?', respuesta: 'Depende de lo que se puede quemar: papel y madera, líquidos, equipos eléctricos o aceites de cocina. Le recomendamos el tipo y la cantidad según su local.' },
      { pregunta: '¿Dan mantenimiento?', respuesta: 'Sí. Diseño, instalación y mantenimiento son parte de nuestro servicio en cada solución.' },
    ],
  },
  {
    id: 'empresa',
    titulo: 'Seguridad para empresa e industria',
    bajada: 'Naves, plantas y bodegas: perímetro, accesos, video con imagen térmica, detección de incendio y equipo de protección para su personal.',
    riesgos: [
      { titulo: 'Perímetros grandes', texto: 'Bardas y cercas largas son difíciles de vigilar solo con rondines. La detección perimetral avisa en qué zona exacta hay un intento de intrusión.' },
      { titulo: 'Control de quién entra', texto: 'Personal, proveedores y visitas por el mismo acceso. Torniquetes, barreras y biométricos ordenan el paso y dejan registro.' },
      { titulo: 'Sobrecalentamiento de equipos', texto: 'Motores, tableros y tuberías que se calientan antes de fallar. Las cámaras térmicas detectan puntos calientes que el ojo no ve.' },
      { titulo: 'Seguridad del personal', texto: 'Trabajos en alturas, soldadura, ruido y partículas exigen equipo de protección personal adecuado para cada tarea.' },
    ],
    recomendaciones: [
      { titulo: 'Protección perimetral', texto: 'Sensores por fibra óptica de hasta 25 zonas en la cerca y detectores de largo alcance de hasta 50 × 100 m, complementados con videovigilancia para verificar cada alarma.', familia: 'perimetral' },
      { titulo: 'Video con imagen térmica', texto: 'Cámaras MOBOTIX y cámaras de red de dos espectros que superponen la imagen térmica a la óptica para localizar puntos calientes, incluso un incendio.', familia: 'videovigilancia' },
      { titulo: 'Acceso peatonal y vehicular', texto: 'Torniquetes biométricos, barreras con detector de metales, barreras vehiculares y bolardos automáticos.', familia: 'control-acceso' },
      { titulo: 'Detección y extinción de incendios', texto: 'Paneles direccionables, detectores, estaciones manuales, sirenas con estrobo, rociadores y equipos de bombeo contra incendio.', familia: 'incendios' },
      { titulo: 'Equipo de protección personal', texto: 'Cascos, protección auditiva, visual y respiratoria, ropa de trabajo y equipo para trabajos en alturas.', familia: 'proteccion-personal' },
    ],
    antesDeLaVisita: [
      'Plano del inmueble con accesos, bardas y áreas críticas.',
      'Número de trabajadores por turno y de accesos.',
      'Procesos con calor, combustibles o trabajos en alturas.',
      'Sistemas de seguridad que ya tenga instalados.',
    ],
    preguntas: [
      { pregunta: '¿Pueden integrarse con lo que ya tengo?', respuesta: 'En la visita revisamos sus equipos actuales y le decimos qué se puede aprovechar.' },
      { pregunta: '¿Trabajan con marcas reconocidas?', respuesta: 'Sí: MOBOTIX, OPTEX, Simplex, Hikvision y Axis, entre otras marcas que representamos.' },
      { pregunta: '¿Atienden en Puebla y Tlaxcala?', respuesta: 'Sí, tenemos sucursales en la ciudad de Puebla y en Santa María Acuitlapilco, Tlaxcala.' },
    ],
  },
  {
    id: 'gobierno',
    titulo: 'Seguridad para instituciones de gobierno',
    bajada: 'Dependencias, oficinas públicas y espacios de atención ciudadana: control de acceso, videovigilancia y protección civil.',
    riesgos: [
      { titulo: 'Atención a muchas personas', texto: 'Oficinas con flujo constante de visitantes necesitan ordenar el acceso sin hacerlo lento ni incómodo.' },
      { titulo: 'Áreas restringidas', texto: 'Archivos, áreas de sistemas y oficinas de mando deben quedar solo para el personal autorizado, con registro de quién entró.' },
      { titulo: 'Evacuación y emergencias', texto: 'Incendios y sismos exigen avisos claros, rutas despejadas y equipos de extinción listos.' },
    ],
    recomendaciones: [
      { titulo: 'Control de acceso', texto: 'Barreras peatonales con detector de metales, barreras de cortesía biométricas, torniquetes y bolardos para accesos vehiculares.', familia: 'control-acceso' },
      { titulo: 'Videovigilancia', texto: 'Cámaras MOBOTIX para exterior e interior, con opción de imagen térmica.', familia: 'videovigilancia' },
      { titulo: 'Detección de incendios', texto: 'Sistemas direccionables que indican en qué punto del edificio se activó un detector, con sirenas, estrobos y anunciador remoto.', familia: 'incendios' },
      { titulo: 'Alertamiento sísmico y botón de pánico', texto: 'Soluciones de aviso oportuno para evacuar y de alerta inmediata ante una emergencia. Se cotizan como servicio.', familia: null },
    ],
    antesDeLaVisita: [
      'Número de accesos y de visitantes por día.',
      'Áreas que deben quedar restringidas.',
      'Programa interno de protección civil, si existe.',
    ],
    preguntas: [
      { pregunta: '¿Entregan documentación del sistema?', respuesta: 'La documentación que necesita su dependencia se acuerda desde la cotización, junto con el alcance del sistema.' },
      { pregunta: '¿Hacen proyectos a la medida?', respuesta: 'Sí. Cada sistema se diseña según el inmueble y sus necesidades, desde el diseño hasta la instalación y el mantenimiento.' },
    ],
  },
  {
    id: 'escuelas',
    titulo: 'Seguridad para escuelas',
    bajada: 'Cómo cuidar a alumnos y personal: acceso controlado, detección de incendio y preparación para emergencias.',
    riesgos: [
      { titulo: 'Entradas y salidas', texto: 'A la hora de entrada y salida se mezclan alumnos, padres y visitas. Un acceso ordenado ayuda a saber quién está dentro.' },
      { titulo: 'Incendio en laboratorios y cocinas', texto: 'Laboratorios, cocinas y salones con equipo eléctrico necesitan detección temprana y extintores adecuados.' },
      { titulo: 'Evacuación', texto: 'Ante un sismo o un incendio, la señal de evacuar debe oírse y verse en todo el plantel.' },
    ],
    recomendaciones: [
      { titulo: 'Detección de incendios', texto: 'Panel direccionable, detectores de humo y temperatura, estaciones manuales, sirenas con estrobo y lámparas estroboscópicas que se ven aunque haya ruido.', familia: 'incendios' },
      { titulo: 'Acceso controlado', texto: 'Torniquetes y terminales biométricas para el personal, con registro de asistencia.', familia: 'control-acceso' },
      { titulo: 'Videovigilancia en accesos y patios', texto: 'Cámaras en entradas, pasillos y áreas comunes para revisar lo que pasó cuando haga falta.', familia: 'videovigilancia' },
      { titulo: 'Alertamiento sísmico', texto: 'Aviso oportuno para evacuar a tiempo. Se cotiza como servicio.', familia: null },
    ],
    antesDeLaVisita: [
      'Plano del plantel con edificios, accesos y áreas comunes.',
      'Número de alumnos y de personal por turno.',
      'Ubicación de laboratorios, cocinas y bodegas.',
    ],
    preguntas: [
      { pregunta: '¿Pueden instalar en vacaciones?', respuesta: 'Los horarios de instalación se acuerdan en la cotización, para afectar lo menos posible las clases.' },
      { pregunta: '¿Qué pasa después de instalar?', respuesta: 'El mantenimiento es parte de cada solución. Pregúntenos al cotizar por la explicación del sistema al personal del plantel.' },
    ],
  },
  {
    id: 'condominios',
    titulo: 'Seguridad para condominios',
    bajada: 'Accesos vehiculares y peatonales, cámaras en áreas comunes y alarma para cada casa o departamento.',
    riesgos: [
      { titulo: 'Acceso de vehículos', texto: 'Una pluma que se queda abierta o que cualquiera puede abrir deja pasar a quien no vive ahí.' },
      { titulo: 'Áreas comunes sin vigilancia', texto: 'Estacionamientos, bardas y áreas verdes donde nadie está viendo de noche.' },
      { titulo: 'Casas solas', texto: 'Cada casa o departamento necesita su propio aviso cuando sus dueños no están.' },
    ],
    recomendaciones: [
      { titulo: 'Acceso vehicular', texto: 'Barreras vehiculares de brazo recto con control programable y luces LED, y barreras con pantalla para avisos del condominio.', familia: 'control-acceso' },
      { titulo: 'Videovigilancia en accesos', texto: 'Cámaras MOBOTIX para exterior que registran cada entrada y salida.', familia: 'videovigilancia' },
      { titulo: 'Detección perimetral para áreas pequeñas', texto: 'Detectores inteligentes para zonas pequeñas y medianas que ajustan su sensibilidad según la temperatura y la luz.', familia: 'perimetral' },
      { titulo: 'Alarma por casa', texto: 'Alarma con comunicador y aplicación para cada vivienda que lo solicite.', familia: 'alarma-intrusion' },
    ],
    antesDeLaVisita: [
      'Número de accesos vehiculares y peatonales.',
      'Número de viviendas y de cajones de estacionamiento.',
      'Quién administra el condominio y quién recibirá los avisos.',
    ],
    preguntas: [
      { pregunta: '¿Atienden a la administración y a cada vecino?', respuesta: 'Sí: cotizamos el sistema de áreas comunes con la administración y la alarma de cada vivienda con quien la solicite.' },
      { pregunta: '¿La barrera se puede abrir con control?', respuesta: 'La barrera tiene control programable. En la visita definimos cómo se dará acceso a residentes y visitas.' },
    ],
  },
];

export const veloGuiaPorId = (id: string) => veloGuias.find((g) => g.id === id);
