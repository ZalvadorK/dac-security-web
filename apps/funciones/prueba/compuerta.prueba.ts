/**
 * Pruebas de los pasos 1 y 2 de la compuerta (ADR-0007). Sin red y sin emuladores.
 * Cubren CA-15 (ataques detenidos en la verificación) a nivel de unidad; la prueba de punta a
 * punta contra el emulador está en `plataforma/pruebas/`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ORVO_CUERPO_ARCHIVO_BYTES,
  ORVO_CUERPO_BYTES,
  ondraLeer,
  quimVerificar,
  quimEsquemaFicha,
  quimEsquemaPromocion,
  quimEsquemaArticulo,
  quimEsquemaListar,
  quimEsquemaEstado,
  quimEsquemaPaquete,
  quimPareceCodigo,
  type OndraBruto,
} from '@dac/dominio';

const fichaValida = () => ({
  id: null,
  nombre: 'Extintor de polvo químico seco ABC multipropósito',
  modelo: 'DAC-00000001',
  descripcion: 'Extintor portátil para fuegos clase A, B y C. Ficha completa por confirmar con el cliente.',
  familia: 'incendios',
  necesidades: ['hogar', 'comercio'],
  costoReferencia: 1250.5,
  garantia: null,
  caracteristicas: [['Agente', 'Polvo químico seco ABC']],
  foto: null,
  fichaTecnica: null,
});

function leer(dato: unknown): OndraBruto {
  const r = ondraLeer(dato, undefined, ORVO_CUERPO_BYTES);
  assert.equal(r.ok, true, 'la lectura debía pasar');
  return (r as { ok: true; bruto: OndraBruto }).bruto;
}

test('paso 1 · rechaza por tamaño antes de recorrer', () => {
  const r = ondraLeer({ x: 'a'.repeat(10) }, ORVO_CUERPO_BYTES + 1, ORVO_CUERPO_BYTES);
  assert.equal(r.ok, false);
  assert.equal((r as { motivo: string }).motivo, 'tamano');
});

test('paso 1 · el tope de texto general corta textos largos, salvo con el tope de archivo', () => {
  const foto = { clase: 'foto', contenidoBase64: 'A'.repeat(20_000) };
  assert.equal(ondraLeer(foto, undefined, ORVO_CUERPO_ARCHIVO_BYTES).ok, false);
  assert.equal(ondraLeer(foto, undefined, ORVO_CUERPO_ARCHIVO_BYTES, ORVO_CUERPO_ARCHIVO_BYTES).ok, true);
  assert.equal(ondraLeer(foto, ORVO_CUERPO_ARCHIVO_BYTES + 1, ORVO_CUERPO_ARCHIVO_BYTES, ORVO_CUERPO_ARCHIVO_BYTES).ok, false);
});

test('paso 1 · rechaza claves que contaminan prototipos', () => {
  const malicioso = JSON.parse('{"__proto__": {"x": 1}, "nombre": "a"}');
  const r = ondraLeer(malicioso, undefined, ORVO_CUERPO_BYTES);
  assert.equal(r.ok, false);
  assert.equal((r as { motivo: string; sospechoso: boolean }).motivo, 'clave-prohibida');
  assert.equal((r as { sospechoso: boolean }).sospechoso, true);
});

test('paso 1 · rechaza caracteres de control y marcas bidireccionales', () => {
  for (const texto of ['hola\u0000', 'a\u202Eb', 'x\u0007']) {
    const r = ondraLeer({ t: texto }, undefined, ORVO_CUERPO_BYTES);
    assert.equal(r.ok, false, JSON.stringify(texto));
  }
});

test('paso 1 · normaliza Unicode a NFC y saltos de línea', () => {
  const b = leer({ t: 'Cámara\r\nIP' });
  assert.equal((b.contenido as { t: string }).t, 'Cámara\nIP');
});

test('paso 1 · rechaza profundidad excesiva', () => {
  let anidado: unknown = 'x';
  for (let i = 0; i < 10; i++) anidado = { a: anidado };
  const r = ondraLeer(anidado, undefined, ORVO_CUERPO_BYTES);
  assert.equal(r.ok, false);
});

test('paso 2 · una ficha válida se avala', () => {
  const r = quimVerificar(leer(fichaValida()), quimEsquemaFicha);
  assert.equal(r.ok, true);
});

test('paso 2 · un campo no declarado detiene la operación', () => {
  const r = quimVerificar(leer({ ...fichaValida(), precioSecreto: 1 }), quimEsquemaFicha);
  assert.equal(r.ok, false);
  assert.equal((r as { motivo: string }).motivo, 'campo-desconocido');
});

test('paso 2 · familia y necesidad solo de listas cerradas (P4)', () => {
  assert.equal(quimVerificar(leer({ ...fichaValida(), familia: 'Incendios ' }), quimEsquemaFicha).ok, false);
  assert.equal(quimVerificar(leer({ ...fichaValida(), necesidades: ['hogar', 'hogar'] }), quimEsquemaFicha).ok, false);
  assert.equal(quimVerificar(leer({ ...fichaValida(), necesidades: [] }), quimEsquemaFicha).ok, false);
});

test('paso 2 · intentos de inyección se detienen y se marcan sospechosos', () => {
  const ataques = [
    '<script>alert(1)</script> Extintor',
    'Extintor <img src=x onerror=alert(1)>',
    'Extintor ${process.env}',
    "Extintor' OR '1'='1",
    'Extintor {{constructor.constructor("x")()}}',
    'javascript:alert(1)',
    'Extintor ../../secretos',
    'Extintor; DROP TABLE fichas',
  ];
  for (const nombre of ataques) {
    const r = quimVerificar(leer({ ...fichaValida(), nombre }), quimEsquemaFicha);
    assert.equal(r.ok, false, nombre);
  }
  const r = quimVerificar(leer({ ...fichaValida(), descripcion: 'Texto largo de prueba con <script>x</script> incrustado aquí' }), quimEsquemaFicha);
  assert.equal(r.ok, false);
  assert.equal((r as { sospechoso: boolean }).sospechoso, true);
});

test('paso 2 · el costo de referencia respeta rango y dos decimales (RN-01)', () => {
  assert.equal(quimVerificar(leer({ ...fichaValida(), costoReferencia: -1 }), quimEsquemaFicha).ok, false);
  assert.equal(quimVerificar(leer({ ...fichaValida(), costoReferencia: 10.123 }), quimEsquemaFicha).ok, false);
  assert.equal(quimVerificar(leer({ ...fichaValida(), costoReferencia: null }), quimEsquemaFicha).ok, true);
});

test('paso 2 · la promoción no termina antes de empezar (CA-11)', () => {
  const base = { id: null, titulo: 'Temporada de extintores', descripcion: 'Recarga y mantenimiento con descuento.', inicio: '2026-11-10', termino: '2026-11-30', foto: null, aprobadaPorDireccion: true };
  assert.equal(quimVerificar(leer(base), quimEsquemaPromocion).ok, true);
  assert.equal(quimVerificar(leer({ ...base, termino: '2026-11-01' }), quimEsquemaPromocion).ok, false);
  assert.equal(quimVerificar(leer({ ...base, inicio: '2026-02-30' }), quimEsquemaPromocion).ok, false);
  assert.equal(quimVerificar(leer({ ...base, aprobadaPorDireccion: false }), quimEsquemaPromocion).ok, false);
});

test('paso 2 · los artículos solo admiten enlaces https', () => {
  const cuerpo = (enlace: string) =>
    `Consejos de protección civil para su negocio.\n\n- Revise la presión de su extintor cada mes.\n- Lea la **norma** vigente en [la guía](${enlace}) antes de instalar.`;
  const base = { id: null, titulo: 'Cómo revisar su extintor', autor: 'Dirección General' };
  assert.equal(quimVerificar(leer({ ...base, cuerpo: cuerpo('https://www.gob.mx/proteccion-civil') }), quimEsquemaArticulo).ok, true);
  assert.equal(quimVerificar(leer({ ...base, cuerpo: cuerpo('javascript:alert(1)') }), quimEsquemaArticulo).ok, false);
  assert.equal(quimVerificar(leer({ ...base, cuerpo: cuerpo('http://sitio-inseguro.mx') }), quimEsquemaArticulo).ok, false);
  // el servidor exige «https://» literal, igual que el sitio al dibujar.
  assert.equal(quimVerificar(leer({ ...base, cuerpo: cuerpo('https:www.gob.mx') }), quimEsquemaArticulo).ok, false);
  assert.equal(quimVerificar(leer({ ...base, cuerpo: cuerpo('HTTPS://www.gob.mx') }), quimEsquemaArticulo).ok, false);
});

test('paso 2 · las lecturas también pasan por lista blanca', () => {
  assert.equal(quimVerificar(leer({ acervo: 'ficha', despuesDe: null, estado: null }), quimEsquemaListar).ok, true);
  assert.equal(quimVerificar(leer({ acervo: 'bitacora', despuesDe: null, estado: null }), quimEsquemaListar).ok, false);
});

test('paso 2 · la ficha acepta la clave del sitio y guarda aparte la del catálogo', () => {
  const ficha = { ...fichaValida(), modelo: 'DAC-IN-012', claveCatalogo: 'DAC-00000001', marca: 'MOBOTIX' };
  assert.equal(quimVerificar(leer(ficha), quimEsquemaFicha).ok, true);
  assert.equal(quimVerificar(leer({ ...ficha, claveCatalogo: '<b>x</b>' }), quimEsquemaFicha).ok, false);
  assert.equal(quimVerificar(leer({ ...ficha, marca: 'x' }), quimEsquemaFicha).ok, false);
});

test('paso 2 · el cambio de estado exige un acervo con ciclo de vida', () => {
  const base = { id: 'a'.repeat(20), destino: 'publicado' };
  for (const acervo of ['ficha', 'promocion', 'articulo', 'trabajo', 'comentario', 'paquete']) {
    assert.equal(quimVerificar(leer({ ...base, acervo }), quimEsquemaEstado).ok, true, acervo);
  }
  assert.equal(quimVerificar(leer({ ...base, acervo: 'sucursal' }), quimEsquemaEstado).ok, false);
  assert.equal(quimVerificar(leer({ ...base, acervo: 'bitacora' }), quimEsquemaEstado).ok, false);
  assert.equal(quimVerificar(leer({ ...base, acervo: 'ficha', destino: 'borrado' }), quimEsquemaEstado).ok, false);
});

test('paso 2 · el paquete solo admite servicios del catálogo cerrado', () => {
  const base = { id: null, nombre: 'Alarma para casa', descripcion: 'Panel, teclado y sensores para proteger su casa.', fichas: ['b'.repeat(20)] };
  assert.equal(quimVerificar(leer({ ...base, servicios: ['diseno', 'instalacion'] }), quimEsquemaPaquete).ok, true);
  assert.equal(quimVerificar(leer({ ...base, servicios: ['envio'] }), quimEsquemaPaquete).ok, false);
  assert.equal(quimVerificar(leer({ ...base, servicios: [], fichas: [] }), quimEsquemaPaquete).ok, false);
});

test('paso 2 · la lectura de un solo documento exige identificador opaco', () => {
  assert.equal(quimVerificar(leer({ acervo: 'ficha', despuesDe: null, estado: null, id: 'c'.repeat(20) }), quimEsquemaListar).ok, true);
  assert.equal(quimVerificar(leer({ acervo: 'ficha', despuesDe: null, estado: null, id: '../x' }), quimEsquemaListar).ok, false);
});

test('segunda capa · reconoce estructuras de código', () => {
  assert.equal(quimPareceCodigo('<svg onload=alert(1)>'), true);
  assert.equal(quimPareceCodigo('{"$where": "sleep(1000)"}'), true);
  assert.equal(quimPareceCodigo('Cámara térmica de 57 °C · Grado 2'), false);
});
