import { Inject, Injectable } from '@nestjs/common';
import { err, ok, type ApplicationError, type Result } from '@kora/core';
import { isTicketAssignableRole, type CreateVakterTicketInput, type VakterTicket } from '@kora/contracts';
import type { UseCase } from '../../../../../shared/application/use-case';
import {
  VakterContractNotEligibleError,
  VakterDevelopmentProjectNotEligibleError,
  VakterTicketNotFoundError,
  VakterUserCannotCreateTicketsError,
  VakterUserNotFoundError,
} from '../../domain/errors/vakter-integration.errors';
import { toVakterTicket } from '../mappers/vakter-ticket.mapper';
import { VAKTER_CATALOG_READER, type VakterCatalogReader } from '../ports/vakter-catalog-reader.port';
import { VAKTER_INTEGRATION_SETTINGS, type VakterIntegrationSettings } from '../ports/vakter-integration-settings.port';
import { VAKTER_TICKET_READER, type VakterTicketReader } from '../ports/vakter-ticket-reader.port';
import { VAKTER_TICKET_WRITER, type VakterTicketWriter } from '../ports/vakter-ticket-writer.port';
import { VAKTER_USER_DIRECTORY, type VakterUserDirectory, type VakterUserRecord } from '../ports/vakter-user-directory.port';

export const VAKTER_TICKET_DESCRIPTION_PREFIX = 'Creado desde Vakter.';
/** Mismo tope que `createTicketSchema.description`: el formulario de edición de la web no aceptaría más. */
export const KORA_TICKET_DESCRIPTION_MAX_LENGTH = 400;

export interface CreateVakterTicketCommand {
  readonly data: CreateVakterTicketInput;
}

/**
 * Descripción del ticket: siempre parte con «Creado desde Vakter.» para que
 * soporte sepa de dónde vino, y se recorta al tope de Kora — Vakter manda el
 * mensaje de error del robot, que puede ser largo.
 */
export function buildVakterTicketDescription(description: string): string {
  const body = description.trim();
  const full = body ? `${VAKTER_TICKET_DESCRIPTION_PREFIX}\n${body}` : VAKTER_TICKET_DESCRIPTION_PREFIX;
  if (full.length <= KORA_TICKET_DESCRIPTION_MAX_LENGTH) return full;
  return `${full.slice(0, KORA_TICKET_DESCRIPTION_MAX_LENGTH - 1).trimEnd()}…`;
}

const canAttendTickets = (user: VakterUserRecord | null): user is VakterUserRecord =>
  user !== null && user.status !== 'disabled' && isTicketAssignableRole(user.role);

/**
 * `POST /integrations/vakter/tickets` — crea un incidente en Kora desde un
 * incidente de Vakter. No duplica reglas: delega (vía `VakterTicketWriter`) en `CreateTicketUseCase`
 * actuando como el usuario de Kora de `requestedByEmail` (con su rol, así que
 * a un colaborador le aplica el mismo gate de plan de soporte que en la web).
 *
 * Responsable: quien lo crea, si atiende tickets (líder o colaborador
 * vigente); si no, el líder de soporte del contrato; si tampoco puede, queda
 * sin responsable para que soporte lo asigne.
 */
@Injectable()
export class CreateVakterTicketUseCase implements UseCase<CreateVakterTicketCommand, VakterTicket, ApplicationError> {
  constructor(
    @Inject(VAKTER_TICKET_WRITER) private readonly ticketWriter: VakterTicketWriter,
    @Inject(VAKTER_USER_DIRECTORY) private readonly users: VakterUserDirectory,
    @Inject(VAKTER_CATALOG_READER) private readonly catalog: VakterCatalogReader,
    @Inject(VAKTER_TICKET_READER) private readonly tickets: VakterTicketReader,
    @Inject(VAKTER_INTEGRATION_SETTINGS) private readonly settings: VakterIntegrationSettings,
  ) {}

  async execute(command: CreateVakterTicketCommand): Promise<Result<VakterTicket, ApplicationError>> {
    const { data } = command;

    const requester = await this.users.findByEmail(data.requestedByEmail);
    if (!requester) return err(new VakterUserNotFoundError(data.requestedByEmail));
    if (requester.status === 'disabled' || !requester.permissions.includes('tickets:create')) {
      return err(new VakterUserCannotCreateTicketsError(data.requestedByEmail));
    }

    const contract = await this.catalog.findProject(data.contractId);
    if (!contract || contract.type !== 'support' || contract.clientId !== data.clientId) {
      return err(new VakterContractNotEligibleError());
    }

    if (data.developmentProjectId) {
      const developmentProject = await this.catalog.findProject(data.developmentProjectId);
      // Si no existe, `CreateTicketUseCase` responde su propio 404; aquí solo se cuida que sea del mismo cliente.
      if (developmentProject && developmentProject.clientId !== data.clientId) {
        return err(new VakterDevelopmentProjectNotEligibleError());
      }
    }

    const created = await this.ticketWriter.create({
      data: {
        title: data.title,
        clientId: data.clientId,
        projectId: data.contractId,
        developmentProjectId: data.developmentProjectId,
        serviceType: 'incident',
        description: buildVakterTicketDescription(data.description),
        priority: data.priority,
        assigneeUserId: await this.resolveAssignee(requester, contract.leaderUserId),
        estimatedHours: data.estimatedHours,
      },
      actor: { userId: requester.id, email: requester.email },
      actorRole: requester.role,
    });
    if (created.isErr()) return err(created.error);

    const [row] = await this.tickets.findByIds([created.value.id]);
    if (!row) return err(new VakterTicketNotFoundError(created.value.id));
    return ok(toVakterTicket(row, this.settings.webAppUrl));
  }

  private async resolveAssignee(requester: VakterUserRecord, supportLeaderUserId: string | null): Promise<string | null> {
    if (canAttendTickets(requester)) return requester.id;
    if (!supportLeaderUserId) return null;
    const leader = await this.users.findById(supportLeaderUserId);
    return canAttendTickets(leader) ? leader.id : null;
  }
}
