/**
 * Verificación de archivos (RS-11, ADR-0007, diseño apartado 5).
 *
 * Fotografía: se identifica por su FIRMA DE BYTES (no por la extensión ni el tipo declarado), se
 * limita su tamaño y sus dimensiones, y se VUELVE A GENERAR desde cero en WebP sin metadatos. La
 * imagen que se guarda nunca es el archivo que llegó: cualquier carga oculta se pierde al regenerar.
 *
 * Ficha técnica PDF: firma `%PDF-`, tamaño, y análisis de todo el archivo —incluidos los flujos
 * comprimidos y los nombres escapados con #xx— para rechazar acciones automáticas, programas y
 * archivos incrustados. Un PDF cifrado se rechaza porque no se puede inspeccionar.
 *
 * Riesgo conocido (diseño, apartado 11): un PDF legítimo de fabricante con /OpenAction se rechaza.
 * La regla se prueba con las fichas reales antes de P2 y cualquier relajación es D2.
 */
import { inflateSync } from 'node:zlib';
import sharp from 'sharp';
import {
  ORVO_FOTO_BYTES,
  ORVO_FOTO_LADO_MAX,
  ORVO_FOTO_LADO_SALIDA,
  ORVO_PDF_BYTES,
  ORVO_PDF_INFLADO_BYTES,
} from '@dac/dominio';

export type QuimArchivoRechazo = 'tamano' | 'firma' | 'dimensiones' | 'decodificacion' | 'pdf-activo' | 'pdf-cifrado' | 'pdf-inflado';
export type QuimArchivoResultado =
  | { ok: true; bytes: Buffer; tipo: 'image/webp' | 'application/pdf'; extension: 'webp' | 'pdf' }
  | { ok: false; motivo: QuimArchivoRechazo };

/* ---------------------------------------------------------------- firmas */

const QUIM_FIRMAS_FOTO: ReadonlyArray<(b: Buffer) => boolean> = [
  (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff, // JPEG
  (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), // PNG
  (b) => b.length > 12 && b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP', // WebP
];

export function quimEsFoto(bytes: Buffer): boolean {
  return QUIM_FIRMAS_FOTO.some((f) => f(bytes));
}

export function quimEsPdf(bytes: Buffer): boolean {
  return bytes.length > 8 && bytes.subarray(0, 5).toString('latin1') === '%PDF-';
}

/* ---------------------------------------------------------------- fotografía */

export async function quimRegenerarFoto(bytes: Buffer): Promise<QuimArchivoResultado> {
  if (bytes.length === 0 || bytes.length > ORVO_FOTO_BYTES) return { ok: false, motivo: 'tamano' };
  if (!quimEsFoto(bytes)) return { ok: false, motivo: 'firma' };
  try {
    const lector = sharp(bytes, { limitInputPixels: ORVO_FOTO_LADO_MAX * ORVO_FOTO_LADO_MAX, failOn: 'warning', animated: false });
    const meta = await lector.metadata();
    if (!meta.width || !meta.height || meta.width > ORVO_FOTO_LADO_MAX || meta.height > ORVO_FOTO_LADO_MAX) {
      return { ok: false, motivo: 'dimensiones' };
    }
    const salida = await lector
      .rotate() // aplica la orientación EXIF antes de descartar los metadatos
      .resize({ width: ORVO_FOTO_LADO_SALIDA, height: ORVO_FOTO_LADO_SALIDA, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer(); // sin .withMetadata(): EXIF, XMP e ICC no pasan
    return { ok: true, bytes: salida, tipo: 'image/webp', extension: 'webp' };
  } catch {
    return { ok: false, motivo: 'decodificacion' };
  }
}

/* ---------------------------------------------------------------- PDF */

/** Nombres PDF que activan contenido. /URI (enlaces) se permite: es común en fichas de fabricante. */
export const QUIM_PDF_VEDADOS = [
  'JavaScript',
  'JS',
  'Launch',
  'OpenAction',
  'AA',
  'EmbeddedFile',
  'EmbeddedFiles',
  'RichMedia',
  'XFA',
  'SubmitForm',
  'ImportData',
  'GoToR',
  'GoToE',
] as const;

/** Decodifica los escapes #xx de los nombres PDF (/J#61vaScript → /JavaScript). */
function quimNombresPdf(texto: string): Set<string> {
  const nombres = new Set<string>();
  for (const m of texto.matchAll(/\/([^\s/<>[\]()%{}]+)/g)) {
    nombres.add(m[1].replace(/#([0-9A-Fa-f]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))));
  }
  return nombres;
}

/** Infla los flujos FlateDecode para inspeccionar también los objetos comprimidos (PDF 1.5+). */
function quimFlujosInflados(bytes: Buffer): string[] | null {
  const textos: string[] = [];
  let total = 0;
  const crudo = bytes.toString('latin1');
  for (const m of crudo.matchAll(/stream\r?\n/g)) {
    const inicio = (m.index ?? 0) + m[0].length;
    const fin = crudo.indexOf('endstream', inicio);
    if (fin < 0) break;
    const tramo = bytes.subarray(inicio, fin);
    try {
      const inflado = inflateSync(tramo, { maxOutputLength: ORVO_PDF_INFLADO_BYTES });
      total += inflado.length;
      if (total > ORVO_PDF_INFLADO_BYTES) return null;
      textos.push(inflado.toString('latin1'));
    } catch {
      // No era Flate (imagen, fuente u otro filtro): se inspecciona como bytes crudos más abajo.
    }
  }
  return textos;
}

export function quimInspeccionarPdf(bytes: Buffer): QuimArchivoResultado {
  if (bytes.length === 0 || bytes.length > ORVO_PDF_BYTES) return { ok: false, motivo: 'tamano' };
  if (!quimEsPdf(bytes)) return { ok: false, motivo: 'firma' };
  const crudo = bytes.toString('latin1');
  const inflados = quimFlujosInflados(bytes);
  if (inflados === null) return { ok: false, motivo: 'pdf-inflado' };
  const nombres = new Set<string>();
  for (const t of [crudo, ...inflados]) for (const n of quimNombresPdf(t)) nombres.add(n);
  if (nombres.has('Encrypt')) return { ok: false, motivo: 'pdf-cifrado' };
  if (QUIM_PDF_VEDADOS.some((v) => nombres.has(v))) return { ok: false, motivo: 'pdf-activo' };
  return { ok: true, bytes, tipo: 'application/pdf', extension: 'pdf' };
}
