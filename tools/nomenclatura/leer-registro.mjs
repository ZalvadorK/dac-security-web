/**
 * Lee el registro de nomenclatura (paquetes/nomenclatura/src/registro.ts) sin ejecutar TypeScript.
 * Lo usan el vigía y el generador de firebase.json, para que ambos lean exactamente lo mismo.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const RAIZ_REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const RUTA_REGISTRO = join(RAIZ_REPO, 'paquetes/nomenclatura/src/registro.ts');

/** Devuelve { bloque: { clave: valor } } para cada `export const bloque = { … } as const;`. */
export function leerRegistro(texto = readFileSync(RUTA_REGISTRO, 'utf8')) {
  const bloques = {};
  for (const m of texto.matchAll(/export const (\w+) = \{([\s\S]*?)\} as const;/g)) {
    const valores = {};
    for (const v of m[2].matchAll(/^\s*(\w+):\s*'([^']+)'/gm)) valores[v[1]] = v[2];
    bloques[m[1]] = valores;
  }
  return bloques;
}
