/**
 * Prueba de reglas contra los emuladores (CA-21: «nadie accede directo a los datos»).
 * Se ejecuta con los emuladores de Firestore y Storage encendidos (requiere Java):
 *
 *   npm run reglas:emulador
 *
 * Intenta leer y escribir como visitante, como persona autenticada y como persona con el sello de
 * permiso y segundo factor. Las tres deben fallar: el único camino son las funciones.
 */
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { ref, uploadString, getBytes } from 'firebase/storage';

const reglasFirestore = readFileSync(new URL('../reglas/firestore.rules', import.meta.url), 'utf8');
const reglasStorage = readFileSync(new URL('../reglas/storage.rules', import.meta.url), 'utf8');
const registro = readFileSync(new URL('../../paquetes/nomenclatura/src/registro.ts', import.meta.url), 'utf8');
const coleccionFichas = /ficha:\s*'([^']+)'/.exec(registro)[1];
const prefijoFotos = /foto:\s*'([^']+)'/.exec(registro)[1];
const sello = /teskSello = \{\s*clave:\s*'([^']+)',\s*valor:\s*'([^']+)'/.exec(registro);

let entorno;
before(async () => {
  entorno = await initializeTestEnvironment({
    projectId: 'demo-dac-reglas',
    firestore: { rules: reglasFirestore, host: '127.0.0.1', port: 8080 },
    storage: { rules: reglasStorage, host: '127.0.0.1', port: 9199 },
  });
});
after(async () => entorno?.cleanup());

const identidades = () => [
  ['visitante', entorno.unauthenticatedContext()],
  ['autenticado', entorno.authenticatedContext('persona-a')],
  ['con sello y TOTP', entorno.authenticatedContext('persona-b', { [sello[1]]: sello[2], firebase: { sign_in_second_factor: 'totp' } })],
];

test('Firestore niega lectura y escritura directas a todos', async () => {
  for (const [, ctx] of identidades()) {
    const base = ctx.firestore();
    await assertFails(getDoc(doc(base, coleccionFichas, 'cualquiera')));
    await assertFails(setDoc(doc(base, coleccionFichas, 'cualquiera'), { nombre: 'intrusión' }));
  }
});

test('Storage niega carga y descarga directas a todos', async () => {
  for (const [, ctx] of identidades()) {
    const deposito = ctx.storage();
    await assertFails(uploadString(ref(deposito, `${prefijoFotos}/intento.webp`), 'intrusión'));
    await assertFails(getBytes(ref(deposito, `${prefijoFotos}/intento.webp`)));
  }
});
