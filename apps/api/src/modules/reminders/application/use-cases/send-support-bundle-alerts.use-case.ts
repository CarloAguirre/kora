import { Inject, Injectable } from '@nestjs/common';
import { LOGGER, ok, type Logger, type Result } from '@kora/core';
import {
  NOTIFICATION_SENDER,
  type NotificationSender,
  type SupportBundleAlertRecipientRole,
} from '../../../../shared/application/ports/notification.port';
import type { UseCase } from '../../../../shared/application/use-case';
import { TICKET_CLIENT_READER, type TicketClientReader } from '../../../tickets/application/ports/ticket-client-reader.port';
import { TICKET_PROJECT_READER, type TicketProjectReader } from '../../../tickets/application/ports/ticket-project-reader.port';
import { SupportPlanSummaryBuilder } from '../../../tickets/application/services/support-plan-summary-builder';
import { resolveSupportPlanName } from '../../../tickets/application/services/support-plan-naming';
import {
  SUPPORT_PLAN_REPOSITORY,
  type SupportPlanRecord,
  type SupportPlanRepository,
} from '../../../tickets/domain/repositories/support-plan.repository';
import { HOUR_REMINDER_READER, type HourReminderReader, type ReminderRecipient } from '../ports/hour-reminder-reader.port';
import { SCHEDULED_JOB_RUN_REGISTRY, type ScheduledJobRunRegistry } from '../ports/scheduled-job-run-registry.port';

/** Se avisa cuando la bolsa lleva consumido este porcentaje (le queda 20% o menos). */
export const SUPPORT_BUNDLE_ALERT_THRESHOLD_PERCENT = 80;

export interface SendSupportBundleAlertsCommand {
  /** "Hoy" en Chile (`YYYY-MM-DD`). */
  readonly today: string;
  readonly dryRun: boolean;
  /**
   * Envía solo a este correo (prueba manual). No mira ni reclama el candado
   * por bolsa: se puede repetir y no le quita el aviso real a nadie.
   */
  readonly onlyEmail?: string | undefined;
}

export interface SupportBundleAlertPreview {
  readonly planPath: string;
  readonly clientName: string;
  readonly planName: string;
  readonly contractedHours: number;
  readonly usedHours: number;
  readonly usedPercent: number;
  /** Ya se avisó por esta bolsa (con estas HH contratadas): la tarea diaria no vuelve a escribir. */
  readonly alreadyAlerted: boolean;
  readonly recipients: ReadonlyArray<{ readonly email: string; readonly roles: readonly SupportBundleAlertRecipientRole[] }>;
}

export interface SendSupportBundleAlertsResult {
  readonly today: string;
  readonly dryRun: boolean;
  /** Bolsas vigentes revisadas. */
  readonly bundles: number;
  /** Bolsas en o sobre el umbral. */
  readonly overThreshold: number;
  /** De esas, las que ya tenían aviso enviado. */
  readonly alreadyAlerted: number;
  /** Bolsas avisadas en esta ejecución. */
  readonly alerted: number;
  readonly sent: number;
  readonly failed: number;
  readonly preview?: readonly SupportBundleAlertPreview[];
}

/** Orden en que se nombran los roles en el correo ("líder del contrato y administrador…"). */
const ROLE_ORDER: readonly SupportBundleAlertRecipientRole[] = ['leader', 'commercial', 'admin'];

/**
 * Aviso de bolsa de soporte por agotarse: cuando una bolsa vigente lleva
 * consumido el 80% de sus HH, se escribe UNA vez a admin/PMO, al responsable
 * comercial del cliente y a los líderes del contrato (ver
 * `HourReminderReader.findSupportPlanStakeholders`).
 *
 * El consumo es el mismo de la ficha del contrato (`SupportPlanSummaryBuilder`):
 * HH aprobadas dentro de la vigencia más las de tickets previos al inicio. Las
 * por aprobar no cuentan hasta que se aprueban.
 *
 * Corre a diario (las horas se aprueban cualquier día) y el "una vez" lo da
 * `scheduled_job_runs`: una fila por bolsa con clave
 * `support_bundle_80:<id>:<HH contratadas>` y como fecha el inicio del
 * contrato. Si se amplía la bolsa (cambian las HH) el aviso vuelve a quedar
 * disponible para cuando la nueva bolsa llegue al 80%; si la bolsa ya estaba
 * sobre el umbral al ampliarse, avisa al día siguiente.
 */
@Injectable()
export class SendSupportBundleAlertsUseCase
  implements UseCase<SendSupportBundleAlertsCommand, SendSupportBundleAlertsResult, never>
{
  constructor(
    @Inject(HOUR_REMINDER_READER) private readonly reader: HourReminderReader,
    @Inject(SUPPORT_PLAN_REPOSITORY) private readonly plans: SupportPlanRepository,
    @Inject(TICKET_CLIENT_READER) private readonly clients: TicketClientReader,
    @Inject(TICKET_PROJECT_READER) private readonly projects: TicketProjectReader,
    private readonly summaries: SupportPlanSummaryBuilder,
    @Inject(SCHEDULED_JOB_RUN_REGISTRY) private readonly runs: ScheduledJobRunRegistry,
    @Inject(NOTIFICATION_SENDER) private readonly notifications: NotificationSender,
    @Inject(LOGGER) private readonly logger: Logger,
  ) {}

  async execute(command: SendSupportBundleAlertsCommand): Promise<Result<SendSupportBundleAlertsResult, never>> {
    const { today, dryRun } = command;
    const onlyEmail = command.onlyEmail?.trim().toLowerCase() || undefined;
    // Mediodía UTC cae en el mismo día en Chile.
    const now = new Date(`${today}T12:00:00Z`);

    // Vigentes hoy: un contrato vencido puede seguir "activo" si nadie lo cerró.
    const bundles = (await this.plans.listAllActive()).filter(
      (plan) =>
        plan.planType === 'bundle' &&
        plan.contractedHours > 0 &&
        toIsoDate(plan.startDate) <= today &&
        (!plan.endDate || toIsoDate(plan.endDate) >= today),
    );
    const clientNames = await this.clients.findCompanyNames(bundles.map((plan) => plan.clientId));
    const admins = await this.reader.findActiveAdminTierUsers();

    let overThreshold = 0;
    let alreadyAlerted = 0;
    let alerted = 0;
    let sent = 0;
    let failed = 0;
    const preview: SupportBundleAlertPreview[] = [];

    for (const plan of bundles) {
      const projectIds = await this.summaries.resolveLinkedProjectIds(plan);
      const summary = await this.summaries.build(plan, projectIds, now);
      const exactPercent = (summary.usedHours / plan.contractedHours) * 100;
      if (exactPercent < SUPPORT_BUNDLE_ALERT_THRESHOLD_PERCENT) continue;
      // Hacia abajo: un 99,6% con horas por usar no debe leerse "100%".
      const usedPercent = Math.floor(exactPercent);
      overThreshold += 1;

      const lock = { jobName: alertKey(plan), runDate: toIsoDate(plan.startDate) };
      const wasAlerted = await this.runs.hasRun(lock.jobName, lock.runDate);
      if (wasAlerted) alreadyAlerted += 1;

      const clientName = clientNames.get(plan.clientId) ?? '';
      // Contratos sin `name`: mismo resorte que la ficha y el panel de Facturación.
      const linkedProjects = plan.name ? [] : await this.projects.findManyByIds(projectIds);
      const planName = resolveSupportPlanName(plan.name, plan.scope, linkedProjects.map((project) => project.name), clientName);
      const recipients = (await this.recipientsFor(plan, admins)).filter(
        (recipient) => !onlyEmail || recipient.email.toLowerCase() === onlyEmail,
      );
      const usedHours = round2(summary.usedHours);

      preview.push({
        planPath: plan.slug || plan.id,
        clientName,
        planName,
        contractedHours: plan.contractedHours,
        usedHours,
        usedPercent,
        alreadyAlerted: wasAlerted,
        recipients: recipients.map((recipient) => ({ email: recipient.email, roles: recipient.roles })),
      });

      if (dryRun || recipients.length === 0) continue;
      if (!onlyEmail) {
        if (wasAlerted) continue;
        // Se reclama antes de enviar: otra instancia de la API no duplica el aviso.
        if (!(await this.runs.tryStart(lock.jobName, lock.runDate))) continue;
      }

      let planSent = 0;
      let planFailed = 0;
      for (const recipient of recipients) {
        try {
          await this.notifications.sendSupportBundleLowBalance({
            recipientEmail: recipient.email,
            recipientFirstName: recipient.firstName,
            recipientRoles: recipient.roles,
            planPath: plan.slug || plan.id,
            clientName,
            planName,
            contractedHours: plan.contractedHours,
            usedHours,
            remainingHours: round2(plan.contractedHours - usedHours),
            usedPercent,
            endDate: plan.endDate ? toIsoDate(plan.endDate) : null,
            extraHourValue: plan.extraHourValueUf,
            currency: plan.currency,
          });
          planSent += 1;
        } catch (error) {
          planFailed += 1;
          this.logger.error('[recordatorios] No se pudo enviar el aviso de bolsa por agotarse', {
            planId: plan.id,
            userId: recipient.userId,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
      alerted += 1;
      sent += planSent;
      failed += planFailed;
      if (!onlyEmail) {
        await this.runs.finish(lock.jobName, lock.runDate, { usedHours, usedPercent, sent: planSent, failed: planFailed });
      }
    }

    return ok({
      today,
      dryRun,
      bundles: bundles.length,
      overThreshold,
      alreadyAlerted,
      alerted,
      sent,
      failed,
      ...(dryRun ? { preview } : {}),
    });
  }

  /** Admin/PMO + líderes + comercial del cliente, sin repetir a quien cumple varios roles. */
  private async recipientsFor(
    plan: SupportPlanRecord,
    admins: readonly ReminderRecipient[],
  ): Promise<Array<ReminderRecipient & { roles: SupportBundleAlertRecipientRole[] }>> {
    const stakeholders = await this.reader.findSupportPlanStakeholders(plan.id);
    const users = await this.reader.findActiveUsersByIds([...stakeholders.leaderUserIds, ...stakeholders.commercialUserIds]);
    const byId = new Map(users.map((user) => [user.userId, user]));

    const recipients = new Map<string, ReminderRecipient & { roles: SupportBundleAlertRecipientRole[] }>();
    const add = (user: ReminderRecipient | undefined, role: SupportBundleAlertRecipientRole) => {
      if (!user) return;
      const existing = recipients.get(user.userId) ?? { ...user, roles: [] };
      if (!existing.roles.includes(role)) existing.roles.push(role);
      recipients.set(user.userId, existing);
    };
    for (const id of stakeholders.leaderUserIds) add(byId.get(id), 'leader');
    for (const id of stakeholders.commercialUserIds) add(byId.get(id), 'commercial');
    for (const admin of admins) add(admin, 'admin');

    return [...recipients.values()].map((recipient) => ({
      ...recipient,
      roles: ROLE_ORDER.filter((role) => recipient.roles.includes(role)),
    }));
  }
}

function alertKey(plan: SupportPlanRecord): string {
  return `support_bundle_${SUPPORT_BUNDLE_ALERT_THRESHOLD_PERCENT}:${plan.id}:${plan.contractedHours}`;
}

/** Las columnas `date` llegan como `Date` a medianoche UTC. */
function toIsoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
