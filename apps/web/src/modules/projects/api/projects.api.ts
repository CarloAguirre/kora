import type {
  AddProjectModuleDeliveryInput,
  AddProjectObservationInput,
  AssignProjectTeamMemberInput,
  ChangeProjectStatusInput,
  CorrectProjectHito0DateInput,
  CreateProjectInput,
  CreateProjectModuleInput,
  CreateProjectModuleSegmentInput,
  CreateProjectModuleTaskInput,
  ExcludeRoadmapReferenceInput,
  RoadmapReferenceExclusion,
  CreateProjectPaymentMilestoneInput,
  IssueProjectPaymentMilestoneInvoiceInput,
  ListProjectsQuery,
  ListProjectsResponse,
  CollaboratorProjectsResponse,
  CollaboratorProjectDetail,
  MarkProjectPaymentMilestonePaidInput,
  ProjectBillingSettings,
  ProjectDetail,
  ProjectPhaseOption,
  ResolveProjectObservationInput,
  SetProjectOvertimeAuthorizationInput,
  UpdateProjectBillingSettingsInput,
  UpdateProjectExtrasInput,
  UpdateProjectInput,
  UpdateProjectModuleDeliveryInput,
  UpdateProjectModuleInput,
  UpdateProjectModuleSegmentInput,
  UpdateProjectModuleTaskInput,
  UpdateProjectObservationInput,
  UpdateProjectPaymentMilestoneInput,
  UpdateProjectTeamMemberInput,
} from '@kora/contracts';
import { api } from '@/shared/lib/api-client';

export const projectsApi = {
  mine(query: { page: number; pageSize: number; search?: string }): Promise<CollaboratorProjectsResponse> {
    return api.get<CollaboratorProjectsResponse>('/projects/my', query);
  },
  myDetail(projectId: string): Promise<CollaboratorProjectDetail> {
    return api.get<CollaboratorProjectDetail>(`/projects/my/${encodeURIComponent(projectId)}`);
  },
  list(query: Partial<ListProjectsQuery>): Promise<ListProjectsResponse> {
    return api.get<ListProjectsResponse>('/projects', {
      page: query.page,
      pageSize: query.pageSize,
      search: query.search || undefined,
      type: query.type,
      status: query.status,
      phase: query.phase,
      salesStage: query.salesStage,
      quotationStatus: query.quotationStatus,
      kind: query.kind,
      clientId: query.clientId,
      clientIds: query.clientIds,
      period: query.period?.map((period) => `${period.from}..${period.to}`),
      leaderUserId: query.leaderUserId,
      assignedToUserId: query.assignedToUserId,
      hourEntryProspects: query.hourEntryProspects,
      teamId: query.teamId,
      sortField: query.sortField,
      sortDirection: query.sortDirection,
    });
  },
  detail(projectId: string): Promise<ProjectDetail> {
    return api.get<ProjectDetail>(`/projects/${projectId}`);
  },
  phases(projectId: string): Promise<ProjectPhaseOption[]> {
    return api.get<ProjectPhaseOption[]>(`/projects/${projectId}/phases`);
  },
  create(input: CreateProjectInput): Promise<{ id: string }> {
    return api.post<{ id: string }>('/projects', input);
  },
  update(projectId: string, input: UpdateProjectInput): Promise<void> {
    return api.patch<void>(`/projects/${projectId}`, input);
  },
  updateExtras(projectId: string, input: UpdateProjectExtrasInput): Promise<void> {
    return api.patch<void>(`/projects/${projectId}/extras`, input);
  },
  changeStatus(projectId: string, input: ChangeProjectStatusInput): Promise<void> {
    return api.patch<void>(`/projects/${projectId}/status`, input);
  },
  setOvertimeAuthorization(projectId: string, input: SetProjectOvertimeAuthorizationInput): Promise<void> {
    return api.patch<void>(`/projects/${projectId}/overtime`, input);
  },
  remove(projectId: string): Promise<void> {
    return api.delete<void>(`/projects/${projectId}`);
  },
  assignMember(projectId: string, input: AssignProjectTeamMemberInput): Promise<{ id: string }> {
    return api.post<{ id: string }>(`/projects/${projectId}/members`, input);
  },
  unassignMember(projectId: string, assignmentId: string): Promise<void> {
    return api.delete<void>(`/projects/${projectId}/members/${assignmentId}`);
  },
  updateMember(projectId: string, assignmentId: string, input: UpdateProjectTeamMemberInput): Promise<void> {
    return api.patch<void>(`/projects/${projectId}/members/${assignmentId}`, input);
  },
  addObservation(projectId: string, input: AddProjectObservationInput): Promise<{ id: string }> {
    return api.post<{ id: string }>(`/projects/${projectId}/observations`, input);
  },
  updateObservation(projectId: string, observationId: string, input: UpdateProjectObservationInput): Promise<void> {
    return api.patch<void>(`/projects/${projectId}/observations/${observationId}`, input);
  },
  resolveObservation(projectId: string, observationId: string, input: ResolveProjectObservationInput): Promise<void> {
    return api.patch<void>(`/projects/${projectId}/observations/${observationId}/status`, input);
  },
  removeObservation(projectId: string, observationId: string): Promise<void> {
    return api.delete<void>(`/projects/${projectId}/observations/${observationId}`);
  },
  createModule(projectId: string, input: CreateProjectModuleInput): Promise<{ id: string }> {
    return api.post<{ id: string }>(`/projects/${projectId}/modules`, input);
  },
  updateModule(projectId: string, moduleId: string, input: UpdateProjectModuleInput): Promise<void> {
    return api.patch<void>(`/projects/${projectId}/modules/${moduleId}`, input);
  },
  deleteModule(projectId: string, moduleId: string): Promise<void> {
    return api.delete<void>(`/projects/${projectId}/modules/${moduleId}`);
  },
  addModuleDelivery(
    projectId: string,
    moduleId: string,
    input: AddProjectModuleDeliveryInput,
  ): Promise<{ id: string }> {
    return api.post<{ id: string }>(`/projects/${projectId}/modules/${moduleId}/deliveries`, input);
  },
  removeModuleDelivery(projectId: string, moduleId: string, deliveryId: string): Promise<void> {
    return api.delete<void>(`/projects/${projectId}/modules/${moduleId}/deliveries/${deliveryId}`);
  },
  updateModuleDelivery(
    projectId: string,
    moduleId: string,
    deliveryId: string,
    input: UpdateProjectModuleDeliveryInput,
  ): Promise<void> {
    return api.patch<void>(`/projects/${projectId}/modules/${moduleId}/deliveries/${deliveryId}`, input);
  },
  createModuleSegment(
    projectId: string,
    moduleId: string,
    input: CreateProjectModuleSegmentInput,
  ): Promise<{ id: string }> {
    return api.post<{ id: string }>(`/projects/${projectId}/modules/${moduleId}/segments`, input);
  },
  updateModuleSegment(
    projectId: string,
    moduleId: string,
    segmentId: string,
    input: UpdateProjectModuleSegmentInput,
  ): Promise<void> {
    return api.patch<void>(`/projects/${projectId}/modules/${moduleId}/segments/${segmentId}`, input);
  },
  deleteModuleSegment(projectId: string, moduleId: string, segmentId: string): Promise<void> {
    return api.delete<void>(`/projects/${projectId}/modules/${moduleId}/segments/${segmentId}`);
  },
  listRoadmapReferenceExclusions(projectId: string): Promise<RoadmapReferenceExclusion[]> {
    return api.get<RoadmapReferenceExclusion[]>(`/projects/${projectId}/roadmap-reference-exclusions`);
  },
  excludeRoadmapReference(projectId: string, moduleId: string, input: ExcludeRoadmapReferenceInput): Promise<void> {
    return api.post<void>(`/projects/${projectId}/modules/${moduleId}/roadmap-reference-exclusions`, input);
  },
  restoreRoadmapReference(projectId: string, moduleId: string, input: ExcludeRoadmapReferenceInput): Promise<void> {
    return api.post<void>(`/projects/${projectId}/modules/${moduleId}/roadmap-reference-exclusions/restore`, input);
  },
  createModuleTask(projectId: string, moduleId: string, input: CreateProjectModuleTaskInput): Promise<{ id: string }> {
    return api.post<{ id: string }>(`/projects/${projectId}/modules/${moduleId}/tasks`, input);
  },
  updateModuleTask(
    projectId: string,
    moduleId: string,
    taskId: string,
    input: UpdateProjectModuleTaskInput,
  ): Promise<void> {
    return api.patch<void>(`/projects/${projectId}/modules/${moduleId}/tasks/${taskId}`, input);
  },
  deleteModuleTask(projectId: string, moduleId: string, taskId: string, cancel = false): Promise<void> {
    return api.delete<void>(`/projects/${projectId}/modules/${moduleId}/tasks/${taskId}${cancel ? '?cancel=true' : ''}`);
  },
  createPaymentMilestone(projectId: string, input: CreateProjectPaymentMilestoneInput): Promise<{ id: string }> {
    return api.post<{ id: string }>(`/projects/${projectId}/payment-milestones`, input);
  },
  updatePaymentMilestone(
    projectId: string,
    milestoneId: string,
    input: UpdateProjectPaymentMilestoneInput,
  ): Promise<void> {
    return api.patch<void>(`/projects/${projectId}/payment-milestones/${milestoneId}`, input);
  },
  deletePaymentMilestone(projectId: string, milestoneId: string): Promise<void> {
    return api.delete<void>(`/projects/${projectId}/payment-milestones/${milestoneId}`);
  },
  issuePaymentMilestoneInvoice(
    projectId: string,
    milestoneId: string,
    input: IssueProjectPaymentMilestoneInvoiceInput & { file?: File },
  ): Promise<void> {
    if (input.file) {
      const { file, ...metadata } = input;
      const body = new FormData();
      body.append('metadata', JSON.stringify(metadata));
      body.append('file_0', file);
      return api.postFormData<void>(`/projects/${projectId}/payment-milestones/${milestoneId}/invoice/upload`, body);
    }
    return api.post<void>(`/projects/${projectId}/payment-milestones/${milestoneId}/invoice`, input);
  },
  invoiceAttachment(projectId: string, milestoneId: string): Promise<Blob> {
    return api.getBlob(`/projects/${projectId}/payment-milestones/${milestoneId}/attachment`);
  },
  uploadInvoiceAttachment(projectId: string, milestoneId: string, file: File): Promise<void> {
    const body = new FormData();
    body.append('file', file);
    return api.postFormData<void>(`/projects/${projectId}/payment-milestones/${milestoneId}/attachment`, body);
  },
  markPaymentMilestonePaid(
    projectId: string,
    milestoneId: string,
    input: MarkProjectPaymentMilestonePaidInput & { file?: File },
  ): Promise<void> {
    if (input.file) {
      const { file, ...metadata } = input;
      const body = new FormData();
      body.append('metadata', JSON.stringify(metadata));
      body.append('file_0', file);
      return api.postFormData<void>(`/projects/${projectId}/payment-milestones/${milestoneId}/paid/upload`, body);
    }
    return api.patch<void>(`/projects/${projectId}/payment-milestones/${milestoneId}/paid`, input);
  },
  /** "Borrar factura": el tramo vuelve a "Por facturar" (o "Pendiente" si se facturó antes de su hito). */
  voidPaymentMilestoneInvoice(projectId: string, milestoneId: string): Promise<void> {
    return api.delete<void>(`/projects/${projectId}/payment-milestones/${milestoneId}/invoice`);
  },
  paymentReceipt(projectId: string, milestoneId: string): Promise<Blob> {
    return api.getBlob(`/projects/${projectId}/payment-milestones/${milestoneId}/payment-receipt`);
  },
  uploadPaymentReceipt(projectId: string, milestoneId: string, file: File): Promise<void> {
    const body = new FormData();
    body.append('file', file);
    return api.postFormData<void>(`/projects/${projectId}/payment-milestones/${milestoneId}/payment-receipt`, body);
  },
  resolveManagementApproval(projectId: string): Promise<void> {
    return api.patch<void>(`/projects/${projectId}/resolve-management-approval`);
  },
  correctHito0Date(projectId: string, input: CorrectProjectHito0DateInput): Promise<void> {
    return api.patch<void>(`/projects/${projectId}/hito0-date`, input);
  },
  getBillingSettings(): Promise<ProjectBillingSettings> {
    return api.get<ProjectBillingSettings>('/projects/billing-settings');
  },
  updateBillingSettings(input: UpdateProjectBillingSettingsInput): Promise<void> {
    return api.patch<void>('/projects/billing-settings', input);
  },
};

export const projectKeys = {
  all: ['projects'] as const,
  lists: () => [...projectKeys.all, 'list'] as const,
  list: (query: Partial<ListProjectsQuery>) => [...projectKeys.lists(), query] as const,
  details: () => [...projectKeys.all, 'detail'] as const,
  detail: (projectId: string) => [...projectKeys.details(), projectId] as const,
  /** Bajo `detail(projectId)`: invalidar la ficha también refresca las fases. */
  phases: (projectId: string) => [...projectKeys.detail(projectId), 'phases'] as const,
  billingSettings: () => [...projectKeys.all, 'billing-settings'] as const,
};
