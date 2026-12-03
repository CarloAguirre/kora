import { Inject, Injectable } from '@nestjs/common';
import { and, inArray, isNull, sql, tickets, type Database } from '@kora/db';
import type { SQL } from 'drizzle-orm';
import type { VakterTicketReader, VakterTicketRow } from '../application/ports/vakter-ticket-reader.port';
import { DATABASE } from '../../../../shared/infrastructure/database/database.module';

const columns = {
  id: tickets.id,
  legacyId: tickets.legacyId,
  serviceType: tickets.serviceType,
  title: tickets.title,
  status: tickets.status,
  priority: tickets.priority,
  clientId: tickets.clientId,
  estimatedHours: tickets.estimatedHours,
  usedHours: tickets.usedHours,
};

@Injectable()
export class DrizzleVakterTicketReader implements VakterTicketReader {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  findByIds(ids: readonly string[]): Promise<VakterTicketRow[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.select(inArray(tickets.id, [...ids]));
  }

  /** `TK-0948`, `TK-948`: el número del código interno, ignorando ceros a la izquierda. */
  findByLegacyNumber(legacyNumber: number): Promise<VakterTicketRow[]> {
    return this.select(
      sql`${tickets.legacyId} ~ '^TK-[0-9]+$' and substring(${tickets.legacyId} from 4)::bigint = ${legacyNumber}`,
    );
  }

  private async select(condition: SQL | undefined): Promise<VakterTicketRow[]> {
    const rows = await this.database
      .select(columns)
      .from(tickets)
      .where(and(condition, isNull(tickets.deletedAt)));
    return rows.map((row) => ({ ...row, usedHours: Number(row.usedHours) }));
  }
}
