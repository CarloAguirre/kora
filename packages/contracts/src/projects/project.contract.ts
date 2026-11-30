import { z } from 'zod';
import {
  arrayQueryParam,
  isoDateTimeSchema,
  nonEmptyTrimmed,
  pageSchema,
  paginationQuerySchema,
  sortDirectionSchema,
  uuidSchema,
} from '../common/primitives';
import { clientContactSchema } from '../clients/client.contract';
import { userStatusSchema } from '../users/user.contract';

/** Ver docs/DECISION-M3-ESTADOS.md: por qué son cuatro campos independientes. */

export const PROJECT_TYPES = ['development', 'support'] as const;
export const projectTypeSchema = z.enum(PROJECT_TYPES);
export type ProjectType = z.infer<typeof projectTypeSchema>;

export const PROJECT_TYPE_LABELS: Readonly<Record<ProjectType, string>> = {
  development: 'Desarrollo',
  support: 'Soporte',
};

export const PROJECT_SALES_STAGES = ['prospect', 'quoted', 'approved'] as const;
export const projectSalesStageSchema = z.enum(PROJECT_SALES_STAGES);
export type ProjectSalesStage = z.infer<typeof projectSalesStageSchema>;

export const PROJECT_SALES_STAGE_LABELS: Readonly<Record<ProjectSalesStage, string>> = {
  prospect: 'Prospecto',
  quoted: 'Cotización',
  approved: 'Aprobado',
};

/** Estado observable de la cotización; no equivale al estado comercial del proyecto. */
export const PROJECT_QUOTATION_LIST_STATUSES = [
  'none', 'draft', 'sent', 'approved_pending', 'transferred', 'planning_applied',
] as const;
export const projectQuotationListStatusSchema = z.enum(PROJECT_QUOTATION_LIST_STATUSES);
export type ProjectQuotationListStatus = z.infer<typeof projectQuotationListStatusSchema>;
/**
 * "Tipo de proyecto" de desarrollo — capa sobre `salesStage` + `status` (mismo criterio que el
 * selector del diálogo de edición): `finished` es el estado Finalizado; el resto sale de
 * `salesStage` (sin `salesStage` cuenta como prospecto). Filtro y columna "Tipo" del listado.
 */
export const PROJECT_KINDS = ['prospect', 'quoted', 'approved', 'finished'] as const;
export const projectKindSchema = z.enum(PROJECT_KINDS);
export type ProjectKind = z.infer<typeof projectKindSchema>;

export const PROJECT_KIND_LABELS: Readonly<Record<ProjectKind, string>> = {
  prospect: 'Prospecto',
  quoted: 'Cotización',
  approved: 'Aprobado',
  finished: 'Finalizado',
};

export function projectKindOf(project: { salesStage: ProjectSalesStage | null; status: ProjectStatus }): ProjectKind {
  if (project.status === 'finished') return 'finished';
  if (project.salesStage === 'approved') return 'approved';
  if (project.salesStage === 'quoted') return 'quoted';
  return 'prospect';
}

export const PROJECT_STATUSES = ['draft', 'active', 'on_hold', 'finished', 'cancelled'] as const;
export const projectStatusSchema = z.enum(PROJECT_STATUSES);
export type ProjectStatus = z.infer<typeof projectStatusSchema>;

export const PROJECT_STATUS_LABELS: Readonly<Record<ProjectStatus, string>> = {
  draft: 'No iniciado',
  active: 'Activo',
  on_hold: 'Detenido',
  finished: 'Finalizado',
  cancelled: 'Cancelado',
};

export const PROJECT_PHASES = ['discovery', 'development', 'testing', 'pilot', 'closed'] as const;
export const projectPhaseSchema = z.enum(PROJECT_PHASES);
export type ProjectPhase = z.infer<typeof projectPhaseSchema>;

export const PROJECT_PHASE_LABELS: Readonly<Record<ProjectPhase, string>> = {
  discovery: 'Levantamiento',
  development: 'Desarrollo',
  testing: 'Pruebas',
  pilot: 'Marcha blanca',
  closed: 'Finalizado',
};

/** Qué disparó el Hito 0 (kickoff) de un proyecto — ver `projectDetailSchema.hito0Source`. */
export const PROJECT_HITO0_SOURCES = ['auto_invoice', 'manual'] as const;
export const projectHito0SourceSchema = z.enum(PROJECT_HITO0_SOURCES);
export type ProjectHito0Source = z.infer<typeof projectHito0SourceSchema>;

export const PROJECT_PRIORITIES = ['low', 'medium', 'high'] as const;
export const projectPrioritySchema = z.enum(PROJECT_PRIORITIES);
export type ProjectPriority = z.infer<typeof projectPrioritySchema>;

export const PROJECT_PRIORITY_LABELS: Readonly<Record<ProjectPriority, string>> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
};

export const projectTeamMemberSchema = z.object({
  id: uuidSchema,
  teamId: uuidSchema,
  teamName: z.string(),
  teamMemberId: uuidSchema,
  userId: uuidSchema,
  fullName: z.string(),
  /** Un deshabilitado sigue figurando por sus horas, pero ya no se le asignan tareas ni entregas. */
  userStatus: userStatusSchema,
  activity: z.string().nullable(),
  assignedHours: z.number(),
  consumedHours: z.number(),
  blockedAt: isoDateTimeSchema.nullable().optional(),
});
export type ProjectTeamMember = z.infer<typeof projectTeamMemberSchema>;

/**
 * Equipo asignado al proyecto (v1: `equipo_proyecto`) — distinto de
 * `projectTeamMemberSchema`: este es el nivel equipo (líder, HH
 * presupuestadas), no la persona individual. `memberCount` se recalcula en
 * vivo contando `project_team_members`; `maxMembers` es el tope de
 * colaboradores que se definió al crear/editar el proyecto (`N° colaboradores`,
 * columna `project_teams.member_count`) — nulo = sin tope.
 */
export const projectTeamSchema = z.object({
  id: uuidSchema,
  teamId: uuidSchema,
  /** Slug del equipo — `projectTeamPath` lo usa en la URL, así que la ficha del equipo resuelve por id o slug. */
  teamSlug: z.string(),
  teamName: z.string(),
  leader: z.object({ id: uuidSchema, fullName: z.string() }).nullable(),
  /** El usuario autenticado lidera efectivamente este equipo (incluye el líder heredado). */
  isTeamLeader: z.boolean(),
  assignedHours: z.number().nullable(),
  memberCount: z.number().int(),
  maxMembers: z.number().int().nullable(),
  /** HH aprobadas del líder que no es miembro asignado del proyecto — suman al consumo del equipo (ver `ProjectTeamRecord`). */
  leaderConsumedHours: z.number(),
});
export type ProjectTeam =z.infer<typeof projectTeamSchema>;

/** Catálogo propio de la etapa del módulo/fase — independiente de `projectPhaseSchema` (avance del proyecto completo). */
export const PROJECT_MODULE_STAGES = ['discovery', 'development', 'production', 'pilot', 'closed'] as const;
export const projectModuleStageSchema = z.enum(PROJECT_MODULE_STAGES);
export type ProjectModuleStage = z.infer<typeof projectModuleStageSchema>;

export const PROJECT_MODULE_STAGE_LABELS: Readonly<Record<ProjectModuleStage, string>> = {
  discovery: 'Levantamiento',
  development: 'Desarrollo',
  production: 'Pruebas',
  pilot: 'Marcha blanca',
  closed: 'Finalizado',
};

export const PROJECT_MODULE_DELIVERY_STATUSES = ['planned', 'delivered', 'approved'] as const;
export const projectModuleDeliveryStatusSchema = z.enum(PROJECT_MODULE_DELIVERY_STATUSES);
export type ProjectModuleDeliveryStatus = z.infer<typeof projectModuleDeliveryStatusSchema>;

/**
 * `delivered` = el colaborador la marcó como terminada y queda esperando que un líder la apruebe o
 * rechace — por eso "Pendiente de aprobación" y no "Entregada". Un rechazo la devuelve a `planned`
 * con `rejectionReason`; en pantalla se muestra como "Rechazada" hasta que se vuelva a enviar.
 */
export const PROJECT_MODULE_DELIVERY_STATUS_LABELS: Readonly<Record<ProjectModuleDeliveryStatus, string>> = {
  planned: 'Planificada',
  delivered: 'Pendiente de aprobación',
  approved: 'Aprobada',
};

/**
 * Ciclo de vida de una entrega — ver `UpdateProjectModuleDeliveryUseCase`:
 * - `planned → delivered`: el colaborador asignado la marca como terminada (o un líder en su nombre).
 * - `delivered → approved | planned`: un líder (de proyecto o del equipo) la aprueba o la rechaza con motivo.
 * - `approved → delivered`: un líder revierte la aprobación y la devuelve a revisión.
 * - La entrega planificada que CIERRA UN BLOQUE tiene una acción especial
 *   `finalizeBlock`: un líder confirma fecha y evidencia tras aprobar todas
 *   las tareas; registra `approved` y `closedAt` atómicamente. No altera
 *   los permisos ni las transiciones normales de entregas independientes.
 */
export const PROJECT_MODULE_DELIVERY_ALLOWED_TRANSITIONS: Readonly<
  Record<ProjectModuleDeliveryStatus, readonly ProjectModuleDeliveryStatus[]>
> = {
  planned: ['delivered'],
  delivered: ['approved', 'planned'],
  approved: ['delivered'],
};

export const projectModuleDeliverySchema = z.object({
  id: uuidSchema,
  teamId: uuidSchema.nullable(),
  teamName: z.string().nullable(),
  /** Nulo en entregas creadas antes de este campo. */
  name: z.string().nullable(),
  description: z.string().nullable(),
  /** Colaborador del equipo responsable a quien se le asignó esta entrega — `null` ⇔ "Sin asignar". */
  assigneeUserId: uuidSchema.nullable(),
  assigneeName: z.string().nullable(),
  /** Tiempo de ejecución (tramo) de la misma fase al que pertenece — `null` ⇔ sin tramo. */
  segmentId: uuidSchema.nullable(),
  segmentName: z.string().nullable(),
  estimatedDate: z.string(),
  status: projectModuleDeliveryStatusSchema,
  /** Motivo del último rechazo del líder — se limpia al aprobar o al volver a marcarla entregada. */
  rejectionReason: z.string().nullable(),
  /** Cuándo se agregó la entrega al proyecto (ISO) — fecha de su fila en la bitácora; la agendada es `estimatedDate`. */
  createdAt: z.string(),
  /** Metadatos del cierre de bloque, nulos para entregas no finalizadas o históricas. */
  completedOn: z.iso.date().nullable().optional(),
  completedByName: z.string().nullable().optional(),
  completionComment: z.string().nullable().optional(),
  /**
   * ¿Quien consulta puede gestionarla (asignar, aprobar, rechazar, revertir, editar)? Líder del proyecto,
   * PMO/admin o líder del equipo responsable — mismo criterio que `UpdateProjectModuleDeliveryUseCase`.
   */
  canManage: z.boolean(),
});
export type ProjectModuleDelivery = z.infer<typeof projectModuleDeliverySchema>;

/**
 * Flujo real de una tarea ("Mis tareas" del colaborador asignado). "Atrasada"
 * no es un valor guardado — se deriva en el cliente comparando `date` con hoy
 * cuando `status !== 'done'`, igual que ya se hace con las entregas.
 *
 * `in_review` es "Completada" (el colaborador la terminó) y `done` es "Aprobada"
 * (solo el líder llega ahí) — solo `done` suma al avance real del proyecto.
 */
export const PROJECT_MODULE_TASK_STATUSES = ['todo', 'in_progress', 'in_review', 'done'] as const;
export const projectModuleTaskStatusSchema = z.enum(PROJECT_MODULE_TASK_STATUSES);
export type ProjectModuleTaskStatus = z.infer<typeof projectModuleTaskStatusSchema>;

export const PROJECT_MODULE_TASK_STATUS_LABELS: Readonly<Record<ProjectModuleTaskStatus, string>> = {
  todo: 'Pendiente',
  in_progress: 'En curso',
  in_review: 'Completada',
  done: 'Aprobada',
};

/** Ámbito de la tarea — base del % por ámbito en "Resumen de avance" del módulo. */
export const PROJECT_MODULE_TASK_SCOPES = ['diseno', 'desarrollo', 'qa', 'revision_cliente'] as const;
export const projectModuleTaskScopeSchema = z.enum(PROJECT_MODULE_TASK_SCOPES);
export type ProjectModuleTaskScope = z.infer<typeof projectModuleTaskScopeSchema>;

export const PROJECT_MODULE_TASK_SCOPE_LABELS: Readonly<Record<ProjectModuleTaskScope, string>> = {
  diseno: 'Diseño',
  desarrollo: 'Desarrollo',
  qa: 'QA Funcional',
  revision_cliente: 'Rev. Cliente',
};

/**
 * Colaborador asignado a un tramo — siempre del equipo del tramo. Con `dailyPercent` el tramo
 * genera sus filas de Forecast (HH semanales = días hábiles del tramo × jornada diaria × %); sin él,
 * la asignación es solo informativa.
 */
export const projectModuleSegmentMemberSchema = z.object({
  teamMemberId: uuidSchema,
  fullName: z.string(),
  dailyPercent: z.number().nullable(),
});
export type ProjectModuleSegmentMember = z.infer<typeof projectModuleSegmentMemberSchema>;

/** Tramo de trabajo de un equipo dentro de una fase/módulo — con su propio rango de fechas (Roadmap). */
export const projectModuleSegmentSchema = z.object({
  id: uuidSchema,
  /** Se fija al aprobarse la última tarea vinculada o al cerrar manualmente. */
  closedAt: isoDateTimeSchema.nullable().optional(),
  teamId: uuidSchema,
  teamName: z.string(),
  name: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  /** HH de este bloque; nullable para bloques anteriores. */
  estimatedHours: z.number().nullable(),
  /** Solo horas aprobadas con segmentId explícito, no extrapola historial. */
  consumedHours: z.number().nonnegative().optional(),
  members: z.array(projectModuleSegmentMemberSchema),
});
export type ProjectModuleSegment = z.infer<typeof projectModuleSegmentSchema>;

export const projectModuleSegmentMemberInputSchema = z.object({
  teamMemberId: uuidSchema,
  dailyPercent: z.coerce.number().min(1, 'El % diario debe ser al menos 1.').max(100, 'El % diario no puede superar 100.').nullish(),
});
export type ProjectModuleSegmentMemberInput = z.infer<typeof projectModuleSegmentMemberInputSchema>;

const segmentMembersInputSchema = z
  .array(projectModuleSegmentMemberInputSchema)
  .max(100)
  .refine((members) => new Set(members.map((m) => m.teamMemberId)).size === members.length, {
    message: 'Un colaborador no puede repetirse en el mismo tramo.',
  });

export const createProjectModuleSegmentSchema = z.object({
  teamId: uuidSchema,
  name: nonEmptyTrimmed(300, 'El nombre del tramo'),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  /** Opcional para consumidores anteriores de esta API; obligatorio en la UI nueva. */
  estimatedHours: z.coerce.number().gt(0).max(1000000).optional(),
  /** Entrega opcional de cierre, al finalizar el bloque, en la misma transacción. */
  closingDelivery: z.object({
    name: nonEmptyTrimmed(300, 'El nombre de la entrega'),
    description: z.string().trim().max(2000).nullish(),
  }).optional(),
  /** Opcional — omitirlo en una edición deja los colaboradores como estaban (salvo que cambie el equipo). */
  members: segmentMembersInputSchema.optional(),
});
export type CreateProjectModuleSegmentInput = z.infer<typeof createProjectModuleSegmentSchema>;

export const updateProjectModuleSegmentSchema = createProjectModuleSegmentSchema.partial().extend({
  /** Null elimina una entrega planificada (no aprobada); omitirla no la modifica. */
  closingDelivery: createProjectModuleSegmentSchema.shape.closingDelivery.unwrap().nullable().optional(),
  closureAction: z.enum(['close', 'reopen']).optional(),
});
export type UpdateProjectModuleSegmentInput = z.infer<typeof updateProjectModuleSegmentSchema>;

/** HH estimadas de una tarea o fase — obligatorias y mayores a 0 en altas y ediciones (las antiguas pueden venir nulas). */
const estimatedHoursSchema = z.coerce
  .number({ error: 'Ingresa las horas estimadas.' })
  .gt(0, 'Las horas estimadas deben ser mayores a 0.');

/** Tarea puntual (una fecha) de una fase/módulo, por equipo y opcionalmente asignada a una persona — marcador en el Roadmap y base de "Mis tareas". */
/** Quitar una referencia EDT solo de la planificación operacional; la cotización permanece intacta. */
/** Tombstone operativo persistente: indica que el equipo fue retirado de una fase
 * transferida. La cotización original y sus HH siguen intactas.
 * Se guarda en project_roadmap_reference_exclusions usando role=teamId.
 */
export const ROADMAP_REMOVED_TEAM_BLOCK_WBS = '__KORA_REMOVED_TEAM_BLOCK__';

export const excludeRoadmapReferenceSchema = z.object({
  versionId: uuidSchema,
  wbs: z.string().trim().min(1).max(160),
  role: z.string().trim().min(1).max(160),
});
export type ExcludeRoadmapReferenceInput = z.infer<typeof excludeRoadmapReferenceSchema>;
export const roadmapReferenceExclusionSchema = excludeRoadmapReferenceSchema.extend({
  moduleId: uuidSchema,
});
export type RoadmapReferenceExclusion = z.infer<typeof roadmapReferenceExclusionSchema>;

export const projectModuleTaskSchema = z.object({
  id: uuidSchema,
  teamId: uuidSchema.nullable(),
  teamName: z.string().nullable(),
  assigneeUserId: uuidSchema.nullable(),
  assigneeName: z.string().nullable(),
  /** Tiempo de ejecución (tramo) de la misma fase al que pertenece — `null` ⇔ sin tramo. */
  segmentId: uuidSchema.nullable(),
  segmentName: z.string().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  startDate: z.string(),
  date: z.string(),
  estimatedHours: z.number().nullable(),
  /** HH aprobadas imputadas a esta tarea por FK; NULL sin asociación explícita. */
  actualHours: z.number().nonnegative().nullable().optional(),
  /** HH vinculadas a esta tarea esperando aprobación, no suman a las reales. */
  pendingHours: z.number().nonnegative().nullable().optional(),
  status: projectModuleTaskStatusSchema,
  scope: projectModuleTaskScopeSchema,
  completedAt: isoDateTimeSchema.nullable(),
  cancelledAt: isoDateTimeSchema.nullable().optional(),
  /** Motivo del último rechazo del líder — se limpia al aprobar o al volver a marcarla en revisión. */
  rejectionReason: z.string().nullable(),
});
export type ProjectModuleTask = z.infer<typeof projectModuleTaskSchema>;

export const createProjectModuleTaskSchema = z.object({
  teamId: uuidSchema.nullish(),
  assigneeUserId: uuidSchema.nullish(),
  /** Tiempo de ejecución de la misma fase — opcional; `null` lo quita. */
  segmentId: uuidSchema.nullish(),
  name: nonEmptyTrimmed(300, 'El nombre de la tarea'),
  description: z.string().trim().max(2000).nullish(),
  /** Obligatorio: el Forecast reparte las HH estimadas entre el inicio y la fecha límite. */
  startDate: z.iso.date({ error: 'Ingresa la fecha de inicio.' }),
  date: z.iso.date(),
  /** Obligatorio: es el peso de la tarea en el avance real del proyecto (ver `projectProgressSchema`). */
  estimatedHours: estimatedHoursSchema,
  status: projectModuleTaskStatusSchema.optional(),
  scope: projectModuleTaskScopeSchema.optional(),
});
export type CreateProjectModuleTaskInput = z.infer<typeof createProjectModuleTaskSchema>;

export const updateProjectModuleTaskSchema = createProjectModuleTaskSchema.partial().extend({
  /** Solo la persona que aprueba/rechaza (líder de equipo/proyecto) puede enviarlo — obligatorio al rechazar, se limpia (`null`) en cualquier otra transición. */
  rejectionReason: z.string().trim().max(1000).nullish(),
});
export type UpdateProjectModuleTaskInput = z.infer<typeof updateProjectModuleTaskSchema>;

/**
 * Avance de una fase/módulo — mismo cálculo que `projectProgressSchema`, solo con sus tareas.
 * `null` en `actual`/`expected`/cada ámbito = "Sin plan cargado" (sin tareas), nunca 0%.
 */
export const projectModuleProgressSchema = z.object({
  actual: z.number().int().nullable(),
  expected: z.number().int().nullable(),
  /** Ninguna tarea de la fase tiene HH estimadas: el % sale de la cantidad de tareas, no de horas. */
  estimatedByCount: z.boolean(),
  /** Avance real por ámbito (Diseño / Desarrollo / QA Funcional / Rev. Cliente) — "Resumen de avance" del Roadmap. */
  scopes: z.record(projectModuleTaskScopeSchema, z.number().int().nullable()),
});
export type ProjectModuleProgress = z.infer<typeof projectModuleProgressSchema>;

/** Fase/módulo del proyecto — unidad de entrega con etapa, horas y fechas propias (ver "Fases · Módulos"). */
export const projectModuleSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  initialStage: projectModuleStageSchema,
  currentStage: projectModuleStageSchema,
  estimatedHours: z.number().nullable(),
  estimatedStartDate: z.string().nullable(),
  estimatedEndDate: z.string().nullable(),
  deliveries: z.array(projectModuleDeliverySchema),
  segments: z.array(projectModuleSegmentSchema),
  tasks: z.array(projectModuleTaskSchema),
  /** Cantidad de registros de horas con `hasBlocker` contra este módulo — proxy simple de "incidentes reportados", sin estado abierto/resuelto. */
  blockerCount: z.number().int(),
  progress: projectModuleProgressSchema,
});
export type ProjectModule = z.infer<typeof projectModuleSchema>;

/**
 * Fase con sus tiempos de ejecución, sin el resto de la ficha — selector de
 * Fase/Tiempo de ejecución del registro de horas, que usa quien registra
 * horas aunque no pueda ver el detalle del proyecto (`GET /projects/:id/phases`).
 */
export const projectPhaseOptionSchema = projectModuleSchema.pick({ id: true, name: true, currentStage: true }).extend({
  segments: z.array(projectModuleSegmentSchema.pick({ id: true, teamName: true, name: true, startDate: true, endDate: true }).extend({
    teamId: uuidSchema.optional(),
    /** Elegibilidad del actor autenticado según membresía en el equipo del proyecto. */
    eligibleForHours: z.boolean().optional(),
    leaderName: z.string().nullable().optional(),
  })),
  /** Sólo metadatos necesarios para imputar HH, sin datos sensibles de la ficha. */
  tasks: z.array(projectModuleTaskSchema.pick({
    id: true, name: true, segmentId: true, assigneeUserId: true, cancelledAt: true, teamId: true,
  }).extend({
    /** Opcionales para compatibilidad con clientes de /phases previos. La API actual los informa. */
    estimatedHours: z.number().nullable().optional(),
    actualHours: z.number().nonnegative().nullable().optional(),
    pendingHours: z.number().nonnegative().nullable().optional(),
  })),
});
export type ProjectPhaseOption = z.infer<typeof projectPhaseOptionSchema>;

export const createProjectModuleSchema = z.object({
  name: nonEmptyTrimmed(300, 'El nombre del módulo'),
  initialStage: projectModuleStageSchema,
  /** La fase puede crearse solo con nombre: las HH se planifican al añadir bloques. */
  estimatedHours: estimatedHoursSchema.optional(),
  estimatedStartDate: z.iso.date().nullish(),
  estimatedEndDate: z.iso.date().nullish(),
});
export type CreateProjectModuleInput = z.infer<typeof createProjectModuleSchema>;

export const updateProjectModuleSchema = z.object({
  name: nonEmptyTrimmed(300, 'El nombre del módulo').optional(),
  currentStage: projectModuleStageSchema.optional(),
  estimatedHours: estimatedHoursSchema.optional(),
  estimatedStartDate: z.iso.date().nullish(),
  estimatedEndDate: z.iso.date().nullish(),
});
export type UpdateProjectModuleInput = z.infer<typeof updateProjectModuleSchema>;

export const addProjectModuleDeliverySchema = z.object({
  name: nonEmptyTrimmed(300, 'El nombre de la entrega'),
  description: z.string().trim().max(2000).nullish(),
  estimatedDate: z.iso.date(),
  teamId: uuidSchema.nullish(),
  assigneeUserId: uuidSchema.nullish(),
  /** Tiempo de ejecución de la misma fase — opcional. */
  segmentId: uuidSchema.nullish(),
});
export type AddProjectModuleDeliveryInput = z.infer<typeof addProjectModuleDeliverySchema>;

export const updateProjectModuleDeliverySchema = z.object({
  name: nonEmptyTrimmed(300, 'El nombre de la entrega').optional(),
  description: z.string().trim().max(2000).nullish(),
  status: projectModuleDeliveryStatusSchema.optional(),
  teamId: uuidSchema.nullish(),
  assigneeUserId: uuidSchema.nullish(),
  /** Tiempo de ejecución de la misma fase — `null` lo quita. */
  segmentId: uuidSchema.nullish(),
  estimatedDate: z.iso.date().optional(),
  /** Solo quien aprueba/rechaza puede enviarlo — obligatorio al rechazar, se limpia (`null`) en cualquier otra transición. */
  rejectionReason: z.string().trim().max(1000).nullish(),
  /**
   * No se guarda en la entrega: va al registro de la bitácora. Obligatorio cuando un líder la marca
   * como terminada en nombre del colaborador asignado o sin asignación nominal: registra el motivo.
   */
  comment: z.string().trim().max(1000).optional(),
  /** Finalizar en una sola operación la entrega vinculada a un bloque: requiere tareas aprobadas y permiso de líder. */
  finalizeBlock: z.boolean().optional(),
  /** Cierre excepcional confirmado: cancela lógicamente las tareas no aprobadas del bloque. */
  forceCancelIncompleteTasks: z.boolean().optional(),
  /** Reabrir explícitamente el bloque ya finalizado, sin confundirlo con rechazo de entrega del colaborador. */
  reopenBlock: z.boolean().optional(),
  /** Fecha real seleccionada en el formulario de cierre; NO modifica estimatedDate. */
  completedOn: z.iso.date().optional(),
});

export type UpdateProjectModuleDeliveryInput = z.infer<typeof updateProjectModuleDeliverySchema>;

/**
 * "evento" (hora registrada) no está acá: no es un `project_observation`, viene de `hour_entries` — ver
 * `apps/web/.../lib/hour-entry-log.ts`. "cambio_proyecto" tampoco lo crea una persona: lo genera el sistema
 * cuando cambian datos clave del proyecto (líder, HH vendidas, equipos, entregas, estado, fechas) — ver
 * `ProjectChangeLogRecorder` en el backend. Sin ciclo de vida (`status` siempre `null`), y no editable ni
 * eliminable por nadie: es un registro de auditoría, no una entrada de trabajo.
 */
export const PROJECT_OBSERVATION_TYPES = ['hito', 'incidente', 'compromiso', 'atencion', 'observacion', 'cambio_proyecto'] as const;
export const projectObservationTypeSchema = z.enum(PROJECT_OBSERVATION_TYPES);
export type ProjectObservationType = z.infer<typeof projectObservationTypeSchema>;

export const PROJECT_OBSERVATION_TYPE_LABELS: Readonly<Record<ProjectObservationType, string>> = {
  hito: 'Hito',
  incidente: 'Incidente',
  compromiso: 'Compromiso',
  atencion: 'Punto de atención',
  observacion: 'Observación general',
  cambio_proyecto: 'Cambio de proyecto',
};

export const PROJECT_OBSERVATION_STATUSES = ['abierto', 'resuelto', 'pendiente', 'cumplido', 'activo', 'rechazado'] as const;
export const projectObservationStatusSchema = z.enum(PROJECT_OBSERVATION_STATUSES);
export type ProjectObservationStatus = z.infer<typeof projectObservationStatusSchema>;

export const PROJECT_OBSERVATION_STATUS_LABELS: Readonly<Record<ProjectObservationStatus, string>> = {
  abierto: 'Abierto',
  resuelto: 'Resuelto',
  pendiente: 'Pendiente',
  cumplido: 'Cumplido',
  activo: 'Activo',
  rechazado: 'Rechazado',
};

/** Estado inicial automático según el tipo — el formulario "Agregar registro" no lo pide. `null` = sin ciclo de vida (observación general / cambio de proyecto). */
export const PROJECT_OBSERVATION_DEFAULT_STATUS: Readonly<Record<ProjectObservationType, ProjectObservationStatus | null>> = {
  hito: 'cumplido',
  incidente: 'abierto',
  compromiso: 'pendiente',
  atencion: 'activo',
  observacion: null,
  cambio_proyecto: null,
};

/**
 * Transiciones de estado que un líder de proyecto, PMO o admin puede resolver a mano desde la bitácora
 * (aprobar/rechazar/cerrar/reabrir) — ver `ResolveProjectObservationUseCase`. Los demás tipos no tienen
 * ciclo de vida accionable acá (un hito nace `cumplido`, una atención se resuelve editando su estado desde
 * el formulario, y `cambio_proyecto` no es editable por nadie).
 */
export const PROJECT_OBSERVATION_ALLOWED_TRANSITIONS: Readonly<
  Partial<Record<ProjectObservationType, Readonly<Partial<Record<ProjectObservationStatus, readonly ProjectObservationStatus[]>>>>>
> = {
  incidente: { abierto: ['resuelto'], resuelto: ['abierto'] },
  compromiso: { pendiente: ['cumplido', 'rechazado'] },
};

export const projectObservationSchema = z.object({
  id: uuidSchema,
  type: projectObservationTypeSchema,
  title: z.string().nullable(),
  message: z.string(),
  status: projectObservationStatusSchema.nullable(),
  moduleId: uuidSchema.nullable(),
  moduleName: z.string().nullable(),
  date: z.iso.date(),
  /** Registro de activación del proyecto (Hito 0): `date` es la fecha del Hito 0, corregible por Gerencia/PMO (`projects:manage`) desde la bitácora. */
  isHito0: z.boolean(),
  /** Entrega/tarea a la que se refiere un registro automático (`cambio_proyecto`) — su historial. */
  deliveryId: uuidSchema.nullable(),
  taskId: uuidSchema.nullable(),
  authorUserId: uuidSchema,
  authorName: z.string(),
  createdAt: isoDateTimeSchema,
  /** true para el autor, o para quien puede resolver (`canResolve`) — nunca para `cambio_proyecto`, que nadie edita. */
  canEdit: z.boolean(),
  /** true solo para el autor, y solo dentro de la ventana de borrado — ver `PROJECT_OBSERVATION_DELETE_WINDOW_MS`. */
  canDelete: z.boolean(),
  /** true si es líder de este proyecto, PMO o admin: puede aprobar/rechazar/cerrar/reabrir desde la bitácora. */
  canResolve: z.boolean(),
});
export type ProjectObservation = z.infer<typeof projectObservationSchema>;

/** Estado de un tramo de pago del proyecto ("Facturación" del portal cliente) — independiente del estado de facturación de soporte. */
/**
 * `pending`: el hito del tramo aún no se cumple. `to_invoice`: se cumplió y hay que emitir la factura.
 * "Atrasado" no es un estado guardado — ver `ProjectPaymentMilestone.isOverdue`.
 */
export const PROJECT_PAYMENT_STATUSES = ['pending', 'to_invoice', 'invoiced', 'paid'] as const;
export const projectPaymentStatusSchema = z.enum(PROJECT_PAYMENT_STATUSES);
export type ProjectPaymentStatus = z.infer<typeof projectPaymentStatusSchema>;

export const PROJECT_PAYMENT_STATUS_LABELS: Readonly<Record<ProjectPaymentStatus, string>> = {
  pending: 'Pendiente',
  to_invoice: 'Por facturar',
  invoiced: 'Facturado',
  paid: 'Pagado',
};

/**
 * Qué hito pasa un tramo de Pendiente a Por facturar: la aprobación comercial del proyecto (p.ej. "Inicio"),
 * la entrada a una fase (`triggerPhase`, p.ej. Marcha blanca), una fecha (`triggerDate` — planes por fecha y
 * cuotas mensuales) o nada (`manual`).
 */
export const PROJECT_PAYMENT_TRIGGERS = ['approval', 'phase', 'date', 'manual'] as const;
export const projectPaymentTriggerSchema = z.enum(PROJECT_PAYMENT_TRIGGERS);
export type ProjectPaymentTrigger = z.infer<typeof projectPaymentTriggerSchema>;

export const PROJECT_PAYMENT_TRIGGER_LABELS: Readonly<Record<ProjectPaymentTrigger, string>> = {
  approval: 'Aprobación del proyecto',
  phase: 'Inicio de fase',
  date: 'Fecha programada',
  manual: 'Manual',
};

/** Moneda del contrato del proyecto — mismos valores que `SUPPORT_PLAN_CURRENCIES`, duplicados para no importar `tickets/` (ciclo, ver `createProjectSchema`). */
export const PROJECT_CONTRACT_CURRENCIES = ['UF', 'CLP', 'USD'] as const;
export const projectContractCurrencySchema = z.enum(PROJECT_CONTRACT_CURRENCIES);
export type ProjectContractCurrency = z.infer<typeof projectContractCurrencySchema>;

/** Plazo de pago que se propone al facturar un tramo: vencimiento = emisión + estos días. */
export const PROJECT_PAYMENT_DEFAULT_TERM_DAYS = 30;

export const projectPaymentMilestoneSchema = z.object({
  id: uuidSchema,
  /** p.ej. "Inicio", "Marcha blanca". */
  name: z.string(),
  /** Nulo para tramos que no son un % del contrato (p.ej. "Desvío de horas (extra)"). */
  percent: z.number().nullable(),
  amount: z.number(),
  invoiceNumber: z.string().nullable(),
  hasAttachment: z.boolean().optional(),
  hasPaymentReceipt: z.boolean().optional(),
  issuedAt: z.iso.date().nullable(),
  /** Vencimiento del pago — se fija al facturar. */
  dueAt: z.iso.date().nullable(),
  status: projectPaymentStatusSchema,
  /** Facturado, sin pago y con `dueAt` ya vencido — se calcula al leer, no se guarda. */
  isOverdue: z.boolean(),
  paidAt: z.iso.date().nullable(),
  sortOrder: z.number().int(),
  triggerType: projectPaymentTriggerSchema,
  triggerPhase: projectPhaseSchema.nullable(),
  /** Módulo comercial cotizado; fase operativa global no equivalente. */
  triggerModuleId: uuidSchema.nullish(),
  triggerDate: z.iso.date().nullable(),
});
export type ProjectPaymentMilestone = z.infer<typeof projectPaymentMilestoneSchema>;

/** Campos del cronograma de un tramo — compartidos por el alta suelta y el plan de pago del formulario del proyecto. */
const paymentMilestoneScheduleShape = {
  name: nonEmptyTrimmed(120, 'El nombre del tramo'),
  percent: z.coerce.number().min(0).max(100).nullish(),
  amount: z.coerce.number().min(0),
  sortOrder: z.coerce.number().int().min(0).optional(),
  triggerType: projectPaymentTriggerSchema.default('manual'),
  triggerPhase: projectPhaseSchema.nullish(),
  triggerModuleId: uuidSchema.nullish(),
  triggerDate: z.iso.date().nullish(),
};

/** El hito elegido necesita su dato: la fase para `phase`, la fecha para `date`. */
function refineTrigger(
  data: {
    triggerType?: ProjectPaymentTrigger | undefined;
    triggerPhase?: ProjectPhase | null | undefined;
    triggerModuleId?: string | null | undefined;
    triggerDate?: string | null | undefined;
  },
  ctx: z.RefinementCtx,
): void {
  if (data.triggerType === 'phase' && !data.triggerPhase && !data.triggerModuleId) {
    ctx.addIssue({ code: 'custom', message: 'Selecciona la fase que activa el tramo.', path: ['triggerPhase'] });
  }
  if (data.triggerType === 'date' && !data.triggerDate) {
    ctx.addIssue({ code: 'custom', message: 'Indica la fecha en que se cobra el tramo.', path: ['triggerDate'] });
  }
}

/** Configurar el cronograma de cobro (crear/editar/quitar tramos) es del líder/PMO — igual criterio que `createProjectModuleSchema`. */
export const createProjectPaymentMilestoneSchema = z.object(paymentMilestoneScheduleShape).superRefine(refineTrigger);
export type CreateProjectPaymentMilestoneInput = z.infer<typeof createProjectPaymentMilestoneSchema>;

/**
 * Un tramo del plan de pago enviado junto con el proyecto (crear/editar). Con `id` es un tramo existente
 * (se actualiza su cronograma); sin `id`, uno nuevo. Al editar, los tramos existentes que no vienen se
 * quitan — salvo los ya facturados/pagados, que nunca se borran por esta vía.
 */
export const projectPaymentPlanItemSchema = z
  .object({ id: uuidSchema.optional(), ...paymentMilestoneScheduleShape })
  .superRefine(refineTrigger);
export type ProjectPaymentPlanItemInput = z.infer<typeof projectPaymentPlanItemSchema>;

/**
 * Editar un tramo es una corrección manual: además del cronograma, permite
 * cambiar el estado y los datos de factura/pago en cualquier dirección. No
 * dispara Hito 0 — eso sigue siendo exclusivo de "Subir factura".
 */
export const updateProjectPaymentMilestoneSchema = z
  .object(paymentMilestoneScheduleShape)
  .partial()
  .extend({
    triggerType: projectPaymentTriggerSchema.optional(),
    status: projectPaymentStatusSchema.optional(),
    invoiceNumber: z.string().trim().max(50).nullish(),
    issuedAt: z.iso.date().nullish(),
    dueAt: z.iso.date().nullish(),
    paidAt: z.iso.date().nullish(),
  })
  .superRefine(refineTrigger);
export type UpdateProjectPaymentMilestoneInput = z.infer<typeof updateProjectPaymentMilestoneSchema>;

/**
 * Registrar que un tramo ya fue facturado — mismo criterio que
 * `markSupportInvoiceIssuedSchema`: Kora no emite la factura, solo registra
 * folio y fecha. Si es el primer tramo del proyecto y dispara Hito 0,
 * `pauseForManagementApproval` deja el proyecto pendiente de aprobación de
 * Gerencia en vez de activarlo automáticamente — ver `project_billing_settings`.
 */
export const issueProjectPaymentMilestoneInvoiceSchema = z.object({
  folio: nonEmptyTrimmed(50, 'El folio'),
  issuedAt: z.iso.date(),
  /** Vencimiento del pago. Sin valor: emisión + `PROJECT_PAYMENT_DEFAULT_TERM_DAYS`. */
  dueAt: z.iso.date().optional(),
  attachmentName: z.string().trim().max(255).optional(),
  pauseForManagementApproval: z.boolean().optional(),
});
export type IssueProjectPaymentMilestoneInvoiceInput = z.infer<typeof issueProjectPaymentMilestoneInvoiceSchema>;

export const markProjectPaymentMilestonePaidSchema = z.object({
  paidAt: z.iso.date(),
  attachmentName: z.string().trim().max(255).optional(),
});
export type MarkProjectPaymentMilestonePaidInput = z.infer<typeof markProjectPaymentMilestonePaidSchema>;

export const PAYMENT_RECEIPT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const;
export type PaymentReceiptMimeType = (typeof PAYMENT_RECEIPT_MIME_TYPES)[number];
export const MAX_PAYMENT_RECEIPT_BYTES = 5 * 1024 * 1024;

/** Gerencia/PMO corrige la fecha del Hito 0 ya registrado — no reabre ni cambia el estado del proyecto. */
export const correctProjectHito0DateSchema = z.object({ date: z.iso.date() });
export type CorrectProjectHito0DateInput = z.infer<typeof correctProjectHito0DateSchema>;

/**
 * Interruptor global de Hito 0 — fila única (`project_billing_settings`).
 * Lo controla Gerencia (`admin`/`pmo`, `projects:manage`); Finanzas
 * (`billing:read`) solo lo ve, informativo.
 */
export const projectBillingSettingsSchema = z.object({
  autoActivateFirstPayment: z.boolean(),
  updatedAt: isoDateTimeSchema.nullable(),
});
export type ProjectBillingSettings = z.infer<typeof projectBillingSettingsSchema>;

export const updateProjectBillingSettingsSchema = z.object({ autoActivateFirstPayment: z.boolean() });
export type UpdateProjectBillingSettingsInput = z.infer<typeof updateProjectBillingSettingsSchema>;

/**
 * Umbrales de Retraso (puntos de avance esperado − real) del semáforo — los mismos en el dashboard, el
 * listado, la ficha y el portal cliente.
 */
export const PROJECT_PROGRESS_DELAY_ALERT = 10;
export const PROJECT_PROGRESS_DELAY_CRITICAL = 20;

export type ProjectDelayLevel = 'on_track' | 'alert' | 'critical';

export function projectDelayLevel(delay: number | null): ProjectDelayLevel {
  if (delay == null) return 'on_track';
  if (delay >= PROJECT_PROGRESS_DELAY_CRITICAL) return 'critical';
  if (delay >= PROJECT_PROGRESS_DELAY_ALERT) return 'alert';
  return 'on_track';
}

/**
 * Avance del proyecto — tres números que responden preguntas distintas y nunca se infieren uno del
 * otro: cuánto se hizo (`actual`), cuánto debería estar hecho hoy (`expected`) y cuánto costó
 * (`consumption`). Se calcula desde las tareas y entregas de sus fases, ponderadas por HH estimadas
 * (una entrega pesa como una tarea promedio de su fase); solo las tareas y entregas Aprobadas suman al
 * real. La base es, por fase, el mayor entre la suma de pesos de sus ítems y las HH estimadas de la
 * fase — así un plan cargado a medias no marca 100%.
 */
export const projectProgressSchema = z.object({
  /** % de la base en tareas y entregas Aprobadas. `null` = sin plan cargado (ninguna fase con tareas ni entregas). */
  actual: z.number().int().nullable(),
  /** % de la base en tareas y entregas cuya fecha ya pasó. `null` junto con `actual`. */
  expected: z.number().int().nullable(),
  /** HH aprobadas / HH vendidas, en %. Puede superar 100. `null` sin HH vendidas. */
  consumption: z.number().int().nullable(),
  /** `expected − actual`, en puntos. `null` sin plan, o con el proyecto detenido y el reloj pausado. */
  delay: z.number().int().nullable(),
  /** HH de tareas y entregas cargadas / HH estimadas de las fases, en %. `null` si ninguna fase tiene HH estimadas. */
  planCoverage: z.number().int().nullable(),
  /** Alguna fase con plan no tiene HH estimadas en ninguna tarea: su parte se calculó por cantidad de tareas y entregas. */
  estimatedByCount: z.boolean(),
});
export type ProjectProgress = z.infer<typeof projectProgressSchema>;

export const projectSummarySchema = z.object({
  id: uuidSchema,
  name: z.string(),
  slug: z.string(),
  client: z.object({ id: uuidSchema, companyName: z.string() }).nullable(),
  type: projectTypeSchema,
  salesStage: projectSalesStageSchema.nullable(),
  /** Solo se informa a roles comerciales autorizados, puede venir null para otros usuarios. */
  quotationStatus: projectQuotationListStatusSchema.nullish(),
  status: projectStatusSchema,
  phase: projectPhaseSchema.nullable(),
  priority: projectPrioritySchema.nullable(),
  leader: z.object({ id: uuidSchema, fullName: z.string() }).nullable(),
  /** Responsable comercial — es quien figura como "Responsable Kabeli" ante el cliente (el líder es otro rol). */
  commercialManager: z.object({ id: uuidSchema, fullName: z.string() }).nullable(),
  soldHours: z.number(),
  usedHours: z.number(),
  /** Colaboradores con una fila en `project_team_members` (personas asignadas a trabajar en el proyecto). */
  assignedMemberCount: z.number().int(),
  /** Suma de `assignedHours` de todos los miembros asignados — "HH Planificación" del proyecto. */
  plannedHours: z.number(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  progress: projectProgressSchema,
  supportPlanDescription: z.string().nullable(),
  /**
   * Tipo del contrato de soporte del proyecto (`support_plans.plan_type`, el vigente o el más reciente) —
   * es lo que se muestra como "Tipo de Soporte". Mismos valores que `supportPlanTypeSchema` (no se importa:
   * `support-plan.contract` ya importa este archivo). `null` si no es soporte o no tiene contrato.
   */
  supportPlanType: z.enum(['monthly', 'bundle', 'on_demand']).nullable(),
  supportHours: z.number(),
  /** Habilitado por el líder del proyecto/equipo — sin esto, las horas cargadas contra este proyecto no pueden marcarse como horas extra. */
  allowsOvertime: z.boolean(),
  /** Proyecto interno (de la propia empresa): sin facturación, montos ni correos de cobro — ver `projects.is_internal`. */
  isInternal: z.boolean(),
  createdAt: isoDateTimeSchema,
});
export type ProjectSummary = z.infer<typeof projectSummarySchema>;

// La ficha de soporte toma el tipo del contrato de `useSupportPlanSummary`, así que el detalle no lo trae.
export const projectDetailSchema = projectSummarySchema.omit({ supportPlanType: true }).extend({
  developer: z.object({ id: uuidSchema, fullName: z.string() }).nullable(),
  /** Contacto principal DE ESTE PROYECTO (v1: `proyecto.id_contacto`) — puede diferir del contacto general del cliente. */
  primaryContact: clientContactSchema.nullable(),
  estimatedDeliveryDate: z.string().nullable(),
  overtimeRateUf: z.number(),
  /** Igual criterio que el resto de los flags "puede gestionar" — no basta con `projects:manage`, ver `GetProjectUseCase`. */
  canAuthorizeOvertime: z.boolean(),
  quotationLink: z.string().nullable(),
  contractLink: z.string().nullable(),
  additionalLinks: z.string().nullable(),
  /** Motivo declarado mientras `status = 'on_hold'`. */
  onHoldReason: z.string().nullable(),
  /** Si está activo, mientras el proyecto esté detenido no se evalúa el Retraso (`progress.delay = null`). */
  stopsClock: z.boolean(),
  scopeNotes: z.string().nullable(),
  deliveryDocumentation: z.string().nullable(),
  /** Tab "Extras" — Accesos y enlaces. Solo se muestran/editan en la ficha interna, no en el portal cliente. */
  demoLink: z.string().nullable(),
  testEnvironmentLink: z.string().nullable(),
  figmaLink: z.string().nullable(),
  documentationLink: z.string().nullable(),
  /** Tab "Extras" — Datos de impacto en el negocio (antes/después de automatizar), declarados por el líder. */
  impactBeforeHours: z.number().nullable(),
  impactBeforePeople: z.string().nullable(),
  impactBeforeDuration: z.string().nullable(),
  impactBeforeModality: z.string().nullable(),
  impactAfterHours: z.number().nullable(),
  impactAfterPeople: z.string().nullable(),
  impactAfterDuration: z.string().nullable(),
  impactAfterModality: z.string().nullable(),
  /** Tab "Extras" — Métricas QA de la etapa de pruebas, declaradas por el líder. */
  qaTestingStartDate: z.string().nullable(),
  qaTestingEndDate: z.string().nullable(),
  qaEvaluatedModule: z.string().nullable(),
  qaPlannedTests: z.number().int().nullable(),
  qaExecutedTests: z.number().int().nullable(),
  qaFailedTests: z.number().int().nullable(),
  /** "Avance del periodo" del portal cliente — narrativa de logros declarada por el líder, igual criterio que impacto/QA. */
  periodReportDate: z.string().nullable(),
  periodReportAchievements: z.array(z.string()).nullable(),
  /** Fecha de la hora aprobada más reciente del proyecto — "actualizado al" de la tarjeta de horas. `null` si no tiene ninguna. */
  usedHoursUpdatedAt: z.string().nullable(),
  /**
   * Última acción del líder (PM) sobre este proyecto — "Última actualización" del portal cliente.
   * Sale de la auditoría del proyecto y de las entradas de bitácora que escribió. `null` sin líder
   * o si nunca hizo nada sobre el proyecto.
   */
  leaderLastActivityAt: isoDateTimeSchema.nullable(),
  /**
   * Horas aprobadas registradas antes del día del Hito 0 — fase
   * "Prospecto/Cotización" del documento de Leslie. Ya están incluidas en
   * `usedHours` (suman al consumo total, la cotización ya las considera);
   * este campo solo las separa para mostrarlas aparte. Sin Hito 0 todavía,
   * es igual a `usedHours` completo.
   */
  prospectPhaseHours: z.number(),
  /**
   * HH históricas de la Fase 0. Antes del traspaso: consumo aprobado actual;
   * después: foto inmutable de consumo al traspasar la primera cotización.
   * Ya están en usedHours y nunca se suman otra vez a soldHours.
   */
  phaseZeroHours: z.number().nonnegative().default(0),
  /** Registros reales creados antes del primer traspaso (sin duplicar consumo). */
  phaseZeroEntries: z.array(z.object({
    id: uuidSchema, date: z.iso.date(), recordedAt: isoDateTimeSchema,
    userName: z.string(), activity: z.string(), description: z.string(),
    taskName: z.string().nullable(), hours: z.number().nonnegative(),
    status: z.enum(['pending', 'approved', 'rejected']),
    teamId: uuidSchema.nullable(), teamName: z.string().nullable(),
    teamAttribution: z.enum(['explicit', 'current_membership', 'unassigned']),
  })).default([]),
  phaseZeroEntriesTruncated: z.boolean().default(false),
  /** Monto total del contrato — base del % de cada tramo. */
  contractAmount: z.number().nullable(),
  /** Moneda de todos los tramos de pago del proyecto. */
  contractCurrency: projectContractCurrencySchema,
  /** "Facturación" del portal cliente — cronograma de tramos de pago. */
  paymentMilestones: z.array(projectPaymentMilestoneSchema),
  /** true si Hito 0 quedó pausado esperando que Gerencia active el proyecto a mano. */
  pendingManagementApproval: z.boolean(),
  /** Fecha del Hito 0 (kickoff) — `null` si el proyecto nunca se activó. Editable por Gerencia/PMO. */
  hito0At: isoDateTimeSchema.nullable(),
  /** Qué disparó el Hito 0 — `null` junto con `hito0At`. */
  hito0Source: projectHito0SourceSchema.nullable(),
  /** Motivo/referencia del Hito 0 manual — solo cuando `hito0Source === 'manual'`. */
  hito0Reason: z.string().nullable(),
  teams: z.array(projectTeamSchema),
  members: z.array(projectTeamMemberSchema),
  observations: z.array(projectObservationSchema),
  modules: z.array(projectModuleSchema),
  legacyId: z.number().int().nullable(),
  updatedAt: isoDateTimeSchema,
});
export type ProjectDetail = z.infer<typeof projectDetailSchema>;

// Solo datos operativos. Quedan fuera cotizaciones, facturación y contactos.
export const collaboratorProjectSummarySchema = projectSummarySchema.pick({
  id: true, name: true, slug: true, type: true, status: true, phase: true,
  client: true, leader: true, startDate: true, endDate: true, progress: true,
}).extend({ weekHours: z.number().nonnegative() });
export type CollaboratorProjectSummary = z.infer<typeof collaboratorProjectSummarySchema>;
export const collaboratorProjectsResponseSchema = pageSchema(collaboratorProjectSummarySchema);
export type CollaboratorProjectsResponse = z.infer<typeof collaboratorProjectsResponseSchema>;

export const collaboratorProjectEventSchema = z.object({
  id: uuidSchema, date: z.iso.date(), createdAt: isoDateTimeSchema,
  userName: z.string(), moduleName: z.string().nullable(),
  activity: z.string(), description: z.string(), hours: z.number().nonnegative(),
  hasBlocker: z.boolean(), blockerDescription: z.string().nullable(),
  /** Solo aprobados o bloqueos pendientes de aprobación; nunca rechazados. */
  status: z.enum(['approved', 'pending']),
});
export type CollaboratorProjectEvent = z.infer<typeof collaboratorProjectEventSchema>;

export const collaboratorProjectDetailSchema = collaboratorProjectSummarySchema.omit({ weekHours: true }).extend({
  estimatedDeliveryDate: z.string().nullable(),
  /** Líder del equipo necesario para el drawer, sin datos comerciales ni de gestión. */
  teams: z.array(projectTeamSchema.pick({ teamId: true, leader: true })),
  modules: z.array(projectModuleSchema),
  observations: z.array(projectObservationSchema),
  events: z.array(collaboratorProjectEventSchema),
  activityTruncated: z.boolean(),
});
export type CollaboratorProjectDetail = z.infer<typeof collaboratorProjectDetailSchema>;


/** Equipo asignado desde la creación del proyecto — ver `project_teams` (v1: `equipo_proyecto`). */
export const createProjectTeamAssignmentSchema = z.object({
  teamId: uuidSchema,
  leaderUserId: uuidSchema.nullish(),
  /** Tope de colaboradores del equipo en el proyecto. Vacío = sin tope (no 0: `coerce` convertiría '' en 0). */
  memberCount: z.preprocess(
    (value) => (value === '' ? null : value),
    z.coerce.number().int().min(1, 'El N° de colaboradores debe ser al menos 1 (o déjalo vacío).').nullish(),
  ),
  assignedHours: z.coerce.number().min(0).nullish(),
});
export type CreateProjectTeamAssignmentInput = z.infer<typeof createProjectTeamAssignmentSchema>;

export const createProjectSchema = z
  .object({
    name: nonEmptyTrimmed(300, 'El nombre del proyecto'),
    clientId: uuidSchema.nullish(),
    type: projectTypeSchema,
    salesStage: projectSalesStageSchema.nullish(),
    /** Subconjunto de `PROJECT_STATUSES` con sentido al crear — igual que "Estado" en la v1 (Activo/No iniciado/Detenido). */
    status: z.enum(['draft', 'active', 'on_hold']).nullish(),
    phase: projectPhaseSchema.nullish(),
    priority: projectPrioritySchema.nullish(),
    leaderUserId: uuidSchema.nullish(),
    developerUserId: uuidSchema.nullish(),
    commercialManagerUserId: uuidSchema.nullish(),
    startDate: z.iso.date().nullish(),
    estimatedDeliveryDate: z.iso.date().nullish(),
    soldHours: z.coerce.number().min(0).default(0),
    supportPlanDescription: z.string().trim().max(2000).optional(),
    supportHours: z.coerce.number().min(0).default(0),
    quotationLink: z.string().trim().max(500).optional(),
    contractLink: z.string().trim().max(500).optional(),
    additionalLinks: z.string().trim().max(500).optional(),
    teams: z.array(createProjectTeamAssignmentSchema).max(20).default([]),
    /** Proyecto interno — solo `type='development'`. Sin plan de pago ni monto: se ignoran `contractAmount`/`paymentMilestones`. */
    isInternal: z.boolean().default(false),
    contractAmount: z.coerce.number().min(0).nullish(),
    contractCurrency: projectContractCurrencySchema.optional(),
    /** Plan de pago — solo `type='development'`. Sin valor: el cronograma mínimo Inicio 50% + Marcha blanca 50%. */
    paymentMilestones: z.array(projectPaymentPlanItemSchema).max(60).optional(),
    /**
     * Contrato de soporte completo — solo para `type='support'`. Un proyecto
     * de soporte creado desde cero (sin un proyecto de desarrollo terminado
     * previo que consolidar) configura aquí mismo su contrato: se crea el
     * proyecto y su `support_plans` juntos, enlazados directamente (no vía
     * `support_plan_projects`, que es solo para consolidar proyectos ya
     * existentes — ver `CreateSupportPlanUseCase`).
     *
     * Enums duplicados a propósito como literales (en vez de importar desde
     * `tickets/support-plan.contract.ts`): ese archivo ya importa
     * `projectStatusSchema` desde este mismo archivo, así que importar en
     * sentido contrario crearía un ciclo dentro de `@kora/contracts`.
     */
    supportPlanType: z.enum(['monthly', 'bundle', 'on_demand']).optional(),
    /** Override del contacto principal del cliente para este contrato — mismo campo que `CreateSupportPlanInput.primaryContactId`, duplicado aquí por el mismo motivo que los demás `support*` (evitar el ciclo con `tickets/support-plan.contract.ts`). */
    primaryContactId: uuidSchema.nullish(),
    supportSurplusPolicy: z.enum(['accumulate', 'expire']).optional(),
    supportPlanValueUf: z.coerce.number().min(0).optional(),
    /** Solo bolsa: valor total de la bolsa — mismo campo que `CreateSupportPlanInput.bundleValueUf`. */
    supportBundleValueUf: z.coerce.number().min(0).optional(),
    supportExtraHourValueUf: z.coerce.number().min(0).optional(),
    /** Moneda del contrato — gobierna los dos valores de arriba pese al sufijo heredado. Mismo enum duplicado que `supportPlanType` y por el mismo motivo (evitar el ciclo con `tickets/support-plan.contract.ts`). */
    supportCurrency: z.enum(['UF', 'CLP', 'USD']).optional(),
    supportDueDayOfMonth: z.coerce.number().int().min(1).max(31).optional(),
    supportTargetHoursCritical: z.coerce.number().min(0).optional(),
    supportTargetHoursHigh: z.coerce.number().min(0).optional(),
    supportTargetHoursMedium: z.coerce.number().min(0).optional(),
    supportTargetHoursLow: z.coerce.number().min(0).optional(),
  })
  .refine((data) => data.type !== 'development' || data.salesStage, {
    message: 'Los proyectos de desarrollo requieren una etapa comercial.',
    path: ['salesStage'],
  })
  .refine((data) => data.type !== 'development' || data.salesStage === 'approved' || data.status !== 'active', {
    message: 'Solo un proyecto aprobado puede estar Activo.',
    path: ['status'],
  })
  /** Desde que se crea, al proyecto de desarrollo se le pueden cargar horas — necesita un líder que las apruebe. */
  .refine((data) => data.type !== 'development' || data.leaderUserId, {
    message: 'Selecciona el líder a cargo del proyecto.',
    path: ['leaderUserId'],
  })
  .refine(
    (data) =>
      data.type !== 'development' ||
      (data.salesStage !== 'prospect' && data.salesStage !== 'quoted') ||
      data.commercialManagerUserId,
    {
      message: 'Selecciona el responsable comercial del proyecto.',
      path: ['commercialManagerUserId'],
    },
  )
  .refine((data) => data.type === 'development' || !data.isInternal, {
    message: 'Solo un proyecto de desarrollo puede ser interno.',
    path: ['isInternal'],
  })
  .refine((data) => data.type !== 'support' || data.supportPlanType, {
    message: 'Los proyectos de soporte requieren un tipo de contrato.',
    path: ['supportPlanType'],
  });
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const updateProjectSchema = z.object({
  name: nonEmptyTrimmed(300, 'El nombre del proyecto').optional(),
  clientId: uuidSchema.nullish(),
  /** Contacto principal DE ESTE PROYECTO (v1: `proyecto.id_contacto`) — puede diferir del contacto del cliente. Antes solo se fijaba al crear un contrato de soporte (`SupportPlan.primaryContactId`, un concepto distinto); esto lo habilita para cualquier proyecto. */
  primaryContactId: uuidSchema.nullish(),
  salesStage: projectSalesStageSchema.nullish(),
  phase: projectPhaseSchema.nullish(),
  priority: projectPrioritySchema.nullish(),
  leaderUserId: uuidSchema.nullish(),
  developerUserId: uuidSchema.nullish(),
  commercialManagerUserId: uuidSchema.nullish(),
  startDate: z.iso.date().nullish(),
  endDate: z.iso.date().nullish(),
  estimatedDeliveryDate: z.iso.date().nullish(),
  soldHours: z.coerce.number().min(0).optional(),
  /** Motivo obligatorio al cambiar HH vendidas una vez registrado el Hito 0. No se persiste como columna. */
  soldHoursChangeReason: z.string().trim().max(2000).optional(),
  supportPlanDescription: z.string().trim().max(2000).optional(),
  supportHours: z.coerce.number().min(0).optional(),
  quotationLink: z.string().trim().max(500).optional(),
  contractLink: z.string().trim().max(500).optional(),
  onHoldReason: z.string().trim().max(2000).nullish(),
  stopsClock: z.boolean().optional(),
  scopeNotes: z.string().trim().max(2000).nullish(),
  deliveryDocumentation: z.string().trim().max(500).nullish(),
  demoLink: z.string().trim().max(500).nullish(),
  testEnvironmentLink: z.string().trim().max(500).nullish(),
  figmaLink: z.string().trim().max(500).nullish(),
  documentationLink: z.string().trim().max(500).nullish(),
  impactBeforeHours: z.coerce.number().min(0).nullish(),
  impactBeforePeople: z.string().trim().max(500).nullish(),
  impactBeforeDuration: z.string().trim().max(500).nullish(),
  impactBeforeModality: z.string().trim().max(500).nullish(),
  impactAfterHours: z.coerce.number().min(0).nullish(),
  impactAfterPeople: z.string().trim().max(500).nullish(),
  impactAfterDuration: z.string().trim().max(500).nullish(),
  impactAfterModality: z.string().trim().max(500).nullish(),
  qaTestingStartDate: z.iso.date().nullish(),
  qaTestingEndDate: z.iso.date().nullish(),
  qaEvaluatedModule: z.string().trim().max(300).nullish(),
  qaPlannedTests: z.coerce.number().int().min(0).nullish(),
  qaExecutedTests: z.coerce.number().int().min(0).nullish(),
  qaFailedTests: z.coerce.number().int().min(0).nullish(),
  periodReportDate: z.iso.date().nullish(),
  periodReportAchievements: z.array(z.string().trim().max(500)).max(20).nullish(),
  /** Agregar/quitar equipos y editar líder/colaboradores/horas de los ya asignados — la lista reemplaza a la actual. */
  teams: z.array(createProjectTeamAssignmentSchema).max(20).optional(),
  /** Marcar interno no borra el plan de pago: sus tramos quedan guardados pero fuera de Facturación y sin avisos, y vuelven si se desmarca. */
  isInternal: z.boolean().optional(),
  contractAmount: z.coerce.number().min(0).nullish(),
  contractCurrency: projectContractCurrencySchema.optional(),
  /** Plan de pago completo — la lista reemplaza a la actual (ver `projectPaymentPlanItemSchema`). */
  paymentMilestones: z.array(projectPaymentPlanItemSchema).max(60).optional(),
});
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

/**
 * Subconjunto de `updateProjectSchema` para la pestaña "Extras" (accesos,
 * impacto de negocio, métricas QA) — endpoint propio, no `projects:manage`:
 * mismo criterio que `setProjectOvertimeAuthorizationSchema`, el líder de
 * proyecto/equipo también puede editar estos campos de bajo riesgo en su
 * propio proyecto, sin abrir el resto de `PATCH /projects/:id` (cliente,
 * líder, horas vendidas, equipos).
 */
export const updateProjectExtrasSchema = updateProjectSchema.pick({
  demoLink: true,
  testEnvironmentLink: true,
  figmaLink: true,
  documentationLink: true,
  impactBeforeHours: true,
  impactBeforePeople: true,
  impactBeforeDuration: true,
  impactBeforeModality: true,
  impactAfterHours: true,
  impactAfterPeople: true,
  impactAfterDuration: true,
  impactAfterModality: true,
  qaTestingStartDate: true,
  qaTestingEndDate: true,
  qaEvaluatedModule: true,
  qaPlannedTests: true,
  qaExecutedTests: true,
  qaFailedTests: true,
  periodReportDate: true,
  periodReportAchievements: true,
});
export type UpdateProjectExtrasInput = z.infer<typeof updateProjectExtrasSchema>;

export const changeProjectStatusSchema = z.object({
  status: projectStatusSchema,
  /**
   * Obligatorio solo para el Hito 0 manual: activar a mano (sin factura) un
   * proyecto `development`/`approved` que estaba `draft` — ver
   * `ChangeProjectStatusUseCase`. Se ignora en cualquier otra transición.
   */
  reason: z.string().trim().max(2000).optional(),
});
export type ChangeProjectStatusInput = z.infer<typeof changeProjectStatusSchema>;

export const setProjectOvertimeAuthorizationSchema = z.object({ allowsOvertime: z.boolean() });
export type SetProjectOvertimeAuthorizationInput = z.infer<typeof setProjectOvertimeAuthorizationSchema>;

export const assignProjectTeamMemberSchema = z.object({
  teamMemberId: uuidSchema,
  activity: z.string().trim().max(500).optional(),
  assignedHours: z.coerce.number().min(0).default(0),
});
export type AssignProjectTeamMemberInput = z.infer<typeof assignProjectTeamMemberSchema>;

export const updateProjectTeamMemberSchema = z.object({
  activity: z.string().trim().max(500).nullish(),
  assignedHours: z.coerce.number().min(0).optional(),
});
export type UpdateProjectTeamMemberInput = z.infer<typeof updateProjectTeamMemberSchema>;

export const addProjectObservationSchema = z.object({
  /** El compositor rápido de la pestaña Observaciones no elige tipo: queda 'observacion'. */
  type: projectObservationTypeSchema.default('observacion'),
  title: z.string().trim().max(200).optional(),
  message: nonEmptyTrimmed(4000, 'El mensaje'),
  date: z.iso.date().optional(),
  moduleId: uuidSchema.nullish(),
});
export type AddProjectObservationInput = z.infer<typeof addProjectObservationSchema>;

export const updateProjectObservationSchema = z.object({
  message: nonEmptyTrimmed(4000, 'El mensaje'),
});
export type UpdateProjectObservationInput = z.infer<typeof updateProjectObservationSchema>;

/** Aprobar/rechazar/cerrar/reabrir — transición de `status` sin tocar el mensaje. Ver `PROJECT_OBSERVATION_ALLOWED_TRANSITIONS`. */
export const resolveProjectObservationSchema = z.object({
  status: projectObservationStatusSchema,
});
export type ResolveProjectObservationInput = z.infer<typeof resolveProjectObservationSchema>;

export const projectSortFieldSchema = z.enum([
  'name',
  'status',
  'salesStage',
  'quotationStatus',
  'stage',
  'kind',
  'priority',
  'createdAt',
  'client',
  'leader',
  'startDate',
  'endDate',
  'progress',
  'soldHours',
  'usedHours',
  'remainingHours',
  'supportHours',
  'supportPlan',
  'deviationHours',
]);
export type ProjectSortField = z.infer<typeof projectSortFieldSchema>;

/** Rango de fechas `YYYY-MM-DD..YYYY-MM-DD` (sin comas: `arrayQueryParam` separa por coma). */
export const projectPeriodSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2}$/, 'Período inválido.')
  .transform((value) => {
    const [from = '', to = ''] = value.split('..');
    return { from, to };
  });
export type ProjectPeriod = z.infer<typeof projectPeriodSchema>;

export const listProjectsQuerySchema = paginationQuerySchema.extend({
  /** Selector de HH Prospecto: lista todos los prospectos, nunca proyectos aprobados. */
  hourEntryProspects: z.literal('true').optional(),
  search: z.string().trim().max(120).optional(),
  type: projectTypeSchema.optional(),
  status: arrayQueryParam(projectStatusSchema),
  phase: arrayQueryParam(projectPhaseSchema),
  salesStage: arrayQueryParam(projectSalesStageSchema),
  quotationStatus: arrayQueryParam(projectQuotationListStatusSchema),
  /** "Tipo de proyecto" (filtro Tipo de proyecto de la tab Desarrollo) — ver `PROJECT_KINDS`. */
  kind: arrayQueryParam(projectKindSchema),
  /** Acepta id o slug: la ficha de cliente filtra por el `clientId` de la URL, que ahora es el slug del cliente — se resuelve a UUID en `ListProjectsUseCase`. */
  clientId: z.string().optional(),
  /** Varios clientes por UUID (filtro Cliente del gráfico resumen). */
  clientIds: arrayQueryParam(uuidSchema),
  /** Proyectos cuyo rango Inicio–Fin se cruza con alguno de estos períodos (filtro Período/Detalle del gráfico resumen). */
  period: arrayQueryParam(projectPeriodSchema),
  leaderUserId: arrayQueryParam(uuidSchema),
  /** Filtra a los proyectos donde el usuario indicado participa (líder, desarrollador o miembro). */
  assignedToUserId: uuidSchema.optional(),
  /** Filtra a los proyectos con al menos un miembro de este equipo asignado. Acepta id o slug — ver `clientId`. */
  teamId: z.string().optional(),
  sortField: projectSortFieldSchema.default('createdAt'),
  sortDirection: sortDirectionSchema.default('desc'),
});
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;

export const listProjectsResponseSchema = pageSchema(projectSummarySchema);
export type ListProjectsResponse = z.infer<typeof listProjectsResponseSchema>;
