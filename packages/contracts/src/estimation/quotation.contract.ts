import { z } from 'zod';
import { estimationAnalysisArtifactSchema } from './analysis-artifact.contract';
import { quotationReferenceEdtSchema } from './quotation-reference-edt.contract';
import { estimationPocProposalSchema, submitEstimationAnswerSchema, estimationQuestionSchema } from './estimation.contract';
import { isoDateTimeSchema, nonEmptyTrimmed, uuidSchema } from '../common/primitives';

/**
 * Modelo persistente de cotización. Separado de los estados PoC de IA y de los
 * proyectos en ejecución: ninguna edición de borrador modifica Proyectos.
 */
/**
 * La etapa comercial no equivale al estado operativo. En BD existen proyectos
 * prospect/quoted que ya están active: se permite preparar borradores
 * comerciales INDEPENDIENTES, sin alterar las HH, equipos ni facturación.
 *
 * La creación de versiones también procede en proyectos comerciales
 * aprobados que siguen activos. Reemplazar un roadmap ejecutado requiere un
 * traspaso separado, auditado; crear la versión nunca lo altera.
 * Los estados detenidos/finalizados/cancelados son de consulta.
 */
export interface QuotationEligibilityProject {
  readonly type: 'development' | 'support';
  readonly salesStage: 'prospect' | 'quoted' | 'approved' | null;
  readonly status: 'draft' | 'active' | 'on_hold' | 'finished' | 'cancelled';
}

export function isQuotationDraftEligibleProject(project: QuotationEligibilityProject): boolean {
  return project.type === 'development' &&
    (project.salesStage === 'prospect' || project.salesStage === 'quoted' || project.salesStage === 'approved') &&
    (project.status === 'draft' || project.status === 'active');
}

export const QUOTATION_VERSION_STATUSES = ['draft', 'sent', 'approved'] as const;
export const quotationVersionStatusSchema = z.enum(QUOTATION_VERSION_STATUSES);
export const QUOTATION_VERSION_ORIGINS = ['manual', 'copy', 'ai'] as const;
export const quotationVersionOriginSchema = z.enum(QUOTATION_VERSION_ORIGINS);
export const QUOTATION_CURRENCIES = ['UF', 'CLP', 'USD'] as const;
export const quotationCurrencySchema = z.enum(QUOTATION_CURRENCIES);
export const QUOTATION_TAXES = ['iva19', 'igv18', 'exempt'] as const;
export const quotationTaxSchema = z.enum(QUOTATION_TAXES);

export const quotationTeamDraftSchema = z.object({
  teamId: uuidSchema,
  collaborators: z.number().int().min(1).max(100),
  unit: z.enum(['day', 'week']),
  duration: z.number().min(0).max(520),
  hoursPerWeek: z.number().min(0).max(168),
  dedicationPercent: z.number().min(0).max(100),
});
export const quotationPhaseTeamHoursSchema = z.object({
  teamId: uuidSchema,
  hours: z.number().min(0).max(1000000),
});
/** Inicios y duraciones comerciales en incrementos de media semana. */
export const quotationPhaseStartWeekSchema = z.number().min(1).max(520.5)
  .refine((value) => Number.isInteger(value * 2), 'Usa incrementos de 0,5 semana.');
export const quotationPhaseDurationWeeksSchema = z.number().min(0.5).max(520)
  .refine((value) => Number.isInteger(value * 2), 'Usa incrementos de 0,5 semana.');

export const quotationPhaseDraftSchema = z.object({
  name: nonEmptyTrimmed(300, 'El nombre de fase'),
  startWeek: quotationPhaseStartWeekSchema,
  durationWeeks: quotationPhaseDurationWeeksSchema,
  teamHours: z.array(quotationPhaseTeamHoursSchema).max(100),
});
export const quotationExternalCostSchema = z.object({
  description: nonEmptyTrimmed(500, 'La descripción del costo'),
  amount: z.number().min(0).max(1000000000),
  recurrence: z.enum(['once', 'monthly', 'annual']),
});
export const quotationPaymentItemSchema = z.object({
  name: nonEmptyTrimmed(120, 'El nombre del hito'),
  percent: z.number().min(0).max(100),
  trigger: z.enum(['approval', 'phase', 'date']),
  triggerPhase: z.string().max(100).nullish(),
  triggerDate: z.iso.date().nullish(),
});
/** Evidencia de una propuesta Gemini obtenida desde el documento de demostración KDM.
 * Distinta del artefacto EDT: no simula requerimientos ni entregables inexistentes. */
export const quotationAiPocSnapshotSchema = z.object({
  source: z.enum(['kdm_demo', 'drive', 'copied_template']),
  proposal: estimationPocProposalSchema,
  answers: z.array(submitEstimationAnswerSchema),
  dynamicQuestions: z.array(estimationQuestionSchema).max(5).default([]),
  confirmedUnderstanding: z.string().trim().max(4000).nullish(),
  edt: quotationReferenceEdtSchema.nullish(),
  roleTeamIds: z.record(z.string(), uuidSchema).default({}),
  /** Restricción comercial elegida en F03; las asignaciones efectivas quedan en roleTeamIds. */
  selectedTeamIds: z.array(uuidSchema).max(12).default([]),
});
export type QuotationAiPocSnapshot = z.infer<typeof quotationAiPocSnapshotSchema>;

export const quotationDraftDataSchema = z.object({
  mode: z.enum(['team', 'phases']).default('team'),
  teams: z.array(quotationTeamDraftSchema).max(100).default([]),
  phases: z.array(quotationPhaseDraftSchema).max(100).default([]),
  /**
   * Foto histórica cobrable de Fase 0 al crear la versión (o primer guardado
   * de una versión legacy). Ya consumida; no se planifica como HH de la EDT.
   * La API la obtiene del proyecto, no de una edición del cliente.
   */
  phaseZeroBillableHours: z.number().nonnegative().max(100000000).optional(),
  /**
   * HH manuales por WBS y perfil. La EDT original en aiPoc.edt es inmutable;
   * esta lista representa solo diferencias revisables del borrador.
   */
  edtHourAdjustments: z.array(z.object({
    wbs: z.string().trim().min(1).max(40),
    role: z.string().trim().min(1).max(120),
    hours: z.number().positive().max(1000000),
  })).max(240).optional(),
  /** Equipos con jornada editada explícitamente; los borradores IA antiguos
   * parten de 40 HH/semana y 100% sin mutar su EDT original. */
  edtCapacityCustomizedTeamIds: z.array(uuidSchema).max(100).optional(),
  /** Actividades de Gemini excluidas solo del presupuesto comercial; la evidencia IA sigue intacta. */
  edtExcludedWbs: z.array(z.string().trim().min(1).max(40)).max(120).optional(),
  /** Configuración comercial por asignación WBS×perfil, sin modificar Gemini. */
  edtTaskSettings: z.array(z.object({
    wbs: z.string().trim().min(1).max(40),
    role: z.string().trim().min(1).max(120),
    teamId: uuidSchema.optional(),
    fixed: z.boolean().optional(),
  })).max(240).optional(),
  /** Dotación estimada antes de asociar el perfil IA a un equipo Kora. */
  edtRoleCollaborators: z.array(z.object({
    role: z.string().trim().min(1).max(120),
    collaborators: z.number().int().min(1).max(100),
  })).max(100).optional(),
  /** Capas comerciales añadidas por el usuario. Nunca se mezclan con aiPoc.edt. */
  edtCommercialStages: z.array(z.object({
    code: z.string().regex(/^KS-[a-f0-9-]{36}$/),
    name: nonEmptyTrimmed(300, 'El nombre de la fase'),
    startWeek: quotationPhaseStartWeekSchema,
    durationWeeks: quotationPhaseDurationWeeksSchema,
  })).max(100).optional(),
  edtCommercialTasks: z.array(z.object({
    wbs: z.string().regex(/^KT-[a-f0-9-]{36}$/),
    stageCode: z.string().trim().min(1).max(40),
    name: nonEmptyTrimmed(300, 'El nombre de la tarea'),
    /** Texto comercial propio; opcional para tareas existentes creadas antes de I4. */
    description: z.string().trim().max(4000).optional(),
    teamId: uuidSchema,
    hours: z.number().positive().max(1000000),
    fixed: z.boolean().default(false),
  })).max(240).optional(),
  edtTaskNames: z.array(z.object({
    wbs: z.string().trim().min(1).max(40),
    /** Sin role: ajuste comercial anterior para toda la actividad. */
    role: z.string().trim().min(1).max(120).optional(),
    name: nonEmptyTrimmed(300, 'El nombre de la tarea'),
  })).max(240).optional(),
  /** Descripciones editadas por WBS × perfil, sin alterar el texto de Gemini.
   * Un string vacío es una eliminación explícita de la descripción comercial. */
  edtTaskDescriptions: z.array(z.object({
    wbs: z.string().trim().min(1).max(40),
    role: z.string().trim().min(1).max(120),
    description: z.string().trim().max(4000),
  })).max(240).optional(),
  /** Fechas relativas y nombre comercial del tramo, sin mutar las etapas Gemini. */
  edtStageSettings: z.array(z.object({
    stageCode: z.string().trim().min(1).max(40),
    name: nonEmptyTrimmed(300, 'El nombre del módulo'),
    startWeek: quotationPhaseStartWeekSchema,
    durationWeeks: quotationPhaseDurationWeeksSchema,
  })).max(100).optional(),
  /**
   * Calendario de referencia ESTABLE para recalcular dotación en EDT v2.
   * Nunca se rellena desde las duraciones derivadas de una replanificación:
   * nace de aiPoc.edt.stages y solo cambia cuando el usuario edita
   * explícitamente inicio/duración de una fase.
   * Guardado en el snapshot JSON existente (sin migración).
   */
  edtWorkforceReferenceStages: z.array(z.object({
    stageCode: z.string().trim().min(1).max(40),
    startWeek: quotationPhaseStartWeekSchema,
    durationWeeks: quotationPhaseDurationWeeksSchema,
  })).max(100).optional(),
  costs: z.array(quotationExternalCostSchema).max(100).default([]),
  paymentPlan: z.array(quotationPaymentItemSchema).max(100).default([]),
  assumptions: z.array(z.string().trim().max(2000)).max(100).default([]),
  exclusions: z.array(z.string().trim().max(2000)).max(100).default([]),
  sourceRefs: z.array(z.string().trim()).max(100).default([]),
  answers: z.record(z.string(), z.unknown()).default({}),
  /** Snapshot de evidencia de IA o simulación. Nunca se descarta al editar HH. */
  analysis: estimationAnalysisArtifactSchema.nullish(),
  aiPoc: quotationAiPocSnapshotSchema.nullish(),
  analysisProjectionStatus: z.enum(['synced', 'modified']).optional(),
}).superRefine((data, ctx) => {
  const teamIds = data.teams.map((team) => team.teamId);
  if (new Set(teamIds).size !== teamIds.length) {
    ctx.addIssue({ code: 'custom', message: 'Los equipos no pueden repetirse.' });
  }
  for (const phase of data.phases) {
    const used = new Set<string>();
    for (const row of phase.teamHours) {
      if (!teamIds.includes(row.teamId) || used.has(row.teamId)) {
        ctx.addIssue({ code: 'custom', message: 'Las HH de fase deben referir a un equipo único y activo.' });
      }
      used.add(row.teamId);
    }
  }
});
export type QuotationDraftData = z.infer<typeof quotationDraftDataSchema>;

export const createQuotationVersionSchema = z.object({
  sourceVersionId: uuidSchema.optional(),
  sourceProjectId: uuidSchema.optional(),
  simulation: z.object({
    analysis: estimationAnalysisArtifactSchema,
    roleTeamIds: z.record(z.string(), uuidSchema),
  }).optional(),
}).refine((value) => !value.sourceVersionId || !value.simulation, {
  message: 'No se puede copiar y simular una versión simultáneamente.',
}).refine((value) => !value.sourceProjectId || Boolean(value.sourceVersionId), {
  message: 'Se requiere una versión de origen al seleccionar otro proyecto.',
});
export type CreateQuotationVersionInput = z.infer<typeof createQuotationVersionSchema>;

export const updateQuotationDraftSchema = z.object({
  revision: z.number().int().min(1),
  name: nonEmptyTrimmed(200, 'El nombre de versión'),
  hourlyRate: z.number().min(0).max(1000000000).nullable(),
  currency: quotationCurrencySchema,
  tax: quotationTaxSchema,
  draft: quotationDraftDataSchema,
});
export type UpdateQuotationDraftInput = z.infer<typeof updateQuotationDraftSchema>;
/** Transiciones comerciales explícitas; ninguna modificación de borrador equivale
 * a aprobación de cliente, ni aceptar IA modifica el proyecto operativo. */
export const quotationRevisionActionSchema = z.object({
  revision: z.number().int().positive(),
});
export type QuotationRevisionActionInput = z.infer<typeof quotationRevisionActionSchema>;

export const approveClientQuotationSchema = quotationRevisionActionSchema.extend({
  confirmation: z.literal('CLIENTE_APROBO_ESTA_VERSION'),
  /** Obligatoria cuando el cliente aprobó un borrador sin envío registrado. */
  confirmWithoutSend: z.literal(true).optional(),
});
export type ApproveClientQuotationInput = z.infer<typeof approveClientQuotationSchema>;

export const transferApprovedQuotationSchema = quotationRevisionActionSchema.extend({
  confirmation: z.literal('TRASPASAR_COTIZACION_APROBADA'),
});
export type TransferApprovedQuotationInput = z.infer<typeof transferApprovedQuotationSchema>;

export const quotationTransferResultSchema = z.object({
  projectId: uuidSchema,
  versionId: uuidSchema,
  transferredAt: isoDateTimeSchema,
  projectHours: z.number().nonnegative(),
  teamCount: z.number().int().nonnegative(),
  moduleCount: z.number().int().nonnegative(),
  paymentMilestoneCount: z.number().int().nonnegative(),
  /** El traspaso se confirmó, pero la materialización requiere revisión. */
  calendarWarning: z.string().optional(),
});
export type QuotationTransferResult = z.infer<typeof quotationTransferResultSchema>;


export const quotationVersionSchema = z.object({
  id: uuidSchema,
  quotationId: uuidSchema,
  versionNumber: z.number().int().positive(),
  name: z.string(),
  status: quotationVersionStatusSchema,
  origin: quotationVersionOriginSchema,
  aiReviewStatus: z.enum(['pending', 'accepted']).nullable(),
  revision: z.number().int().positive(),
  createdByUserId: uuidSchema,
  hourlyRate: z.number().nullable(),
  currency: quotationCurrencySchema,
  tax: quotationTaxSchema,
  draft: quotationDraftDataSchema,
  totalHours: z.number().min(0),
  netAmount: z.number().min(0).nullable(),
  totalAmount: z.number().min(0).nullable(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type QuotationVersion = z.infer<typeof quotationVersionSchema>;
export const projectQuotationSchema = z.object({
  id: uuidSchema,
  projectId: uuidSchema,
  versions: z.array(quotationVersionSchema),
  transferredVersionId: uuidSchema.nullable().optional(),
  /** Consumo aprobado actual del proyecto; no revaloriza snapshots enviados/aprobados. */
  currentPhaseZeroHours: z.number().nonnegative().optional(),
  /** Timestamp del último evento 'quotation_transferred', no la fecha de edición de la versión. */
  transferredAt: isoDateTimeSchema.nullable().optional(),
});
export type ProjectQuotation = z.infer<typeof projectQuotationSchema>;
