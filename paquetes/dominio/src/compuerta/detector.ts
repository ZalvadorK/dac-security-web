/**
 * Segunda capa del paso 2: reconoce estructuras de código o de inyección.
 *
 * NO es la compuerta. La compuerta es la lista blanca de `quim.ts`; una lista negra siempre se
 * puede evadir. Esta capa existe para (a) clasificar un rechazo como «sospechoso» y dejarlo en la
 * bitácora de seguridad con su huella, y (b) detener también lo que, por casualidad, pasara la lista
 * blanca con forma de código (regla del equipo: si parece malicioso, se detiene aquí).
 */

export const QUIM_MARCAS_CODIGO: readonly RegExp[] = [
  /<\s*\/?\s*(script|iframe|object|embed|svg|math|style|link|meta|base|form|img|video|audio)\b/i,
  /\bjavascript\s*:/i,
  /\bvbscript\s*:/i,
  /\bdata\s*:\s*text\/html/i,
  /\bon[a-z]{3,}\s*=/i,
  /\$\{/,
  /\{\{|\}\}/,
  /<%|%>/,
  /\$(where|ne|gt|lt|regex|expr|function)\b/i,
  /\b(union\s+select|select\s+\*\s+from|insert\s+into|drop\s+table|delete\s+from)\b/i,
  /(--|\/\*)\s*$/m,
  /'\s*or\s+'?\d*'?\s*=\s*'?\d*/i,
  /\.\.[/\\]/,
  /\u0000/,
  /\b(eval|Function|setTimeout|setInterval)\s*\(/,
  /\b(require|import)\s*\(/,
  /__proto__|constructor\s*\[|prototype\s*\[/,
];

/** Devuelve verdadero si el texto contiene alguna estructura reconocible de código o inyección. */
export function quimPareceCodigo(texto: string): boolean {
  return QUIM_MARCAS_CODIGO.some((marca) => marca.test(texto));
}
