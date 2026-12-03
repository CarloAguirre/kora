import { Inject, Injectable } from '@nestjs/common';
import { err, ok, type ApplicationError, type Result } from '@kora/core';
import type { VakterTicket } from '@kora/contracts';
import { formatTicketCode } from '../../../../tickets/application/mappers/ticket.mapper';
import type { UseCase } from '../../../../../shared/application/use-case';
import { VakterTicketNotFoundError } from '../../domain/errors/vakter-integration.errors';
import { toVakterTicket } from '../mappers/vakter-ticket.mapper';
import { VAKTER_INTEGRATION_SETTINGS, type VakterIntegrationSettings } from '../ports/vakter-integration-settings.port';
import { VAKTER_TICKET_READER, type VakterTicketReader, type VakterTicketRow } from '../ports/vakter-ticket-reader.port';
import { parseVakterTicketCode } from '../services/vakter-ticket-code';

export interface FindVakterTicketByCodeQuery {
  readonly code: string;
}

/**
 * `GET /integrations/vakter/tickets/by-code/:code` — para vincular a un
 * incidente un ticket que soporte ya abrió en Kora. Acepta el código visible
 * (`IN0948`): se busca por el número del código interno y se confirma que el
 * prefijo calce con el tipo de servicio, igual que lo muestra la web — así
 * `ME0948` no encuentra al incidente `IN0948`. También acepta `TK-0948`.
 */
@Injectable()
export class FindVakterTicketByCodeUseCase implements UseCase<FindVakterTicketByCodeQuery, VakterTicket, ApplicationError> {
  constructor(
    @Inject(VAKTER_TICKET_READER) private readonly tickets: VakterTicketReader,
    @Inject(VAKTER_INTEGRATION_SETTINGS) private readonly settings: VakterIntegrationSettings,
  ) {}

  async execute(query: FindVakterTicketByCodeQuery): Promise<Result<VakterTicket, ApplicationError>> {
    const row = await this.find(query.code);
    if (!row) return err(new VakterTicketNotFoundError(query.code.trim()));
    return ok(toVakterTicket(row, this.settings.webAppUrl));
  }

  private async find(code: string): Promise<VakterTicketRow | null> {
    const parsed = parseVakterTicketCode(code);
    if (!parsed) return null;

    const candidates = await this.tickets.findByLegacyNumber(parsed.number);
    const { prefix } = parsed;
    if (prefix === null) return candidates[0] ?? null;
    return candidates.find((row) => formatTicketCode(row.legacyId, row.serviceType)?.startsWith(prefix)) ?? null;
  }
}
