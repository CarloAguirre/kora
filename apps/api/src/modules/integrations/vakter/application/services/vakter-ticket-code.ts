export type VakterTicketCodePrefix = 'IN' | 'ME' | 'OP';

/**
 * Código de ticket tal como lo escribe una persona en Vakter, reducido al
 * número del código interno (`tickets.legacy_id` = `TK-0948`).
 *
 * - Código visible (`IN0948`, `ME0886`, `OP0012`): el que arma
 *   `formatTicketCode` con ese número + el tipo de servicio. `prefix` obliga
 *   a que el tipo de servicio calce. `GET /tickets/:id` no lo acepta, por eso
 *   se resuelve aquí.
 * - Código interno (`TK-0948`): `prefix: null`, sirve cualquier tipo.
 */
export interface ParsedVakterTicketCode {
  readonly prefix: VakterTicketCodePrefix | null;
  readonly number: number;
}

/** Más de 9 dígitos no es un ticket real y desbordaría el `int` de la consulta. */
const TICKET_CODE = /^(IN|ME|OP|TK)\s*-?\s*(\d{1,9})$/;

export function parseVakterTicketCode(raw: string): ParsedVakterTicketCode | null {
  const match = TICKET_CODE.exec(raw.trim().toUpperCase());
  if (!match) return null;

  const [, letters, digits] = match;
  return {
    prefix: letters === 'TK' ? null : (letters as VakterTicketCodePrefix),
    number: Number(digits),
  };
}
