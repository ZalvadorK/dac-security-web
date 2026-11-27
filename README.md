# Sitio web de DAC Security

Sitio de catálogo y publicidad con panel de administración para una sola persona.

- **Sitio público** (`apps/sitio`): páginas estáticas con Astro y TypeScript. No ejecuta código ni toca datos en el servidor.
- **Panel** (`apps/panel`): interfaz de administración, también estática; habla con las funciones y nada más.
- **Funciones** (`apps/funciones`): Cloud Functions de segunda generación. Son la única vía de escritura y siguen el orden lectura, verificación, escritura.
- **Paquetes** (`paquetes/dominio`, `paquetes/nomenclatura`): catálogo cerrado, esquemas de verificación y registro de nombres.
- **Plataforma** (`plataforma`): reglas de Firestore y Storage (todo denegado), índices y su prueba contra el emulador.

## Esta es una copia saneada

Los nombres de colecciones, funciones, rutas, claims y variables de entorno de este repositorio son **valores de reemplazo**: no coinciden con los de ningún despliegue real. Tampoco se incluyen identificadores de proyecto, claves, documentos internos ni datos no públicos del cliente. Para desplegar hay que:

1. Copiar `.firebaserc.ejemplo` a `.firebaserc` y poner los identificadores de su propio proyecto.
2. Copiar `apps/panel/.env.ejemplo` a `apps/panel/.env.local` y poner los valores de su proyecto.
3. Elegir sus propios nombres en `paquetes/nomenclatura/src/registro.ts`, repetirlos en `apps/funciones/src/index.ts` (exportaciones), `plataforma/reglas/firestore.indexes.json`, `apps/panel/src/nucleo/enlace.ts` y `apps/panel/.env.ejemplo`, y ejecutar `npm run plataforma:generar` y `npm run vigia`.

## Límites de esta copia

- `npm run local:cargar` necesita las fotografías originales del catálogo, que no se incluyen; `local:extraer` solo sirve con contenido ya cargado desde el panel.
- No se incluye la documentación del proyecto ni el generador de nombres reservados.

## Avisos

Las imágenes de productos y las marcas que aparecen en el sitio pertenecen a sus fabricantes y titulares; el cliente autorizó su uso en su sitio. Este repositorio no concede ningún derecho sobre ellas.

La seguridad no depende de que estos nombres sean secretos: las reglas de Firestore y Storage están en `if false`, toda escritura pasa por funciones con verificación por lista blanca, sesión, segundo factor y App Check.

## Requisitos y comandos

Node 22 (ver `.nvmrc`).

```bash
npm ci
npm run verificar        # vigía, centinela, reglas, tipos, pruebas y construcciones
npm run sitio:dev        # sitio en desarrollo
npm run panel:dev        # panel
npm run local:emuladores # emuladores locales (proyecto demo-dac-local)
```

Sin licencia de uso concedida: todos los derechos reservados.
