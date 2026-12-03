import type { TicketPriority, TicketServiceType, TicketStatus } from '@kora/contracts';

/** Proyección plana de un ticket con lo que Vakter necesita para mostrarlo y seguirlo. */
export interface VakterTicketRow {
  readonly id: string;
  /** Código interno crudo (`TK-0948`); el visible (`IN0948`) se arma con el tipo de servicio. */
  readonly legacyId: string | null;
  readonly serviceType: TicketServiceType | null;
  readonly title: string;
  readonly status: TicketStatus;
  readonly priority: TicketPriority | null;
  readonly clientId: string | null;
  readonly estimatedHours: number | null;
  readonly usedHours: number;
}

/** Lectura de tickets para la integración. Nunca devuelve tickets eliminados. */
export interface VakterTicketReader {
  findByIds(ids: readonly string[]): Promise<VakterTicketRow[]>;
  /** Tickets cuyo código interno es `TK-<número>` (con o sin ceros a la izquierda). */
  findByLegacyNumber(legacyNumber: number): Promise<VakterTicketRow[]>;
}

export const VAKTER_TICKET_READER = Symbol('VakterTicketReader');
