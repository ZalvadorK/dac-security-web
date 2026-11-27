/**
 * El registro de nomenclatura y el despliegue coinciden (ADR-0009): cada puerta registrada se
 * exporta con su nombre reservado y no se exporta nada fuera del registro. Se lee el código fuente
 * para no inicializar la plataforma durante la prueba.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { brulAcervos, quimPuertas, fendaAvisos } from '@dac/nomenclatura';

const AQUI = dirname(fileURLToPath(import.meta.url));
const indice = readFileSync(join(AQUI, '..', 'src', 'index.ts'), 'utf8');

test('cada puerta registrada se exporta y nada más', () => {
  const exportadas = [...indice.matchAll(/export const (\w+)/g)].map((m) => m[1]).sort();
  assert.deepEqual(exportadas, Object.values(quimPuertas).sort());
});

test('los valores reservados no se repiten entre sí', () => {
  const todos = [...Object.values(brulAcervos), ...Object.values(quimPuertas), ...Object.values(fendaAvisos)];
  assert.equal(new Set(todos).size, todos.length);
});

test('ningún valor reservado es un nombre convencional', () => {
  const negra = JSON.parse(readFileSync(join(AQUI, '..', '..', '..', 'paquetes', 'nomenclatura', 'lista-negra.json'), 'utf8')) as {
    valores: string[];
    identificadores: string[];
  };
  const prohibidos = new Set([...negra.valores, ...negra.identificadores].map((x) => x.toLowerCase()));
  for (const valor of [...Object.values(brulAcervos), ...Object.values(quimPuertas)]) {
    assert.equal(prohibidos.has(valor.toLowerCase()), false, valor);
  }
});
