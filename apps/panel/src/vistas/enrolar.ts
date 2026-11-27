/**
 * Alta del segundo factor (CR-0002 apartado 2; capacitación en A7.2).
 *
 * ADR-0011 (D2-0007 autorizada el 12 nov): el código QR se dibuja EN EL NAVEGADOR con `uqr`
 * (MIT, sin dependencias, sin red). El secreto no viaja a ninguna función propia: solo a Google, que
 * lo generó. El QR se construye nodo por nodo (sin innerHTML, regla C1 del centinela). Se conservan
 * el enlace para el teléfono y la llave escrita como respaldo accesible.
 */
import type { User } from 'firebase/auth';
import { encode } from 'uqr';
import { pliqAviso, pliqCrear, pliqMontar } from '../nucleo/dom';
import { teskConfirmarAlta, teskPrepararAlta } from '../nucleo/sesion';

const PLIQ_SVG = 'http://www.w3.org/2000/svg';

/** Dibuja el QR como SVG con un solo trazo: cada módulo oscuro es un cuadro de 1 × 1. */
function pliqDibujarQr(texto: string): SVGSVGElement {
  const qr = encode(texto, { ecc: 'M', border: 2 });
  const lado = qr.size;
  const svg = document.createElementNS(PLIQ_SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${lado} ${lado}`);
  svg.setAttribute('width', '240');
  svg.setAttribute('height', '240');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Código QR para agregar DAC Security a tu aplicación de autenticación');
  svg.setAttribute('shape-rendering', 'crispEdges');
  const fondo = document.createElementNS(PLIQ_SVG, 'rect');
  fondo.setAttribute('width', String(lado));
  fondo.setAttribute('height', String(lado));
  fondo.setAttribute('fill', '#ffffff');
  const trazos: string[] = [];
  qr.data.forEach((fila, y) => fila.forEach((oscuro, x) => { if (oscuro) trazos.push(`M${x} ${y}h1v1h-1z`); }));
  const modulos = document.createElementNS(PLIQ_SVG, 'path');
  modulos.setAttribute('d', trazos.join(''));
  modulos.setAttribute('fill', '#04122e');
  svg.append(fondo, modulos);
  return svg;
}

export async function pliqVistaEnrolar(contenedor: HTMLElement, persona: User, alTerminar: () => void): Promise<void> {
  pliqMontar(contenedor, pliqAviso('neutro', 'Preparando el alta del código del teléfono…'));
  let secreto;
  try {
    secreto = await teskPrepararAlta(persona);
  } catch {
    pliqMontar(
      contenedor,
      pliqAviso('error', 'No se pudo preparar el alta. Verifica tu correo y vuelve a entrar; si persiste, avisa a la persona administradora.'),
    );
    return;
  }
  const enlace = secreto.generateQrCodeUrl(persona.email ?? 'persona-autorizada', 'DAC Security');
  const llaveAgrupada = secreto.secretKey.replace(/(.{4})/g, '$1 ').trim();
  const avisos = pliqCrear('div', { 'aria-live': 'polite' });
  const codigo = pliqCrear('input', { type: 'text', id: 'alta-codigo', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]{6}', maxlength: 6, required: true, class: 'codigo' });

  pliqMontar(
    contenedor,
    pliqCrear(
      'form',
      {
        class: 'tarjeta',
        novalidate: true,
        alSubmit: async (e: Event) => {
          e.preventDefault();
          if (!/^\d{6}$/.test(codigo.value)) return pliqMontar(avisos, pliqAviso('error', 'El código son seis números.'));
          try {
            await teskConfirmarAlta(persona, secreto, codigo.value);
            alTerminar();
          } catch {
            pliqMontar(avisos, pliqAviso('error', 'El código no coincide. Revisa que la hora de tu teléfono sea automática.'));
          }
        },
      },
      pliqCrear('h1', { texto: 'Protege tu acceso' }),
      pliqCrear('ol', { class: 'pasos' },
        pliqCrear('li', { texto: 'Instala en tu teléfono una aplicación de autenticación gratuita (Google Authenticator o Microsoft Authenticator).' }),
        pliqCrear('li', { texto: 'En la aplicación elige «Agregar» o «+» y después «Escanear código QR». Apunta la cámara a este código:' }),
        pliqCrear('li', { texto: 'Escribe abajo los seis números que muestra la aplicación.' }),
      ),
      pliqCrear('div', { class: 'qr' }, pliqDibujarQr(enlace)),
      pliqCrear('details', { class: 'alternativa' },
        pliqCrear('summary', { texto: '¿No puedes escanear? Otras dos formas' }),
        pliqCrear('p', {}, 'Si abriste esta página en el mismo teléfono, toca ', pliqCrear('a', { href: enlace, rel: 'noopener', texto: 'agregar a la aplicación' }), '.'),
        pliqCrear('p', { texto: 'O escribe esta llave en la aplicación, en «Ingresar una clave de configuración»:' }),
        pliqCrear('p', { class: 'llave', texto: llaveAgrupada }),
      ),
      pliqCrear('label', { for: 'alta-codigo', texto: 'Código de seis dígitos' }),
      codigo,
      avisos,
      pliqCrear('button', { type: 'submit', class: 'boton-primario', texto: 'Activar' }),
    ),
  );
}
