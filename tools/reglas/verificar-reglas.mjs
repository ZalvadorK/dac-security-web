#!/usr/bin/env node
/**
 * Verificación estática de las reglas de seguridad (RS-17 v1.1, Constitución P2, CA-21).
 * Impide desplegar si cualquier regla de Firestore o Storage deja de negar todo.
 *
 *   node tools/reglas/verificar-reglas.mjs
 *
 * Complementa (no sustituye) la prueba contra el emulador de `plataforma/pruebas/`, que intenta
 * leer y escribir de verdad como visitante, como panel autenticado y como panel con sello.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ_REPO } from '../nomenclatura/leer-registro.mjs';

const ARCHIVOS = ['plataforma/reglas/firestore.rules', 'plataforma/reglas/storage.rules'];
const OPERACION = '(?:read|write|get|list|create|update|delete)';
const NEGAR_TODO = new RegExp(`^allow\\s+${OPERACION}(?:\\s*,\\s*${OPERACION})*\\s*:\\s*if\\s+false\\s*;$`);

let fallas = 0;
for (const rel of ARCHIVOS) {
  const texto = readFileSync(join(RAIZ_REPO, rel), 'utf8')
    .split('\n')
    .map((l) => l.replace(/\/\/.*$/, '').trim())
    .filter(Boolean);
  const permisos = texto.filter((l) => /^allow\b/.test(l));
  if (permisos.length === 0) {
    console.error(`✗ ${rel}: no declara ninguna regla.`);
    fallas += 1;
  }
  for (const p of permisos) {
    if (!NEGAR_TODO.test(p)) {
      console.error(`✗ ${rel}: regla que no niega todo → ${p}`);
      fallas += 1;
    }
  }
  if (texto.some((l) => /\bfunction\b|request\.|resource\./.test(l))) {
    console.error(`✗ ${rel}: aparece lógica de acceso (function/request/resource). Las reglas deben ser solo «if false».`);
    fallas += 1;
  }
  if (fallas === 0) console.log(`✓ ${rel}: ${permisos.length} regla(s), todas «if false».`);
}
process.exit(fallas ? 1 : 0);
