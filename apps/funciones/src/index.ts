/**
 * Funciones desplegadas. El NOMBRE de cada exportación es el nombre público de la función y debe
 * coincidir con un valor del registro `quimPuertas` (ADR-0009; lo comprueban el vigía y la prueba
 * `registro.prueba.ts`). No se exporta nada más desde este archivo.
 *
 * Todas las escrituras pasan por el tubo de tres pasos (ADR-0007). Las reglas de Firestore y de
 * Storage niegan todo acceso directo (P2): estas funciones son el único camino.
 */
import './plataforma';
import {
  asenArticuloPuerta,
  asenComentarioPuerta,
  asenEstadoPuerta,
  asenFichaPuerta,
  asenPaquetePuerta,
  asenPromocionPuerta,
  asenSucursalPuerta,
  asenTrabajoPuerta,
} from './puertas/contenido';
import { asenArchivoPuerta } from './puertas/archivo';
import { yaltPublicarPuerta, yaltReconstruccionDiaria, yaltRevertirPuerta } from './puertas/publicacion';
import { quimListarPuerta, teskPulsoPuerta, zemoBitacoraPuerta } from './puertas/lectura';
import { yaltRespaldoSemanal } from './puertas/respaldo';

export const tazaVituFa30 = asenFichaPuerta;
export const bajaVigiDi64 = asenEstadoPuerta;
export const havuPusiNo56 = asenPromocionPuerta;
export const lagiHokaHu93 = asenArticuloPuerta;
export const sakeLahaMe48 = asenTrabajoPuerta;
export const puteRiluFe61 = asenComentarioPuerta;
export const gukuLijuZe56 = asenSucursalPuerta;
export const fekaRisoLe32 = asenPaquetePuerta;
export const fodaGobeMa36 = asenArchivoPuerta;
export const rojiReseBo33 = yaltPublicarPuerta;
export const didiTaveBi67 = yaltRevertirPuerta;
export const zihiSaviTe79 = quimListarPuerta;
export const ritaBufiKo78 = zemoBitacoraPuerta;
export const tuziBepiKi82 = teskPulsoPuerta;
export const kafoSafeSo88 = yaltReconstruccionDiaria;
export const nanoGutoVo38 = yaltRespaldoSemanal;
