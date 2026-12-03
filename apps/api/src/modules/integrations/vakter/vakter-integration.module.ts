import { Module } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { TicketsModule } from '../../tickets/tickets.module';
import { UsersModule } from '../../users/users.module';

import { ListVakterClientsUseCase } from './application/use-cases/list-vakter-clients.use-case';
import { ListVakterDevelopmentProjectsUseCase } from './application/use-cases/list-vakter-development-projects.use-case';
import { ListVakterContractsUseCase } from './application/use-cases/list-vakter-contracts.use-case';
import { FindVakterUserByEmailUseCase } from './application/use-cases/find-vakter-user-by-email.use-case';
import { CreateVakterTicketUseCase } from './application/use-cases/create-vakter-ticket.use-case';
import { FindVakterTicketByCodeUseCase } from './application/use-cases/find-vakter-ticket-by-code.use-case';
import { LookupVakterTicketsUseCase } from './application/use-cases/lookup-vakter-tickets.use-case';
import { AddVakterTicketCommentUseCase } from './application/use-cases/add-vakter-ticket-comment.use-case';

import { VAKTER_CATALOG_READER } from './application/ports/vakter-catalog-reader.port';
import { VAKTER_TICKET_READER } from './application/ports/vakter-ticket-reader.port';
import { VAKTER_USER_DIRECTORY } from './application/ports/vakter-user-directory.port';
import { VAKTER_TICKET_WRITER } from './application/ports/vakter-ticket-writer.port';
import {
  VAKTER_INTEGRATION_SETTINGS,
  type VakterIntegrationSettings,
} from './application/ports/vakter-integration-settings.port';

import { DrizzleVakterCatalogReader } from './infrastructure/drizzle-vakter-catalog.reader';
import { DrizzleVakterTicketReader } from './infrastructure/drizzle-vakter-ticket.reader';
import { UsersModuleVakterUserDirectory } from './infrastructure/users-module-vakter-user-directory';
import { TicketsModuleVakterTicketWriter } from './infrastructure/tickets-module-vakter-ticket-writer';

import { VakterApiKeyGuard } from './presentation/vakter-api-key.guard';
import { VakterIntegrationController } from './presentation/vakter-integration.controller';

/**
 * Integración con Vakter (monitoreo de robots RPA de Kabeli): catálogo de
 * clientes/proyectos/contratos y creación, vínculo, lectura y comentarios de
 * tickets. Las escrituras pasan por los casos de uso de `TicketsModule` —
 * mismas reglas, bitácora y auditoría que la web —; este módulo solo traduce
 * el contrato de Vakter y resuelve en nombre de quién se actúa.
 */
@Module({
  imports: [TicketsModule, UsersModule],
  controllers: [VakterIntegrationController],
  providers: [
    ListVakterClientsUseCase,
    ListVakterDevelopmentProjectsUseCase,
    ListVakterContractsUseCase,
    FindVakterUserByEmailUseCase,
    CreateVakterTicketUseCase,
    FindVakterTicketByCodeUseCase,
    LookupVakterTicketsUseCase,
    AddVakterTicketCommentUseCase,
    VakterApiKeyGuard,

    { provide: VAKTER_CATALOG_READER, useClass: DrizzleVakterCatalogReader },
    { provide: VAKTER_TICKET_READER, useClass: DrizzleVakterTicketReader },
    { provide: VAKTER_USER_DIRECTORY, useClass: UsersModuleVakterUserDirectory },
    { provide: VAKTER_TICKET_WRITER, useClass: TicketsModuleVakterTicketWriter },
    {
      provide: VAKTER_INTEGRATION_SETTINGS,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService): VakterIntegrationSettings => ({ webAppUrl: config.mail.webAppUrl || null }),
    },
  ],
})
export class VakterIntegrationModule {}
