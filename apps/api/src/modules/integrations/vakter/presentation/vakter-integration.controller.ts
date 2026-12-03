import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import {
  addVakterTicketCommentSchema,
  createVakterTicketSchema,
  lookupVakterTicketsSchema,
  vakterClientParamsSchema,
  vakterTicketCodeParamsSchema,
  vakterTicketIdParamsSchema,
  vakterUserByEmailQuerySchema,
  type AddVakterTicketCommentInput,
  type CreateVakterTicketInput,
  type LookupVakterTicketsInput,
  type VakterClient,
  type VakterClientParams,
  type VakterContract,
  type VakterProject,
  type VakterTicket,
  type VakterTicketCodeParams,
  type VakterTicketIdParams,
  type VakterUser,
  type VakterUserByEmailQuery,
} from '@kora/contracts';
import { Public } from '../../../../shared/presentation/decorators/public.decorator';
import { ZodValidationPipe } from '../../../../shared/presentation/pipes/zod-validation.pipe';
import { unwrapOrThrow } from '../../../../shared/presentation/unwrap-result';
import { ListVakterClientsUseCase } from '../application/use-cases/list-vakter-clients.use-case';
import { ListVakterDevelopmentProjectsUseCase } from '../application/use-cases/list-vakter-development-projects.use-case';
import { ListVakterContractsUseCase } from '../application/use-cases/list-vakter-contracts.use-case';
import { FindVakterUserByEmailUseCase } from '../application/use-cases/find-vakter-user-by-email.use-case';
import { CreateVakterTicketUseCase } from '../application/use-cases/create-vakter-ticket.use-case';
import { FindVakterTicketByCodeUseCase } from '../application/use-cases/find-vakter-ticket-by-code.use-case';
import { LookupVakterTicketsUseCase } from '../application/use-cases/lookup-vakter-tickets.use-case';
import { AddVakterTicketCommentUseCase } from '../application/use-cases/add-vakter-ticket-comment.use-case';
import { VakterApiKeyGuard } from './vakter-api-key.guard';

/**
 * Integración servidor a servidor con Vakter (monitoreo de robots RPA). Sin
 * sesión (`@Public()` salta el JWT) pero con API key propia en `X-Api-Key`
 * (ver `VakterApiKeyGuard`). Contrato documentado en
 * docs/API-INTEGRACION-VAKTER.md; las formas calzan con `HttpCoraGateway` de
 * Vakter.
 */
@Controller('integrations/vakter')
@Public()
@UseGuards(VakterApiKeyGuard)
export class VakterIntegrationController {
  constructor(
    private readonly listClients: ListVakterClientsUseCase,
    private readonly listDevelopmentProjects: ListVakterDevelopmentProjectsUseCase,
    private readonly listContracts: ListVakterContractsUseCase,
    private readonly findUserByEmail: FindVakterUserByEmailUseCase,
    private readonly createTicket: CreateVakterTicketUseCase,
    private readonly findTicketByCode: FindVakterTicketByCodeUseCase,
    private readonly lookupTickets: LookupVakterTicketsUseCase,
    private readonly addComment: AddVakterTicketCommentUseCase,
  ) {}

  @Get('clients')
  async clients(): Promise<VakterClient[]> {
    return unwrapOrThrow(await this.listClients.execute());
  }

  @Get('clients/:clientId/projects')
  async projects(
    @Param(new ZodValidationPipe(vakterClientParamsSchema)) params: VakterClientParams,
  ): Promise<VakterProject[]> {
    return unwrapOrThrow(await this.listDevelopmentProjects.execute({ clientId: params.clientId }));
  }

  @Get('clients/:clientId/contracts')
  async contracts(
    @Param(new ZodValidationPipe(vakterClientParamsSchema)) params: VakterClientParams,
  ): Promise<VakterContract[]> {
    return unwrapOrThrow(await this.listContracts.execute({ clientId: params.clientId }));
  }

  @Get('users/by-email')
  async userByEmail(
    @Query(new ZodValidationPipe(vakterUserByEmailQuerySchema)) query: VakterUserByEmailQuery,
  ): Promise<VakterUser> {
    return unwrapOrThrow(await this.findUserByEmail.execute({ email: query.email }));
  }

  @Post('tickets')
  @HttpCode(HttpStatus.CREATED)
  async create(@Body(new ZodValidationPipe(createVakterTicketSchema)) body: CreateVakterTicketInput): Promise<VakterTicket> {
    return unwrapOrThrow(await this.createTicket.execute({ data: body }));
  }

  /** Debe declararse antes de cualquier ruta `tickets/:id` con GET. */
  @Get('tickets/by-code/:code')
  async byCode(
    @Param(new ZodValidationPipe(vakterTicketCodeParamsSchema)) params: VakterTicketCodeParams,
  ): Promise<VakterTicket> {
    return unwrapOrThrow(await this.findTicketByCode.execute({ code: params.code }));
  }

  /** POST y no GET: Vakter manda hasta 200 ids y no caben en una URL. */
  @Post('tickets/lookup')
  @HttpCode(HttpStatus.OK)
  async lookup(@Body(new ZodValidationPipe(lookupVakterTicketsSchema)) body: LookupVakterTicketsInput): Promise<VakterTicket[]> {
    return unwrapOrThrow(await this.lookupTickets.execute({ ids: body.ids }));
  }

  @Post('tickets/:id/comments')
  @HttpCode(HttpStatus.NO_CONTENT)
  async comment(
    @Param(new ZodValidationPipe(vakterTicketIdParamsSchema)) params: VakterTicketIdParams,
    @Body(new ZodValidationPipe(addVakterTicketCommentSchema)) body: AddVakterTicketCommentInput,
  ): Promise<void> {
    unwrapOrThrow(
      await this.addComment.execute({ ticketId: params.id, text: body.text, authorEmail: body.authorEmail }),
    );
  }
}
