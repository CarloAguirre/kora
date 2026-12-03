import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, err, isUuid, ok, type ApplicationError, type Clock, type Result } from '@kora/core';
import { TicketNotFoundError } from '../../domain/errors/ticket.errors';
import { TICKET_REPOSITORY, type TicketRepository } from '../../domain/repositories/ticket.repository';
import { TICKET_HISTORY_REPOSITORY, type TicketHistoryRepository } from '../../domain/repositories/ticket-history.repository';
import { AUDIT_RECORDER, type AuditRecorder } from '../../../../shared/application/ports/audit-recorder.port';
import type { ActorContext, UseCase } from '../../../../shared/application/use-case';

export const TICKET_COMMENT_EVENT_TYPE = 'comment';

export interface AddTicketCommentCommand {
  /** UUID o código interno (`TK-0001`), igual que `GET /tickets/:id`. */
  readonly ticketId: string;
  readonly text: string;
  /** `null` = lo escribe un proceso/integración sin un usuario de Kora detrás. */
  readonly actor: ActorContext | null;
  /** Contexto libre para la bitácora (p. ej. `{ source: 'vakter' }`). */
  readonly metadata?: Record<string, unknown>;
}

/**
 * Agrega un comentario a la bitácora del ticket (`eventType: 'comment'`).
 * No cambia el ticket: la bitácora es de solo apéndice. Lo usan hoy las
 * integraciones (Vakter); no tiene reglas de permisos propias porque quien lo
 * llama ya decidió que el actor puede comentar.
 */
@Injectable()
export class AddTicketCommentUseCase implements UseCase<AddTicketCommentCommand, void, ApplicationError> {
  constructor(
    @Inject(TICKET_REPOSITORY) private readonly tickets: TicketRepository,
    @Inject(TICKET_HISTORY_REPOSITORY) private readonly history: TicketHistoryRepository,
    @Inject(AUDIT_RECORDER) private readonly audit: AuditRecorder,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(command: AddTicketCommentCommand): Promise<Result<void, ApplicationError>> {
    const ticket = isUuid(command.ticketId)
      ? await this.tickets.findById(command.ticketId)
      : await this.tickets.findByLegacyId(command.ticketId);
    if (!ticket || ticket.isDeleted) return err(new TicketNotFoundError(command.ticketId));

    await this.history.append({
      ticketId: ticket.id,
      eventType: TICKET_COMMENT_EVENT_TYPE,
      description: command.text,
      metadata: command.metadata ?? {},
      actorUserId: command.actor?.userId ?? null,
      occurredAt: this.clock.now(),
    });

    await this.audit.record({
      actor: {
        userId: command.actor?.userId ?? null,
        email: command.actor?.email ?? null,
        ipAddress: command.actor?.ipAddress ?? null,
        userAgent: command.actor?.userAgent ?? null,
        requestId: command.actor?.requestId ?? null,
      },
      action: 'update',
      entityType: 'ticket',
      entityId: ticket.id,
      metadata: { event: TICKET_COMMENT_EVENT_TYPE, ...(command.metadata ?? {}) },
    });

    return ok(undefined);
  }
}
