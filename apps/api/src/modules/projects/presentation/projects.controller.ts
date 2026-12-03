import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import {
  addProjectModuleDeliverySchema,
  addProjectObservationSchema,
  assignProjectTeamMemberSchema,
  changeProjectStatusSchema,
  correctProjectHito0DateSchema,
  createProjectModuleSchema,
  createProjectModuleSegmentSchema,
  createProjectModuleTaskSchema,
  excludeRoadmapReferenceSchema,
  createProjectPaymentMilestoneSchema,
  createProjectSchema,
  issueProjectPaymentMilestoneInvoiceSchema,
  listProjectsQuerySchema,
  markProjectPaymentMilestonePaidSchema,
  resolveProjectObservationSchema,
  setProjectOvertimeAuthorizationSchema,
  updateProjectBillingSettingsSchema,
  updateProjectModuleDeliverySchema,
  updateProjectExtrasSchema,
  updateProjectModuleSchema,
  updateProjectModuleSegmentSchema,
  updateProjectModuleTaskSchema,
  updateProjectObservationSchema,
  updateProjectPaymentMilestoneSchema,
  updateProjectSchema,
  updateProjectTeamMemberSchema,
  type AddProjectModuleDeliveryInput,
  type AddProjectObservationInput,
  type AssignProjectTeamMemberInput,
  type ChangeProjectStatusInput,
  type CorrectProjectHito0DateInput,
  type CreateProjectInput,
  type CreateProjectModuleInput,
  type CreateProjectModuleSegmentInput,
  type CreateProjectModuleTaskInput,
  type ExcludeRoadmapReferenceInput,
  type RoadmapReferenceExclusion,
  type CreateProjectPaymentMilestoneInput,
  type IssueProjectPaymentMilestoneInvoiceInput,
  type ListProjectsQuery,
  type ListProjectsResponse,
  type MarkProjectPaymentMilestonePaidInput,
  type ProjectBillingSettings,
  type ProjectDetail,
  type ProjectSummary,
  type CollaboratorProjectSummary,
  type CollaboratorProjectDetail,
  type ProjectPhaseOption,
  type ResolveProjectObservationInput,
  type SetProjectOvertimeAuthorizationInput,
  type UpdateProjectBillingSettingsInput,
  type UpdateProjectExtrasInput,
  type UpdateProjectInput,
  type UpdateProjectModuleDeliveryInput,
  type UpdateProjectModuleInput,
  type UpdateProjectModuleSegmentInput,
  type UpdateProjectModuleTaskInput,
  type UpdateProjectObservationInput,
  type UpdateProjectPaymentMilestoneInput,
  type UpdateProjectTeamMemberInput,
} from '@kora/contracts';
import { ZodValidationPipe } from '../../../shared/presentation/pipes/zod-validation.pipe';
import { RequireAnyPermission, RequirePermissions } from '../../../shared/presentation/decorators/require-permissions.decorator';
import { CurrentUser, type RequestUser } from '../../../shared/presentation/decorators/current-user.decorator';
import type { ActorContext } from '../../../shared/application/use-case';
import { unwrapOrThrow } from '../../../shared/presentation/unwrap-result';
import { CreateProjectUseCase } from '../application/use-cases/create-project.use-case';
import { UpdateProjectUseCase } from '../application/use-cases/update-project.use-case';
import { UpdateProjectExtrasUseCase } from '../application/use-cases/update-project-extras.use-case';
import { ListProjectsUseCase } from '../application/use-cases/list-projects.use-case';
import { GetProjectUseCase } from '../application/use-cases/get-project.use-case';
import { ListProjectPhasesUseCase } from '../application/use-cases/list-project-phases.use-case';
import { CollaboratorProjectActivityService } from '../application/services/collaborator-project-activity.service';
import { ChangeProjectStatusUseCase } from '../application/use-cases/change-project-status.use-case';
import { SetProjectOvertimeAuthorizationUseCase } from '../application/use-cases/set-project-overtime-authorization.use-case';
import { DeleteProjectUseCase } from '../application/use-cases/delete-project.use-case';
import { AssignProjectTeamMemberUseCase } from '../application/use-cases/assign-project-team-member.use-case';
import { UnassignProjectTeamMemberUseCase } from '../application/use-cases/unassign-project-team-member.use-case';
import { UpdateProjectTeamMemberUseCase } from '../application/use-cases/update-project-team-member.use-case';
import { AddProjectObservationUseCase } from '../application/use-cases/add-project-observation.use-case';
import { UpdateProjectObservationUseCase } from '../application/use-cases/update-project-observation.use-case';
import { ResolveProjectObservationUseCase } from '../application/use-cases/resolve-project-observation.use-case';
import { DeleteProjectObservationUseCase } from '../application/use-cases/delete-project-observation.use-case';
import { CreateProjectModuleUseCase } from '../application/use-cases/create-project-module.use-case';
import { UpdateProjectModuleUseCase } from '../application/use-cases/update-project-module.use-case';
import { DeleteProjectModuleUseCase } from '../application/use-cases/delete-project-module.use-case';
import { AddProjectModuleDeliveryUseCase } from '../application/use-cases/add-project-module-delivery.use-case';
import { UpdateProjectModuleDeliveryUseCase } from '../application/use-cases/update-project-module-delivery.use-case';
import { RemoveProjectModuleDeliveryUseCase } from '../application/use-cases/remove-project-module-delivery.use-case';
import { CreateProjectModuleSegmentUseCase } from '../application/use-cases/create-project-module-segment.use-case';
import { UpdateProjectModuleSegmentUseCase } from '../application/use-cases/update-project-module-segment.use-case';
import { DeleteProjectModuleSegmentUseCase } from '../application/use-cases/delete-project-module-segment.use-case';
import { CreateProjectModuleTaskUseCase } from '../application/use-cases/create-project-module-task.use-case';
import { UpdateProjectModuleTaskUseCase } from '../application/use-cases/update-project-module-task.use-case';
import { DeleteProjectModuleTaskUseCase } from '../application/use-cases/delete-project-module-task.use-case';
import { ProjectRoadmapReferenceExclusionsService } from '../application/services/project-roadmap-reference-exclusions.service';
import { CreateProjectPaymentMilestoneUseCase } from '../application/use-cases/create-project-payment-milestone.use-case';
import { UpdateProjectPaymentMilestoneUseCase } from '../application/use-cases/update-project-payment-milestone.use-case';
import { DeleteProjectPaymentMilestoneUseCase } from '../application/use-cases/delete-project-payment-milestone.use-case';
import { IssueProjectPaymentMilestoneInvoiceUseCase } from '../application/use-cases/issue-project-payment-milestone-invoice.use-case';
import { MarkProjectPaymentMilestonePaidUseCase } from '../application/use-cases/mark-project-payment-milestone-paid.use-case';
import { VoidProjectPaymentMilestoneInvoiceUseCase } from '../application/use-cases/void-project-payment-milestone-invoice.use-case';
import { GetProjectBillingSettingsUseCase } from '../application/use-cases/get-project-billing-settings.use-case';
import { UpdateProjectBillingSettingsUseCase } from '../application/use-cases/update-project-billing-settings.use-case';
import { ResolveProjectManagementApprovalUseCase } from '../application/use-cases/resolve-project-management-approval.use-case';
import { CorrectProjectHito0DateUseCase } from '../application/use-cases/correct-project-hito0-date.use-case';


function toCollaboratorSummary(
  project: Pick<ProjectSummary, 'id' | 'name' | 'slug' | 'type' | 'status' | 'phase'
    | 'client' | 'leader' | 'startDate' | 'endDate' | 'progress'>,
  weekHours = 0,
): CollaboratorProjectSummary {
  return {
    id: project.id, name: project.name, slug: project.slug, type: project.type,
    status: project.status, phase: project.phase, client: project.client, leader: project.leader,
    startDate: project.startDate, endDate: project.endDate, progress: project.progress, weekHours,
  };
}

@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly createProject: CreateProjectUseCase,
    private readonly updateProject: UpdateProjectUseCase,
    private readonly updateProjectExtras: UpdateProjectExtrasUseCase,
    private readonly listProjects: ListProjectsUseCase,
    private readonly getProject: GetProjectUseCase,
    private readonly listProjectPhases: ListProjectPhasesUseCase,
    private readonly changeStatus: ChangeProjectStatusUseCase,
    private readonly setOvertimeAuthorization: SetProjectOvertimeAuthorizationUseCase,
    private readonly deleteProject: DeleteProjectUseCase,
    private readonly assignMember: AssignProjectTeamMemberUseCase,
    private readonly unassignMember: UnassignProjectTeamMemberUseCase,
    private readonly updateMember: UpdateProjectTeamMemberUseCase,
    private readonly addObservation: AddProjectObservationUseCase,
    private readonly updateObservation: UpdateProjectObservationUseCase,
    private readonly resolveObservation: ResolveProjectObservationUseCase,
    private readonly deleteObservation: DeleteProjectObservationUseCase,
    private readonly createModule: CreateProjectModuleUseCase,
    private readonly updateModule: UpdateProjectModuleUseCase,
    private readonly deleteModule: DeleteProjectModuleUseCase,
    private readonly addModuleDelivery: AddProjectModuleDeliveryUseCase,
    private readonly updateModuleDelivery: UpdateProjectModuleDeliveryUseCase,
    private readonly removeModuleDelivery: RemoveProjectModuleDeliveryUseCase,
    private readonly createModuleSegment: CreateProjectModuleSegmentUseCase,
    private readonly updateModuleSegment: UpdateProjectModuleSegmentUseCase,
    private readonly deleteModuleSegment: DeleteProjectModuleSegmentUseCase,
    private readonly createModuleTask: CreateProjectModuleTaskUseCase,
    private readonly updateModuleTask: UpdateProjectModuleTaskUseCase,
    private readonly deleteModuleTask: DeleteProjectModuleTaskUseCase,
    private readonly roadmapExclusions: ProjectRoadmapReferenceExclusionsService,
    private readonly createPaymentMilestone: CreateProjectPaymentMilestoneUseCase,
    private readonly updatePaymentMilestone: UpdateProjectPaymentMilestoneUseCase,
    private readonly deletePaymentMilestone: DeleteProjectPaymentMilestoneUseCase,
    private readonly issuePaymentMilestoneInvoice: IssueProjectPaymentMilestoneInvoiceUseCase,
    private readonly markPaymentMilestonePaid: MarkProjectPaymentMilestonePaidUseCase,
    private readonly voidPaymentMilestoneInvoice: VoidProjectPaymentMilestoneInvoiceUseCase,
    private readonly getBillingSettings: GetProjectBillingSettingsUseCase,
    private readonly updateBillingSettings: UpdateProjectBillingSettingsUseCase,
    private readonly resolveManagementApproval: ResolveProjectManagementApprovalUseCase,
    private readonly correctHito0Date: CorrectProjectHito0DateUseCase,
    private readonly collaboratorActivity: CollaboratorProjectActivityService,
  ) {}

  /**
   * Interruptor global de Hito 0 — declarado ANTES de `:id` para que
   * `GET /projects/billing-settings` no se confunda con la ficha de un
   * proyecto llamado "billing-settings". Lo ve Finanzas (`billing:read`,
   * informativo) y lo administra Gerencia (`projects:manage`).
   */
  @Get('billing-settings')
  @RequireAnyPermission('billing:read', 'projects:manage')
  async billingSettings(): Promise<ProjectBillingSettings> {
    return unwrapOrThrow(await this.getBillingSettings.execute());
  }

  @Patch('billing-settings')
  @RequirePermissions('projects:manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updateBillingSettingsHandler(
    @Body(new ZodValidationPipe(updateProjectBillingSettingsSchema)) body: UpdateProjectBillingSettingsInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(await this.updateBillingSettings.execute({ data: body, actor: toActorContext(actor) }));
  }

  /**
   * `hours:register` también da acceso a esta lista (siempre acotada a los
   * proyectos propios del actor por `ListProjectsUseCase`, igual que sin ese
   * permiso extra): es el selector de proyecto del modal de registro de
   * horas, que cualquiera que registre horas necesita poder ver aunque no
   * tenga permiso para la página de Proyectos.
   */
  @Get()
  @RequireAnyPermission('projects:read', 'projects:read_assigned', 'hours:register')
  async list(
    @Query(new ZodValidationPipe(listProjectsQuerySchema)) query: ListProjectsQuery,
    @CurrentUser() actor: RequestUser,
  ): Promise<ListProjectsResponse> {
    const page = unwrapOrThrow(
      await this.listProjects.execute({ query, actor: toActorContext(actor), actorPermissions: actor.permissions }),
    );
    return { ...page, items: [...page.items] };
  }

  /** Endpoint personal: la API fuerza pertenencia, incluso si el actor tiene otros permisos. */
  @Get('my')
  @RequirePermissions('hours:read_own')
  async myProjects(
    @Query(new ZodValidationPipe(listProjectsQuerySchema)) query: ListProjectsQuery,
    @CurrentUser() actor: RequestUser,
  ): Promise<{ items: CollaboratorProjectSummary[]; page: number; pageSize: number; pageCount: number; total: number }> {
    const page = unwrapOrThrow(await this.listProjects.execute({
      query: {
        page: query.page, pageSize: query.pageSize, search: query.search,
        sortField: query.sortField, sortDirection: query.sortDirection,
      } as ListProjectsQuery,
      actor: toActorContext(actor), actorPermissions: [],
    }));
    const hours = await this.collaboratorActivity.weeklyHours(actor.id, page.items.map((p) => p.id));
    return { ...page, items: page.items.map((p) => toCollaboratorSummary(p, hours.get(p.id) ?? 0)) };
  }

  @Get('my/:id')
  @RequirePermissions('hours:read_own')
  async myProjectDetail(
    @Param('id') id: string, @CurrentUser() actor: RequestUser,
  ): Promise<CollaboratorProjectDetail> {
    const project = unwrapOrThrow(await this.getProject.execute({
      projectId: id, actorUserId: actor.id, actorPermissions: [],
    }));
    const activity = await this.collaboratorActivity.bitacoraEvents(project.id);
    const { weekHours: _ignored, ...summary } = toCollaboratorSummary(project);
    return {
      ...summary,
      estimatedDeliveryDate: project.estimatedDeliveryDate,
      teams: project.teams.map((team) => ({ teamId: team.teamId, leader: team.leader })),
      modules: project.modules.map((module) => ({
        ...module,
        deliveries: module.deliveries.map((delivery) => ({ ...delivery, canManage: false })),
      })),
      observations: project.observations.map((observation) => ({
        ...observation, canEdit: false, canDelete: false, canResolve: false,
      })),
      events: activity.entries, activityTruncated: activity.truncated,
    };
  }

  @Get(':id')
  @RequireAnyPermission('projects:read', 'projects:read_assigned')
  async detail(@Param('id') id: string, @CurrentUser() actor: RequestUser): Promise<ProjectDetail> {
    return unwrapOrThrow(
      await this.getProject.execute({ projectId: id, actorUserId: actor.id, actorPermissions: actor.permissions }),
    );
  }

  /** Igual que la lista: `hours:register` basta — es el selector de Fase/Tiempo de ejecución del registro de horas. */
  @Get(':id/phases')
  @RequireAnyPermission('projects:read', 'projects:read_assigned', 'hours:register')
  async phases(@Param('id') id: string, @CurrentUser() actor: RequestUser): Promise<ProjectPhaseOption[]> {
    return unwrapOrThrow(
      await this.listProjectPhases.execute({ projectId: id, actorUserId: actor.id, actorPermissions: actor.permissions }),
    );
  }

  @Post()
  @RequirePermissions('projects:manage')
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body(new ZodValidationPipe(createProjectSchema)) body: CreateProjectInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<{ id: string }> {
    return unwrapOrThrow(await this.createProject.execute({ data: body, actor: toActorContext(actor) }));
  }

  /** Sin `projects:manage`, el líder DE ESTE PROYECTO también puede editarlo — ver `UpdateProjectUseCase`. */
  @Patch(':id')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateProjectSchema)) body: UpdateProjectInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.updateProject.execute({
        projectId: id,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  /**
   * Endpoint propio (no parte de `PATCH /projects/:id`, que exige
   * `projects:manage` a nivel de decorador) — mismo criterio que
   * `PATCH /projects/:id/overtime`: la pestaña "Extras" (accesos, impacto de
   * negocio, métricas QA) es contenido de bajo riesgo que el líder de
   * proyecto/equipo también puede editar en su propio proyecto. La
   * autorización fina vive en `UpdateProjectExtrasUseCase`.
   */
  @Patch(':id/extras')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updateExtras(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateProjectExtrasSchema)) body: UpdateProjectExtrasInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.updateProjectExtras.execute({
        projectId: id,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  /** Sin `projects:manage`, el líder DE ESTE PROYECTO también puede cambiar su estado. */
  @Patch(':id/status')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(changeProjectStatusSchema)) body: ChangeProjectStatusInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.changeStatus.execute({
        projectId: id,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  /**
   * Endpoint propio (no parte de `PATCH /projects/:id`) porque ese exige
   * `projects:manage` a nivel de decorador — un líder de proyecto/equipo sin
   * ese permiso igual debe poder autorizar horas extra en SU proyecto, sin
   * abrir el resto de los campos del proyecto. La autorización fina vive en
   * `SetProjectOvertimeAuthorizationUseCase`.
   */
  @Patch(':id/overtime')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setOvertime(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setProjectOvertimeAuthorizationSchema)) body: SetProjectOvertimeAuthorizationInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.setOvertimeAuthorization.execute({
        projectId: id,
        allowsOvertime: body.allowsOvertime,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  @Delete(':id')
  @RequirePermissions('projects:manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string, @CurrentUser() actor: RequestUser): Promise<void> {
    unwrapOrThrow(await this.deleteProject.execute({ projectId: id, actor: toActorContext(actor) }));
  }

  /**
   * `projects:read_assigned` también da acceso: un líder de equipo sin
   * `projects:manage` puede asignar/quitar gente, pero solo en equipos que
   * él mismo lidera en este proyecto — lo decide `AssignProjectTeamMemberUseCase`.
   */
  @Post(':id/members')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.CREATED)
  async assignTeamMember(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(assignProjectTeamMemberSchema)) body: AssignProjectTeamMemberInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<{ id: string }> {
    return unwrapOrThrow(
      await this.assignMember.execute({
        projectId: id,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  @Delete(':id/members/:assignmentId')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unassignTeamMember(
    @Param('id') id: string,
    @Param('assignmentId') assignmentId: string,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.unassignMember.execute({
        projectId: id,
        assignmentId,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  @Patch(':id/members/:assignmentId')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updateTeamMember(
    @Param('id') id: string,
    @Param('assignmentId') assignmentId: string,
    @Body(new ZodValidationPipe(updateProjectTeamMemberSchema)) body: UpdateProjectTeamMemberInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.updateMember.execute({
        projectId: id,
        assignmentId,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  /**
   * `projects:read_assigned` y `hours:read_own` también dan acceso: un líder o
   * colaborador sin `projects:manage` puede agregar registros, pero solo a
   * proyectos donde participa — y el colaborador nunca un Hito. Lo decide
   * `AddProjectObservationUseCase`, igual que `GetProjectUseCase` para la lectura.
   */
  @Post(':id/observations')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned', 'hours:read_own')
  @HttpCode(HttpStatus.CREATED)
  async addProjectObservation(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(addProjectObservationSchema)) body: AddProjectObservationInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<{ id: string }> {
    return unwrapOrThrow(
      await this.addObservation.execute({
        projectId: id,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  /**
   * Igual que al crear, el permiso solo abre la puerta: `UpdateProjectObservationUseCase`
   * exige además ser el autor (o líder/PMO/admin) — y no admite tocar un `cambio_proyecto`.
   */
  @Patch(':id/observations/:observationId')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updateProjectObservation(
    @Param('id') id: string,
    @Param('observationId') observationId: string,
    @Body(new ZodValidationPipe(updateProjectObservationSchema)) body: UpdateProjectObservationInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.updateObservation.execute({
        projectId: id,
        observationId,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  /**
   * Aprobar/rechazar un compromiso, cerrar/reabrir un incidente — reservado a quien
   * administra los pendientes del proyecto (líder, PMO o admin); ver `ResolveProjectObservationUseCase`.
   */
  @Patch(':id/observations/:observationId/status')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resolveProjectObservation(
    @Param('id') id: string,
    @Param('observationId') observationId: string,
    @Body(new ZodValidationPipe(resolveProjectObservationSchema)) body: ResolveProjectObservationInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.resolveObservation.execute({
        projectId: id,
        observationId,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  @Delete(':id/observations/:observationId')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteProjectObservation(
    @Param('id') id: string,
    @Param('observationId') observationId: string,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.deleteObservation.execute({ projectId: id, observationId, actor: toActorContext(actor) }),
    );
  }

  /** Sin `projects:manage`, el líder DE ESTE PROYECTO también puede crear fases/módulos. */
  @Post(':id/modules')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.CREATED)
  async createProjectModule(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createProjectModuleSchema)) body: CreateProjectModuleInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<{ id: string }> {
    return unwrapOrThrow(
      await this.createModule.execute({
        projectId: id,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  @Patch(':id/modules/:moduleId')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updateProjectModule(
    @Param('id') id: string,
    @Param('moduleId') moduleId: string,
    @Body(new ZodValidationPipe(updateProjectModuleSchema)) body: UpdateProjectModuleInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.updateModule.execute({
        projectId: id,
        moduleId,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  @Delete(':id/modules/:moduleId')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteProjectModule(
    @Param('id') id: string,
    @Param('moduleId') moduleId: string,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.deleteModule.execute({
        projectId: id,
        moduleId,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  @Post(':id/modules/:moduleId/deliveries')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.CREATED)
  async addProjectModuleDelivery(
    @Param('id') id: string,
    @Param('moduleId') moduleId: string,
    @Body(new ZodValidationPipe(addProjectModuleDeliverySchema)) body: AddProjectModuleDeliveryInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<{ id: string }> {
    return unwrapOrThrow(
      await this.addModuleDelivery.execute({
        projectId: id,
        moduleId,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  /**
   * También `hours:register` (todo colaborador que registra horas): el
   * colaborador asignado a la entrega puede marcarla como entregada —
   * aprobar, rechazar, revertir o reasignar exige liderar el equipo o el
   * proyecto (ver `UpdateProjectModuleDeliveryUseCase`).
   */
  @Patch(':id/modules/:moduleId/deliveries/:deliveryId')
  @RequireAnyPermission('projects:manage', 'hours:register')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updateProjectModuleDelivery(
    @Param('id') id: string,
    @Param('moduleId') moduleId: string,
    @Param('deliveryId') deliveryId: string,
    @Body(new ZodValidationPipe(updateProjectModuleDeliverySchema)) body: UpdateProjectModuleDeliveryInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.updateModuleDelivery.execute({
        projectId: id,
        moduleId,
        deliveryId,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  @Delete(':id/modules/:moduleId/deliveries/:deliveryId')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeProjectModuleDelivery(
    @Param('id') id: string,
    @Param('moduleId') moduleId: string,
    @Param('deliveryId') deliveryId: string,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.removeModuleDelivery.execute({
        projectId: id,
        moduleId,
        deliveryId,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  @Post(':id/modules/:moduleId/segments')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.CREATED)
  async createProjectModuleSegment(
    @Param('id') id: string,
    @Param('moduleId') moduleId: string,
    @Body(new ZodValidationPipe(createProjectModuleSegmentSchema)) body: CreateProjectModuleSegmentInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<{ id: string }> {
    return unwrapOrThrow(
      await this.createModuleSegment.execute({
        projectId: id,
        moduleId,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  @Patch(':id/modules/:moduleId/segments/:segmentId')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updateProjectModuleSegment(
    @Param('id') id: string,
    @Param('moduleId') moduleId: string,
    @Param('segmentId') segmentId: string,
    @Body(new ZodValidationPipe(updateProjectModuleSegmentSchema)) body: UpdateProjectModuleSegmentInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.updateModuleSegment.execute({
        projectId: id,
        moduleId,
        segmentId,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  @Delete(':id/modules/:moduleId/segments/:segmentId')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteProjectModuleSegment(
    @Param('id') id: string,
    @Param('moduleId') moduleId: string,
    @Param('segmentId') segmentId: string,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.deleteModuleSegment.execute({
        projectId: id,
        moduleId,
        segmentId,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  /** Excluir referencias del Roadmap sin borrar actividades de la cotización original. */
  @Get(':id/roadmap-reference-exclusions')
  @RequireAnyPermission('projects:read', 'projects:read_assigned')
  async listRoadmapReferenceExclusions(
    @Param('id') projectId: string, @CurrentUser() actor: RequestUser,
  ): Promise<RoadmapReferenceExclusion[]> {
    return this.roadmapExclusions.list(projectId, actor);
  }

  @Post(':id/modules/:moduleId/roadmap-reference-exclusions')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async excludeRoadmapReference(
    @Param('id') projectId: string, @Param('moduleId') moduleId: string,
    @Body(new ZodValidationPipe(excludeRoadmapReferenceSchema)) body: ExcludeRoadmapReferenceInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    await this.roadmapExclusions.suppress(projectId, moduleId, body, actor);
  }

  @Post(':id/modules/:moduleId/roadmap-reference-exclusions/restore')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async restoreRoadmapReference(
    @Param('id') projectId: string, @Param('moduleId') moduleId: string,
    @Body(new ZodValidationPipe(excludeRoadmapReferenceSchema)) body: ExcludeRoadmapReferenceInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    await this.roadmapExclusions.restore(projectId, moduleId, body, actor);
  }

  /** Sin `projects:manage`, solo quien lidera el equipo de la tarea (ver `CreateProjectModuleTaskUseCase`). */
  @Post(':id/modules/:moduleId/tasks')
  @RequireAnyPermission('projects:manage', 'hours:register')
  @HttpCode(HttpStatus.CREATED)
  async createProjectModuleTask(
    @Param('id') id: string,
    @Param('moduleId') moduleId: string,
    @Body(new ZodValidationPipe(createProjectModuleTaskSchema)) body: CreateProjectModuleTaskInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<{ id: string }> {
    return unwrapOrThrow(
      await this.createModuleTask.execute({
        projectId: id,
        moduleId,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  /**
   * También `hours:register`: la persona asignada a la tarea puede cambiar su
   * `status` desde "Mis tareas" — cualquier otro campo, o tocar una tarea que
   * no le pertenece, exige `projects:manage` (ver `UpdateProjectModuleTaskUseCase`).
   */
  @Patch(':id/modules/:moduleId/tasks/:taskId')
  @RequireAnyPermission('projects:manage', 'hours:register')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updateProjectModuleTask(
    @Param('id') id: string,
    @Param('moduleId') moduleId: string,
    @Param('taskId') taskId: string,
    @Body(new ZodValidationPipe(updateProjectModuleTaskSchema)) body: UpdateProjectModuleTaskInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.updateModuleTask.execute({
        projectId: id,
        moduleId,
        taskId,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  @Delete(':id/modules/:moduleId/tasks/:taskId')
  @RequireAnyPermission('projects:manage', 'hours:register')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteProjectModuleTask(
    @Param('id') id: string,
    @Param('moduleId') moduleId: string,
    @Param('taskId') taskId: string,
    @Query('cancel') cancel: string | undefined,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.deleteModuleTask.execute({
        projectId: id,
        moduleId,
        taskId,
        forceCancel: cancel === 'true',
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  /**
   * Configurar el cronograma de cobro ("Facturación de Proyectos") es una decisión de PM/PMO — o del
   * líder DE ESTE PROYECTO. Marcar un tramo como facturado/pagado sigue siendo solo de Finanzas.
   */
  @Post(':id/payment-milestones')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.CREATED)
  async createProjectPaymentMilestone(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createProjectPaymentMilestoneSchema)) body: CreateProjectPaymentMilestoneInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<{ id: string }> {
    return unwrapOrThrow(
      await this.createPaymentMilestone.execute({
        projectId: id,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  @Patch(':id/payment-milestones/:milestoneId')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updateProjectPaymentMilestone(
    @Param('id') id: string,
    @Param('milestoneId') milestoneId: string,
    @Body(new ZodValidationPipe(updateProjectPaymentMilestoneSchema)) body: UpdateProjectPaymentMilestoneInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.updatePaymentMilestone.execute({
        projectId: id,
        milestoneId,
        data: body,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  @Delete(':id/payment-milestones/:milestoneId')
  @RequireAnyPermission('projects:manage', 'projects:read_assigned')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteProjectPaymentMilestone(
    @Param('id') id: string,
    @Param('milestoneId') milestoneId: string,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.deletePaymentMilestone.execute({
        projectId: id,
        milestoneId,
        actor: toActorContext(actor),
        actorPermissions: actor.permissions,
      }),
    );
  }

  /**
   * Registrar que un tramo ya fue facturado — mismo criterio que
   * `support-invoices`: Finanzas, no PM/PMO. Puede disparar Hito 0 (o
   * reactivar un proyecto `on_hold`) — ver `IssueProjectPaymentMilestoneInvoiceUseCase`.
   */
  @Post(':id/payment-milestones/:milestoneId/invoice')
  @RequirePermissions('billing:manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  async issueProjectPaymentMilestoneInvoice(
    @Param('milestoneId') milestoneId: string,
    @Body(new ZodValidationPipe(issueProjectPaymentMilestoneInvoiceSchema)) body: IssueProjectPaymentMilestoneInvoiceInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.issuePaymentMilestoneInvoice.execute({ milestoneId, data: body, actor: toActorContext(actor) }),
    );
  }

  /** "Borrar factura" — solo tramos facturados sin pagar; ver `VoidProjectPaymentMilestoneInvoiceUseCase`. */
  @Delete(':id/payment-milestones/:milestoneId/invoice')
  @RequirePermissions('billing:manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  async voidProjectPaymentMilestoneInvoice(
    @Param('id') id: string,
    @Param('milestoneId') milestoneId: string,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.voidPaymentMilestoneInvoice.execute({ projectId: id, milestoneId, actor: toActorContext(actor) }),
    );
  }

  @Patch(':id/payment-milestones/:milestoneId/paid')
  @RequirePermissions('billing:manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  async markProjectPaymentMilestonePaid(
    @Param('milestoneId') milestoneId: string,
    @Body(new ZodValidationPipe(markProjectPaymentMilestonePaidSchema)) body: MarkProjectPaymentMilestonePaidInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.markPaymentMilestonePaid.execute({ milestoneId, data: body, actor: toActorContext(actor) }),
    );
  }

  /** Botón "Activar proyecto" para un Hito 0 pausado esperando a Gerencia. */
  @Patch(':id/resolve-management-approval')
  @RequirePermissions('projects:manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resolveProjectManagementApproval(
    @Param('id') id: string,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.resolveManagementApproval.execute({ projectId: id, actor: toActorContext(actor) }),
    );
  }

  /** Gerencia/PMO corrige la fecha del Hito 0 ya registrado. */
  @Patch(':id/hito0-date')
  @RequirePermissions('projects:manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  async correctProjectHito0Date(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(correctProjectHito0DateSchema)) body: CorrectProjectHito0DateInput,
    @CurrentUser() actor: RequestUser,
  ): Promise<void> {
    unwrapOrThrow(
      await this.correctHito0Date.execute({ projectId: id, data: body, actor: toActorContext(actor) }),
    );
  }
}

function toActorContext(user: RequestUser): ActorContext {
  return { userId: user.id, email: user.email };
}
