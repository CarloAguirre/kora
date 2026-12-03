import { Module } from '@nestjs/common';
import { ProjectsController } from './presentation/projects.controller';
import { TeamsModule } from '../teams/teams.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProjectTaskReviewNotifier } from './infrastructure/services/project-task-review-notifier';
import { PROJECT_TASK_REVIEW_NOTIFIER } from './application/ports/project-task-review-notifier.port';

import { CreateProjectUseCase } from './application/use-cases/create-project.use-case';
import { UpdateProjectUseCase } from './application/use-cases/update-project.use-case';
import { UpdateProjectExtrasUseCase } from './application/use-cases/update-project-extras.use-case';
import { ListProjectsUseCase } from './application/use-cases/list-projects.use-case';
import { GetProjectUseCase } from './application/use-cases/get-project.use-case';
import { ListProjectPhasesUseCase } from './application/use-cases/list-project-phases.use-case';
import { ChangeProjectStatusUseCase } from './application/use-cases/change-project-status.use-case';
import { SetProjectOvertimeAuthorizationUseCase } from './application/use-cases/set-project-overtime-authorization.use-case';
import { DeleteProjectUseCase } from './application/use-cases/delete-project.use-case';
import { AssignProjectTeamMemberUseCase } from './application/use-cases/assign-project-team-member.use-case';
import { UnassignProjectTeamMemberUseCase } from './application/use-cases/unassign-project-team-member.use-case';
import { UpdateProjectTeamMemberUseCase } from './application/use-cases/update-project-team-member.use-case';
import { AddProjectObservationUseCase } from './application/use-cases/add-project-observation.use-case';
import { UpdateProjectObservationUseCase } from './application/use-cases/update-project-observation.use-case';
import { ResolveProjectObservationUseCase } from './application/use-cases/resolve-project-observation.use-case';
import { DeleteProjectObservationUseCase } from './application/use-cases/delete-project-observation.use-case';
import { ProjectChangeLogRecorder } from './application/services/project-change-log.recorder';
import { CollaboratorProjectActivityService } from './application/services/collaborator-project-activity.service';
import { ForecastSourceSyncService } from './application/services/forecast-source-sync.service';
import { PaymentMilestoneTriggerService } from './application/services/payment-milestone-trigger.service';
import { ProjectProgressRecalculator } from './application/services/project-progress-recalculator';
import { CreateProjectModuleUseCase } from './application/use-cases/create-project-module.use-case';
import { UpdateProjectModuleUseCase } from './application/use-cases/update-project-module.use-case';
import { DeleteProjectModuleUseCase } from './application/use-cases/delete-project-module.use-case';
import { AddProjectModuleDeliveryUseCase } from './application/use-cases/add-project-module-delivery.use-case';
import { UpdateProjectModuleDeliveryUseCase } from './application/use-cases/update-project-module-delivery.use-case';
import { RemoveProjectModuleDeliveryUseCase } from './application/use-cases/remove-project-module-delivery.use-case';
import { CreateProjectModuleSegmentUseCase } from './application/use-cases/create-project-module-segment.use-case';
import { UpdateProjectModuleSegmentUseCase } from './application/use-cases/update-project-module-segment.use-case';
import { DeleteProjectModuleSegmentUseCase } from './application/use-cases/delete-project-module-segment.use-case';
import { CreateProjectModuleTaskUseCase } from './application/use-cases/create-project-module-task.use-case';
import { UpdateProjectModuleTaskUseCase } from './application/use-cases/update-project-module-task.use-case';
import { DeleteProjectModuleTaskUseCase } from './application/use-cases/delete-project-module-task.use-case';
import { ProjectRoadmapReferenceExclusionsService } from './application/services/project-roadmap-reference-exclusions.service';
import { ROADMAP_REFERENCE_EXCLUSION_STORE } from './application/ports/roadmap-reference-exclusion-store.port';
import { DrizzleRoadmapReferenceExclusionStore } from './infrastructure/persistence/drizzle-roadmap-reference-exclusion.store';
import { APPROVED_PROJECT_CALENDAR } from './application/ports/approved-project-calendar.port';
import { DrizzleApprovedProjectCalendar } from './infrastructure/persistence/drizzle-approved-project-calendar';
import { CreateProjectPaymentMilestoneUseCase } from './application/use-cases/create-project-payment-milestone.use-case';
import { UpdateProjectPaymentMilestoneUseCase } from './application/use-cases/update-project-payment-milestone.use-case';
import { DeleteProjectPaymentMilestoneUseCase } from './application/use-cases/delete-project-payment-milestone.use-case';
import { IssueProjectPaymentMilestoneInvoiceUseCase } from './application/use-cases/issue-project-payment-milestone-invoice.use-case';
import { AttachProjectInvoiceDocumentUseCase, GetProjectInvoiceDocumentUseCase } from './application/use-cases/project-invoice-document.use-cases';
import { ProjectInvoiceDocumentsController } from './presentation/project-invoice-documents.controller';
import { ProjectPaymentReceiptsController } from './presentation/project-payment-receipts.controller';
import { AttachProjectPaymentReceiptUseCase, GetProjectPaymentReceiptUseCase } from './application/use-cases/project-payment-receipt.use-cases';
import { MarkProjectPaymentMilestonePaidUseCase } from './application/use-cases/mark-project-payment-milestone-paid.use-case';
import { VoidProjectPaymentMilestoneInvoiceUseCase } from './application/use-cases/void-project-payment-milestone-invoice.use-case';
import { GetProjectBillingSettingsUseCase } from './application/use-cases/get-project-billing-settings.use-case';
import { UpdateProjectBillingSettingsUseCase } from './application/use-cases/update-project-billing-settings.use-case';
import { ResolveProjectManagementApprovalUseCase } from './application/use-cases/resolve-project-management-approval.use-case';
import { CorrectProjectHito0DateUseCase } from './application/use-cases/correct-project-hito0-date.use-case';

import { PROJECT_REPOSITORY } from './domain/repositories/project.repository';
import { PROJECT_TEAM_REPOSITORY } from './domain/repositories/project-team.repository';
import { PROJECT_TEAM_MEMBER_REPOSITORY } from './domain/repositories/project-team-member.repository';
import { PROJECT_OBSERVATION_REPOSITORY } from './domain/repositories/project-observation.repository';
import { PROJECT_MODULE_REPOSITORY } from './domain/repositories/project-module.repository';
import { PROJECT_PAYMENT_MILESTONE_REPOSITORY } from './domain/repositories/project-payment-milestone.repository';
import { PROJECT_BILLING_SETTINGS_REPOSITORY } from './domain/repositories/project-billing-settings.repository';
import { PROJECT_USER_READER } from './application/ports/project-user-reader.port';
import { PROJECT_CLIENT_READER } from './application/ports/project-client-reader.port';
import { PROJECT_CONTACT_READER } from './application/ports/project-contact-reader.port';
import { PROJECT_HOUR_ENTRY_READER } from './application/ports/project-hour-entry-reader.port';
import { PROJECT_ACTIVITY_READER } from './application/ports/project-activity-reader.port';
import { PROJECT_TEAM_MEMBER_VALIDATOR } from './application/ports/project-team-member-validator.port';
import { FORECAST_SOURCE_STORE } from './application/ports/forecast-source-store.port';

import { DrizzleProjectRepository } from './infrastructure/persistence/drizzle-project.repository';
import { DrizzleProjectTeamRepository } from './infrastructure/persistence/drizzle-project-team.repository';
import { DrizzleProjectTeamMemberRepository } from './infrastructure/persistence/drizzle-project-team-member.repository';
import { DrizzleProjectObservationRepository } from './infrastructure/persistence/drizzle-project-observation.repository';
import { DrizzleProjectModuleRepository } from './infrastructure/persistence/drizzle-project-module.repository';
import { DrizzleProjectPaymentMilestoneRepository } from './infrastructure/persistence/drizzle-project-payment-milestone.repository';
import { DrizzleProjectBillingSettingsRepository } from './infrastructure/persistence/drizzle-project-billing-settings.repository';
import { DrizzleProjectUserReader } from './infrastructure/services/drizzle-project-user-reader';
import { DrizzleProjectClientReader } from './infrastructure/services/drizzle-project-client-reader';
import { DrizzleProjectContactReader } from './infrastructure/services/drizzle-project-contact-reader';
import { DrizzleProjectHourEntryReader } from './infrastructure/services/drizzle-project-hour-entry-reader';
import { DrizzleProjectActivityReader } from './infrastructure/services/drizzle-project-activity-reader';
import { DrizzleProjectTeamMemberValidator } from './infrastructure/services/drizzle-project-team-member-validator';
import { DrizzleForecastSourceStore } from './infrastructure/services/drizzle-forecast-source-store';
import { SUPPORT_CONTRACT_STATUS_READER } from './application/ports/support-contract-status-reader.port';
import { DrizzleSupportContractStatusReader } from './infrastructure/services/drizzle-support-contract-status-reader';

/**
 * Composición del módulo de proyectos.
 *
 * Exporta `PROJECT_REPOSITORY`: los módulos de clientes (cascada de
 * desactivación) e identidad (perfil de líder) lo consumirán para reemplazar
 * sus adaptadores nulos, cerrando los dos cabos que quedaron pendientes desde
 * M1 y desde el módulo de usuario original.
 */
@Module({
  imports: [TeamsModule, NotificationsModule],
  controllers: [ProjectsController, ProjectInvoiceDocumentsController, ProjectPaymentReceiptsController],
  providers: [
    CreateProjectUseCase,
    UpdateProjectUseCase,
    UpdateProjectExtrasUseCase,
    ListProjectsUseCase,
    GetProjectUseCase,
    ListProjectPhasesUseCase,
    ChangeProjectStatusUseCase,
    SetProjectOvertimeAuthorizationUseCase,
    DeleteProjectUseCase,
    AssignProjectTeamMemberUseCase,
    UnassignProjectTeamMemberUseCase,
    UpdateProjectTeamMemberUseCase,
    AddProjectObservationUseCase,
    UpdateProjectObservationUseCase,
    ResolveProjectObservationUseCase,
    DeleteProjectObservationUseCase,
    ProjectChangeLogRecorder,
    CollaboratorProjectActivityService,
    ForecastSourceSyncService,
    PaymentMilestoneTriggerService,
    ProjectProgressRecalculator,
    CreateProjectModuleUseCase,
    UpdateProjectModuleUseCase,
    DeleteProjectModuleUseCase,
    AddProjectModuleDeliveryUseCase,
    UpdateProjectModuleDeliveryUseCase,
    RemoveProjectModuleDeliveryUseCase,
    CreateProjectModuleSegmentUseCase,
    UpdateProjectModuleSegmentUseCase,
    DeleteProjectModuleSegmentUseCase,
    CreateProjectModuleTaskUseCase,
    UpdateProjectModuleTaskUseCase,
    { provide: PROJECT_TASK_REVIEW_NOTIFIER, useClass: ProjectTaskReviewNotifier },
    DeleteProjectModuleTaskUseCase,
    ProjectRoadmapReferenceExclusionsService,
    { provide: ROADMAP_REFERENCE_EXCLUSION_STORE, useClass: DrizzleRoadmapReferenceExclusionStore },
    { provide: APPROVED_PROJECT_CALENDAR, useClass: DrizzleApprovedProjectCalendar },
    CreateProjectPaymentMilestoneUseCase,
    UpdateProjectPaymentMilestoneUseCase,
    DeleteProjectPaymentMilestoneUseCase,
    IssueProjectPaymentMilestoneInvoiceUseCase,
    AttachProjectInvoiceDocumentUseCase,
    GetProjectInvoiceDocumentUseCase,
    AttachProjectPaymentReceiptUseCase,
    GetProjectPaymentReceiptUseCase,
    MarkProjectPaymentMilestonePaidUseCase,
    VoidProjectPaymentMilestoneInvoiceUseCase,
    GetProjectBillingSettingsUseCase,
    UpdateProjectBillingSettingsUseCase,
    ResolveProjectManagementApprovalUseCase,
    CorrectProjectHito0DateUseCase,

    { provide: PROJECT_REPOSITORY, useClass: DrizzleProjectRepository },
    { provide: PROJECT_TEAM_REPOSITORY, useClass: DrizzleProjectTeamRepository },
    { provide: PROJECT_TEAM_MEMBER_REPOSITORY, useClass: DrizzleProjectTeamMemberRepository },
    { provide: PROJECT_OBSERVATION_REPOSITORY, useClass: DrizzleProjectObservationRepository },
    { provide: PROJECT_MODULE_REPOSITORY, useClass: DrizzleProjectModuleRepository },
    { provide: PROJECT_PAYMENT_MILESTONE_REPOSITORY, useClass: DrizzleProjectPaymentMilestoneRepository },
    { provide: PROJECT_BILLING_SETTINGS_REPOSITORY, useClass: DrizzleProjectBillingSettingsRepository },
    { provide: PROJECT_USER_READER, useClass: DrizzleProjectUserReader },
    { provide: PROJECT_CLIENT_READER, useClass: DrizzleProjectClientReader },
    { provide: PROJECT_CONTACT_READER, useClass: DrizzleProjectContactReader },
    { provide: PROJECT_HOUR_ENTRY_READER, useClass: DrizzleProjectHourEntryReader },
    { provide: PROJECT_ACTIVITY_READER, useClass: DrizzleProjectActivityReader },
    { provide: PROJECT_TEAM_MEMBER_VALIDATOR, useClass: DrizzleProjectTeamMemberValidator },
    { provide: FORECAST_SOURCE_STORE, useClass: DrizzleForecastSourceStore },
    { provide: SUPPORT_CONTRACT_STATUS_READER, useClass: DrizzleSupportContractStatusReader },
  ],
  exports: [
    PROJECT_REPOSITORY,
    APPROVED_PROJECT_CALENDAR,
    GetProjectUseCase,
    PROJECT_MODULE_REPOSITORY,
    PROJECT_TEAM_MEMBER_REPOSITORY,
    PROJECT_TEAM_REPOSITORY,
    PROJECT_PAYMENT_MILESTONE_REPOSITORY,
    ForecastSourceSyncService,
    PaymentMilestoneTriggerService,
  ],
})
export class ProjectsModule {}
