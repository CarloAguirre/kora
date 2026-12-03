import type { ApplicationError, Result } from '@kora/core';
import type { CreateTicketInput, RoleCode } from '@kora/contracts';
import type { ActorContext } from '../../../../../shared/application/use-case';

export interface VakterCreateTicketCommand {
  readonly data: CreateTicketInput;
  readonly actor: ActorContext;
  readonly actorRole: RoleCode;
}

export interface VakterAddTicketCommentCommand {
  /** UUID o código interno (`TK-0001`). */
  readonly ticketId: string;
  readonly text: string;
  readonly actor: ActorContext | null;
  readonly metadata?: Record<string, unknown>;
}

/**
 * Escrituras sobre tickets que hace la integración. El adaptador delega en los
 * casos de uso de `TicketsModule` (mismas reglas, bitácora y auditoría que la
 * web): la integración no reimplementa ninguna regla de tickets.
 */
export interface VakterTicketWriter {
  create(command: VakterCreateTicketCommand): Promise<Result<{ id: string }, ApplicationError>>;
  addComment(command: VakterAddTicketCommentCommand): Promise<Result<void, ApplicationError>>;
}

export const VAKTER_TICKET_WRITER = Symbol('VakterTicketWriter');
