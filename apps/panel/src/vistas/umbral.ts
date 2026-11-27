/**
 * ADM-01 · Acceso (RF-23, CU-04 paso 1, RS-06 a RS-08 v1.1).
 * Dos pasos: correo y contraseña; después el código de seis dígitos de la aplicación del teléfono.
 * Los errores no dicen si el correo existe (no se enumeran cuentas).
 */
import type { MultiFactorResolver } from 'firebase/auth';
import { pliqAviso, pliqCrear, pliqMontar } from '../nucleo/dom';
import { teskConfirmarCodigo, teskEntrar, type TeskPaso } from '../nucleo/sesion';

export function pliqVistaUmbral(contenedor: HTMLElement, alAvanzar: (paso: TeskPaso) => void): void {
  const avisos = pliqCrear('div', { 'aria-live': 'polite' });
  const correo = pliqCrear('input', { type: 'email', id: 'umbral-correo', autocomplete: 'username', required: true, maxlength: 120 });
  const clave = pliqCrear('input', { type: 'password', id: 'umbral-clave', autocomplete: 'current-password', required: true, maxlength: 128 });
  const boton = pliqCrear('button', { type: 'submit', class: 'boton-primario', texto: 'Continuar' });

  const formulario = pliqCrear(
    'form',
    {
      class: 'tarjeta',
      novalidate: true,
      alSubmit: async (e: Event) => {
        e.preventDefault();
        boton.disabled = true;
        pliqMontar(avisos, pliqAviso('neutro', 'Verificando…'));
        try {
          const paso = await teskEntrar(correo.value.trim(), clave.value);
          clave.value = '';
          if (paso.etapa === 'codigo') pliqVistaCodigo(contenedor, paso.resolutor, alAvanzar);
          else alAvanzar(paso);
        } catch (falla) {
          pliqMontar(avisos, pliqAviso('error', (falla as Error).message));
        } finally {
          boton.disabled = false;
        }
      },
    },
    pliqCrear('h1', { texto: 'Panel de DAC Security' }),
    pliqCrear('p', { class: 'ayuda', texto: 'Entra con tu correo y tu contraseña. Después te pediremos el código de tu teléfono.' }),
    pliqCrear('label', { for: 'umbral-correo', texto: 'Correo' }),
    correo,
    pliqCrear('label', { for: 'umbral-clave', texto: 'Contraseña' }),
    clave,
    avisos,
    boton,
  );
  pliqMontar(contenedor, formulario);
  correo.focus();
}

function pliqVistaCodigo(contenedor: HTMLElement, resolutor: MultiFactorResolver, alAvanzar: (paso: TeskPaso) => void): void {
  const avisos = pliqCrear('div', { 'aria-live': 'polite' });
  const codigo = pliqCrear('input', {
    type: 'text',
    id: 'umbral-codigo',
    inputmode: 'numeric',
    autocomplete: 'one-time-code',
    pattern: '[0-9]{6}',
    maxlength: 6,
    required: true,
    class: 'codigo',
  });
  const boton = pliqCrear('button', { type: 'submit', class: 'boton-primario', texto: 'Entrar' });
  const formulario = pliqCrear(
    'form',
    {
      class: 'tarjeta',
      novalidate: true,
      alSubmit: async (e: Event) => {
        e.preventDefault();
        if (!/^\d{6}$/.test(codigo.value)) {
          pliqMontar(avisos, pliqAviso('error', 'El código son seis números.'));
          return;
        }
        boton.disabled = true;
        try {
          alAvanzar(await teskConfirmarCodigo(resolutor, codigo.value));
        } catch {
          codigo.value = '';
          pliqMontar(avisos, pliqAviso('error', 'El código no coincide o ya venció. Usa el que aparece ahora en tu teléfono.'));
        } finally {
          boton.disabled = false;
        }
      },
    },
    pliqCrear('h1', { texto: 'Código del teléfono' }),
    pliqCrear('p', { class: 'ayuda', texto: 'Abre la aplicación de autenticación y escribe los seis números que aparecen. Cambian cada 30 segundos.' }),
    pliqCrear('label', { for: 'umbral-codigo', texto: 'Código de seis dígitos' }),
    codigo,
    avisos,
    boton,
  );
  pliqMontar(contenedor, formulario);
  codigo.focus();
}
