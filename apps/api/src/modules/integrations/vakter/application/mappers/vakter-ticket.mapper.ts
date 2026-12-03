import type { VakterTicket } from '@kora/contracts';
import { formatTicketCode } from '../../../../tickets/application/mappers/ticket.mapper';
import type { VakterTicketRow } from '../ports/vakter-ticket-reader.port';

/** Mismo enlace que arma la web (`paths.ts`): `/tickets/<código interno o id>`. */
export function vakterTicketUrl(row: Pick<VakterTicketRow, 'id' | 'legacyId'>, webAppUrl: string | null): string | null {
  if (!webAppUrl) return null;
  return `${webAppUrl}/tickets/${encodeURIComponent(row.legacyId || row.id)}`;
}

export function toVakterTicket(row: VakterTicketRow, webAppUrl: string | null): VakterTicket {
  return {
    id: row.id,
    // Un ticket sin código interno no debería existir (lo asigna la creación); el id evita un código vacío.
    code: formatTicketCode(row.legacyId, row.serviceType) ?? row.id,
    title: row.title,
    status: row.status,
    priority: row.priority,
    clientId: row.clientId ?? '',
    estimatedHours: row.estimatedHours,
    usedHours: row.usedHours,
    url: vakterTicketUrl(row, webAppUrl),
  };
}
