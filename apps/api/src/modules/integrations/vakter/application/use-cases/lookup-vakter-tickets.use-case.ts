import { Inject, Injectable } from '@nestjs/common';
import { ok, type Result } from '@kora/core';
import type { VakterTicket } from '@kora/contracts';
import type { UseCase } from '../../../../../shared/application/use-case';
import { toVakterTicket } from '../mappers/vakter-ticket.mapper';
import { VAKTER_INTEGRATION_SETTINGS, type VakterIntegrationSettings } from '../ports/vakter-integration-settings.port';
import { VAKTER_TICKET_READER, type VakterTicketReader } from '../ports/vakter-ticket-reader.port';

export interface LookupVakterTicketsQuery {
  readonly ids: readonly string[];
}

/**
 * `POST /integrations/vakter/tickets/lookup` — estado y HH de varios tickets
 * a la vez, para el sondeo periódico de Vakter. Los ids que no existen (o
 * fueron eliminados) simplemente no vienen en la respuesta.
 */
@Injectable()
export class LookupVakterTicketsUseCase implements UseCase<LookupVakterTicketsQuery, VakterTicket[], never> {
  constructor(
    @Inject(VAKTER_TICKET_READER) private readonly tickets: VakterTicketReader,
    @Inject(VAKTER_INTEGRATION_SETTINGS) private readonly settings: VakterIntegrationSettings,
  ) {}

  async execute(query: LookupVakterTicketsQuery): Promise<Result<VakterTicket[], never>> {
    const ids = [...new Set(query.ids)];
    if (ids.length === 0) return ok([]);
    const rows = await this.tickets.findByIds(ids);
    return ok(rows.map((row) => toVakterTicket(row, this.settings.webAppUrl)));
  }
}
