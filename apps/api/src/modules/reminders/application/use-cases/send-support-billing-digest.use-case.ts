import { Inject, Injectable } from '@nestjs/common';
import { LOGGER, ok, type Logger, type Result } from '@kora/core';
import { SUPPORT_PLAN_TYPE_LABELS } from '@kora/contracts';
import {
  NOTIFICATION_SENDER,
  type NotificationSender,
  type SupportBillingDigestItem,
  type SupportBillingDigestStatus,
} from '../../../../shared/application/ports/notification.port';
import type { UseCase } from '../../../../shared/application/use-case';
import { HOUR_ENTRY_REPOSITORY, type HourEntryRepository } from '../../../hours/domain/repositories/hour-entry.repository';
import { TICKET_CLIENT_READER, type TicketClientReader } from '../../../tickets/application/ports/ticket-client-reader.port';
import { TICKET_PROJECT_READER, type TicketProjectReader } from '../../../tickets/application/ports/ticket-project-reader.port';
import { resolveSupportPlanHourProjectIds } from '../../../tickets/application/services/support-plan-linked-projects';
import { resolveSupportPlanName } from '../../../tickets/application/services/support-plan-naming';
import {
  SupportPlanCurrentBillingResolver,
  type CurrentBillingStatus,
} from '../../../tickets/application/services/support-plan-current-billing.resolver';
import {
  SUPPORT_INVOICE_REPOSITORY,
  type SupportInvoiceRepository,
} from '../../../tickets/domain/repositories/support-invoice.repository';
import {
  SUPPORT_PLAN_REPOSITORY,
  type SupportPlanRecord,
  type SupportPlanRepository,
} from '../../../tickets/domain/repositories/support-plan.repository';
import { addDays, weekdaysBetween } from '../chile-calendar';
import { HOUR_REMINDER_READER, type HourReminderReader } from '../ports/hour-reminder-reader.port';

export interface SendSupportBillingDigestCommand {
  /** "Hoy" en Chile (`YYYY-MM-DD`): el mes que termina es el de esta fecha. */
  readonly today: string;
  readonly dryRun: boolean;
  /**
   * La tarea programada corre a diario a fin de mes y solo envía el último día
   * hábil; la ejecución manual lo apaga para poder probar cualquier día.
   */
  readonly onlyOnLastBusinessDay: boolean;
  /** Procesa solo a este destinatario (por correo). */
  readonly onlyEmail?: string | undefined;
}

export interface SendSupportBillingDigestResult {
  readonly today: string;
  /** `YYYY-MM`. */
  readonly month: string;
  readonly dryRun: boolean;
  readonly skippedNotLastBusinessDay: boolean;
  readonly plans: number;
  readonly recipients: number;
  readonly sent: number;
  readonly failed: number;
  readonly preview?: readonly SupportBillingDigestItem[];
}

const MONTH_LABEL = new Intl.DateTimeFormat('es-CL', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * Resumen de fin de mes a admin/PMO con lo que hay que facturar de los
 * contratos de soporte activos: monto por contrato, de dónde sale (cuota,
 * bolsa, excedente, HH a demanda) y el total por moneda.
 *
 * El monto es exactamente el del panel de Facturación
 * (`SupportPlanCurrentBillingResolver`): calculado en vivo si el período aún
 * no tiene factura, o el congelado de sus facturas si ya la tiene. Por eso
 * sale el último día hábil (lun-vie sin feriados) y no el 1° del mes
 * siguiente: el panel solo calcula en vivo el período en curso (ver
 * `SupportBillingRowBuilder`), así que el aviso tiene que llegar mientras el
 * mes que se cobra sigue abierto.
 *
 * Las HH del mes (aprobadas y por aprobar) van como contexto: son las de los
 * proyectos cuyas horas consume el contrato (`resolveSupportPlanHourProjectIds`,
 * el mismo criterio que el cobro) desde el inicio del contrato si empezó a
 * mitad de mes. Las por aprobar no entran en el monto hasta que se aprueben.
 *
 * Van todos los contratos vigentes en el mes que se cobran: el Excel adjunto
 * los lista todos, y el cuerpo del correo deja fuera los "a demanda" sin
 * movimiento (ver `renderSupportBillingDigest`). Se omiten los que terminaron
 * antes del mes y los "a demanda" sin valor hora (p. ej. el soporte interno de
 * Kabeli): nunca tienen nada que cobrar.
 */
@Injectable()
export class SendSupportBillingDigestUseCase
  implements UseCase<SendSupportBillingDigestCommand, SendSupportBillingDigestResult, never>
{
  constructor(
    @Inject(HOUR_REMINDER_READER) private readonly reader: HourReminderReader,
    @Inject(SUPPORT_PLAN_REPOSITORY) private readonly plans: SupportPlanRepository,
    @Inject(TICKET_CLIENT_READER) private readonly clients: TicketClientReader,
    @Inject(TICKET_PROJECT_READER) private readonly projects: TicketProjectReader,
    @Inject(HOUR_ENTRY_REPOSITORY) private readonly hourEntries: HourEntryRepository,
    @Inject(SUPPORT_INVOICE_REPOSITORY) private readonly invoices: SupportInvoiceRepository,
    private readonly currentBilling: SupportPlanCurrentBillingResolver,
    @Inject(NOTIFICATION_SENDER) private readonly notifications: NotificationSender,
    @Inject(LOGGER) private readonly logger: Logger,
  ) {}

  async execute(command: SendSupportBillingDigestCommand): Promise<Result<SendSupportBillingDigestResult, never>> {
    const { today, dryRun } = command;
    const month = today.slice(0, 7);
    const monthStart = `${month}-01`;
    const monthEnd = lastDayOfMonth(today);
    const base = { today, month, dryRun, plans: 0, recipients: 0, sent: 0, failed: 0 };

    if (command.onlyOnLastBusinessDay && !(await this.isLastBusinessDay(today, monthEnd))) {
      return ok({ ...base, skippedNotLastBusinessDay: true });
    }

    // Vigentes en el mes: un contrato con fin anterior al mes puede seguir en estado "activo" si nadie lo cerró.
    // Un "a demanda" sin valor hora cobra 0 siempre (soporte interno): no es un contrato por cobrar.
    const records = (await this.plans.listAllActive()).filter(
      (plan) =>
        toIsoDate(plan.startDate) <= monthEnd &&
        (!plan.endDate || toIsoDate(plan.endDate) >= monthStart) &&
        !(plan.planType === 'on_demand' && plan.planValueUf === 0),
    );
    const clientNames = await this.clients.findCompanyNames(records.map((plan) => plan.clientId));
    // Mediodía UTC cae en el mismo día en Chile: el período y los vencimientos se evalúan sobre `today`.
    const now = new Date(`${today}T12:00:00Z`);
    const items: SupportBillingDigestItem[] = [];
    for (const plan of records) {
      items.push(await this.toItem(plan, clientNames.get(plan.clientId) ?? '', monthStart, monthEnd, now));
    }
    items.sort(compareItems);

    const onlyEmail = command.onlyEmail?.trim().toLowerCase();
    const recipients = (await this.reader.findActiveAdminTierUsers()).filter(
      (recipient) => !onlyEmail || recipient.email.toLowerCase() === onlyEmail,
    );
    const counts = { ...base, plans: items.length, recipients: recipients.length };

    if (dryRun) return ok({ ...counts, skippedNotLastBusinessDay: false, preview: items });

    const monthLabel = MONTH_LABEL.format(new Date(`${monthStart}T00:00:00Z`));
    let sent = 0;
    let failed = 0;
    for (const recipient of recipients) {
      try {
        await this.notifications.sendSupportBillingDigest({
          recipientEmail: recipient.email,
          recipientFirstName: recipient.firstName,
          monthLabel,
          cutoffDate: today,
          items,
        });
        sent += 1;
      } catch (error) {
        failed += 1;
        this.logger.error('[recordatorios] No se pudo enviar el resumen de soportes por cobrar', {
          userId: recipient.userId,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    return ok({ ...counts, skippedNotLastBusinessDay: false, sent, failed });
  }

  /** Hoy es hábil y no queda otro día hábil hasta fin de mes. */
  private async isLastBusinessDay(today: string, monthEnd: string): Promise<boolean> {
    const holidays = new Set(await this.reader.findHolidays(today, monthEnd));
    const businessDays = weekdaysBetween(today, monthEnd).filter((day) => !holidays.has(day));
    return businessDays.length === 1 && businessDays[0] === today;
  }

  private async toItem(
    plan: SupportPlanRecord,
    clientName: string,
    monthStart: string,
    monthEnd: string,
    now: Date,
  ): Promise<SupportBillingDigestItem> {
    const projectIds = await resolveSupportPlanHourProjectIds(this.plans, plan);
    const planStart = toIsoDate(plan.startDate);
    const planEnd = plan.endDate ? toIsoDate(plan.endDate) : monthEnd;
    const dateFrom = new Date(`${planStart > monthStart ? planStart : monthStart}T00:00:00Z`);
    const dateTo = new Date(`${planEnd < monthEnd ? planEnd : monthEnd}T00:00:00Z`);

    const noProjects = projectIds.length === 0;
    const [usedHours, pending, consumedHours, current, invoices] = await Promise.all([
      noProjects ? 0 : this.hourEntries.sumApprovedHoursForProjects(projectIds, dateFrom, dateTo),
      noProjects ? { hours: 0 } : this.hourEntries.summarize({ projectIds, status: 'pending', dateFrom, dateTo }),
      // Consumo de la bolsa: desde el inicio del contrato, igual que el cobro del excedente.
      noProjects || plan.planType !== 'bundle' ? 0 : this.hourEntries.sumApprovedHoursForProjects(projectIds, plan.startDate, dateTo),
      this.currentBilling.resolve(plan, projectIds, now),
      this.invoices.listByPlanAndPeriod(plan.id, monthStart.slice(0, 7)),
    ]);

    // Contratos legados sin `name`: mismo resorte que el panel de Facturación.
    const linkedProjects = plan.name ? [] : await this.projects.findManyByIds(projectIds);
    return {
      planPath: plan.slug || plan.id,
      clientName,
      planName: resolveSupportPlanName(plan.name, plan.scope, linkedProjects.map((project) => project.name), clientName),
      planType: plan.planType,
      contractType: contractTypeLabel(plan),
      currency: plan.currency,
      ...billingOf(plan, current),
      planValue: plan.planValueUf,
      contractedHours: plan.contractedHours,
      consumedHours: round2(consumedHours),
      usedHours: round2(usedHours),
      pendingHours: round2(pending.hours),
      invoiceFolios: current.billingStatus === 'to_invoice' ? [] : invoices.map((invoice) => invoice.folio),
    };
  }
}

type BillingFields = Pick<SupportBillingDigestItem, 'status' | 'amount' | 'baseAmount' | 'billedHours' | 'hourRate'>;

/**
 * Traduce el estado del panel a lo que muestra el correo. En "por facturar"
 * desarma el monto: lo que se cobra por hora (`hoursBilled` × valor) y el
 * resto, que en mensual/bolsa es la cuota o la bolsa.
 */
function billingOf(plan: SupportPlanRecord, current: CurrentBillingStatus): BillingFields {
  const hourRate = plan.planType === 'on_demand' ? plan.planValueUf : plan.extraHourValueUf;
  const breakdown = { baseAmount: 0, billedHours: 0, hourRate };
  if (current.billingStatus === 'invoiced') return { status: 'invoiced', amount: current.amountUf, ...breakdown };
  if (current.billingStatus === 'partially_invoiced') {
    return { status: 'partially_invoiced', amount: current.pendingAmountUf, ...breakdown };
  }
  if (current.billingStatus !== 'to_invoice' || current.amountUf <= 0) return { status: 'no_charge', amount: 0, ...breakdown };

  const billedHours = current.hoursBilled ?? 0;
  const baseAmount = plan.planType === 'on_demand' ? 0 : round2(Math.max(0, current.amountUf - billedHours * hourRate));
  return { status: 'to_invoice', amount: current.amountUf, baseAmount, billedHours, hourRate };
}

const STATUS_ORDER: Record<SupportBillingDigestStatus, number> = { to_invoice: 0, partially_invoiced: 0, invoiced: 1, no_charge: 2 };
const CURRENCY_ORDER: Record<SupportBillingDigestItem['currency'], number> = { UF: 0, CLP: 1, USD: 2 };

/** Primero lo que hay que facturar; dentro de cada moneda, de mayor a menor monto; a igualdad, por cliente. */
function compareItems(a: SupportBillingDigestItem, b: SupportBillingDigestItem): number {
  return (
    STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
    CURRENCY_ORDER[a.currency] - CURRENCY_ORDER[b.currency] ||
    b.amount - a.amount ||
    a.clientName.localeCompare(b.clientName, 'es') ||
    a.planName.localeCompare(b.planName, 'es')
  );
}

function contractTypeLabel(plan: SupportPlanRecord): string {
  const type = SUPPORT_PLAN_TYPE_LABELS[plan.planType];
  if (plan.planType !== 'monthly' || !plan.surplusPolicy) return type;
  return `${type} · ${plan.surplusPolicy === 'accumulate' ? 'acumulado' : 'con vencimiento'}`;
}

/** `2026-10-23` → `2026-10-31`. */
function lastDayOfMonth(isoDate: string): string {
  const [year, month] = isoDate.split('-').map(Number) as [number, number];
  return addDays(`${month === 12 ? year + 1 : year}-${String(month === 12 ? 1 : month + 1).padStart(2, '0')}-01`, -1);
}

/** Las columnas `date` llegan como `Date` a medianoche UTC. */
function toIsoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
