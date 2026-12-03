import { Injectable } from '@nestjs/common';
import type { ApplicationError, Result } from '@kora/core';
import { CreateTicketUseCase } from '../../../tickets/application/use-cases/create-ticket.use-case';
import { AddTicketCommentUseCase } from '../../../tickets/application/use-cases/add-ticket-comment.use-case';
import type {
  VakterAddTicketCommentCommand,
  VakterCreateTicketCommand,
  VakterTicketWriter,
} from '../application/ports/vakter-ticket-writer.port';

/** Adaptador sobre los casos de uso que exporta `TicketsModule`. */
@Injectable()
export class TicketsModuleVakterTicketWriter implements VakterTicketWriter {
  constructor(
    private readonly createTicket: CreateTicketUseCase,
    private readonly addTicketComment: AddTicketCommentUseCase,
  ) {}

  create(command: VakterCreateTicketCommand): Promise<Result<{ id: string }, ApplicationError>> {
    return this.createTicket.execute(command);
  }

  addComment(command: VakterAddTicketCommentCommand): Promise<Result<void, ApplicationError>> {
    return this.addTicketComment.execute(command);
  }
}
