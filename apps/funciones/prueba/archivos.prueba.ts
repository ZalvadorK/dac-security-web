/**
 * Pruebas de la verificación de archivos (RS-11, CA-15): firma de bytes, regeneración de imágenes
 * y rechazo de PDF con contenido activo, incluso escondido en flujos comprimidos o con nombres escapados.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import sharp from 'sharp';
import { quimInspeccionarPdf, quimRegenerarFoto } from '../src/compuerta/archivos';

async function pngDePrueba(): Promise<Buffer> {
  return sharp({ create: { width: 64, height: 48, channels: 3, background: { r: 0, g: 42, b: 118 } } }).png().toBuffer();
}

function pdf(cuerpo: string): Buffer {
  return Buffer.from(`%PDF-1.7\n${cuerpo}\n%%EOF\n`, 'latin1');
}

test('foto · una PNG válida se regenera como WebP sin la carga original', async () => {
  const original = await pngDePrueba();
  const poliglota = Buffer.concat([original, Buffer.from('<script>alert(1)</script>')]);
  const r = await quimRegenerarFoto(poliglota);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.tipo, 'image/webp');
    assert.equal(r.bytes.includes(Buffer.from('<script>')), false);
    assert.equal(r.bytes.subarray(8, 12).toString('latin1'), 'WEBP');
  }
});

test('foto · un archivo renombrado sin firma de imagen se rechaza', async () => {
  const r = await quimRegenerarFoto(Buffer.from('MZ\x90\x00 ejecutable disfrazado de foto', 'latin1'));
  assert.deepEqual(r, { ok: false, motivo: 'firma' });
});

test('foto · un SVG se rechaza (no es formato admitido)', async () => {
  const r = await quimRegenerarFoto(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'));
  assert.equal(r.ok, false);
});

test('pdf · una ficha sin contenido activo se acepta', () => {
  const r = quimInspeccionarPdf(pdf('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [] /Count 0 >> endobj'));
  assert.equal(r.ok, true);
});

test('pdf · JavaScript directo se rechaza', () => {
  const r = quimInspeccionarPdf(pdf('1 0 obj << /Type /Action /S /JavaScript /JS (app.alert(1)) >> endobj'));
  assert.deepEqual(r, { ok: false, motivo: 'pdf-activo' });
});

test('pdf · nombres escapados con #xx se rechazan', () => {
  const r = quimInspeccionarPdf(pdf('1 0 obj << /S /J#61vaScript >> endobj'));
  assert.deepEqual(r, { ok: false, motivo: 'pdf-activo' });
});

test('pdf · contenido activo dentro de un flujo comprimido se rechaza', () => {
  const oculto = deflateSync(Buffer.from('<< /OpenAction << /S /Launch /F (calc.exe) >> >>', 'latin1'));
  const cuerpo = Buffer.concat([
    Buffer.from('%PDF-1.7\n3 0 obj << /Type /ObjStm /Filter /FlateDecode /Length ' + oculto.length + ' >>\nstream\n', 'latin1'),
    oculto,
    Buffer.from('\nendstream\nendobj\n%%EOF\n', 'latin1'),
  ]);
  assert.deepEqual(quimInspeccionarPdf(cuerpo), { ok: false, motivo: 'pdf-activo' });
});

test('pdf · archivos incrustados y PDF cifrados se rechazan', () => {
  assert.deepEqual(quimInspeccionarPdf(pdf('<< /Type /EmbeddedFile >>')), { ok: false, motivo: 'pdf-activo' });
  assert.deepEqual(quimInspeccionarPdf(pdf('trailer << /Encrypt 5 0 R >>')), { ok: false, motivo: 'pdf-cifrado' });
});

test('pdf · sin la firma %PDF- se rechaza aunque diga ser PDF', () => {
  assert.deepEqual(quimInspeccionarPdf(Buffer.from('<html>no soy un pdf</html>')), { ok: false, motivo: 'firma' });
});
