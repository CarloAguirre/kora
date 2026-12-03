import { Inject, Injectable } from '@nestjs/common';
import { type ApplicationError, type Result } from '@kora/core';
import type { ActorContext, UseCase } from '../../../../../shared/application/use-case';
import { VAKTER_TICKET_WRITER, type VakterTicketWriter } from '../ports/vakter-ticket-writer.port';
import { VAKTER_USER_DIRECTORY, type VakterUserDirectory } from '../ports/vakter-user-directory.port';

export const VAKTER_COMMENT_PREFIX = 'Desde Vakter: ';

export interface AddVakterTicketCommentCommand {
  readonly ticketId: string;
  readonly text: string;
  readonly authorEmail: string | null;
}

/**
 * `POST /integrations/vakter/tickets/:id/comments` — deja una nota en la
 * bitácora del ticket (p. ej. «el robot volvió a funcionar»). El autor es el
 * usuario de Kora de `authorEmail` si existe y está vigente; si no (o si
 * Vakter no lo manda), queda sin autor, como un evento del sistema. El
 * prefijo «Desde Vakter:» deja claro el origen en ambos casos.
 */
@Injectable()
export class AddVakterTicketCommentUseCase implements UseCase<AddVakterTicketCommentCommand, void, ApplicationError> {
  constructor(
    @Inject(VAKTER_TICKET_WRITER) private readonly ticketWriter: VakterTicketWriter,
    @Inject(VAKTER_USER_DIRECTORY) private readonly users: VakterUserDirectory,
  ) {}

  async execute(command: AddVakterTicketCommentCommand): Promise<Result<void, ApplicationError>> {
    const author = command.authorEmail ? await this.users.findByEmail(command.authorEmail) : null;
    const actor: ActorContext | null =
      author && author.status !== 'disabled' ? { userId: author.id, email: author.email } : null;

    return this.ticketWriter.addComment({
      ticketId: command.ticketId,
      text: `${VAKTER_COMMENT_PREFIX}${command.text.trim()}`,
      actor,
      metadata: { source: 'vakter', ...(command.authorEmail ? { authorEmail: command.authorEmail } : {}) },
    });
  }
}
