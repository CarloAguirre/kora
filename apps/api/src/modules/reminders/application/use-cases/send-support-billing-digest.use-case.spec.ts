import { describe, expect, it } from 'vitest';
import type { Logger } from '@kora/core';
import { RecordingNotificationSender } from '../../../../test/fakes';
import type { HourEntryFilters, HourEntryRepository } from '../../../hours/domain/repositories/hour-entry.repository';
import type { TicketClientReader } from '../../../tickets/application/ports/ticket-client-reader.port';
import type { TicketProjectReader } from '../../../tickets/application/ports/ticket-project-reader.port';
import type {
  CurrentBillingStatus,
  SupportPlanCurrentBillingResolver,
} from '../../../tickets/application/services/support-plan-current-billing.resolver';
import type { SupportInvoiceRecord, SupportInvoiceRepository } from '../../../tickets/domain/repositories/support-invoice.repository';
import type { SupportPlanRecord, SupportPlanRepository } from '../../../tickets/domain/repositories/support-plan.repository';
import type { HourReminderReader, ReminderRecipient } from '../ports/hour-reminder-reader.port';
import { SendSupportBillingDigestUseCase } from './send-support-billing-digest.use-case';

const silentLogger: Logger = {
  debug: () => undefined,
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  child: () => silentLogger,
};

function recipient(id: string): ReminderRecipient {
  return { userId: id, email: `${id}@kabeli.cl`, firstName: id, fullName: `${id} Pérez` };
}

function plan(overrides: Partial<SupportPlanRecord> & Pick<SupportPlanRecord, 'id' | 'clientId'>): SupportPlanRecord {
  return {
    slug: overrides.id,
    projectId: `proj-${overrides.id}`,
    planType: 'monthly',
    scope: 'single',
    surplusPolicy: 'accumulate',
    status: 'active',
    startDate: new Date('2026-01-01T00:00:00Z'),
    endDate: null,
    contractedHours: 10,
    planValueUf: 5,
    bundleValueUf: null,
    extraHourValueUf: 1,
    currency: 'UF',
    name: `Soporte ${overrides.clientId}`,
    leaderUserId: null,
    primaryContactId: null,
    quotationLink: null,
    contractLink: null,
    additionalLinks: null,
    dueDayOfMonth: null,
    targetHoursCritical: null,
    targetHoursHigh: null,
    targetHoursMedium: null,
    targetHoursLow: null,
    closedAt: null,
    closeReason: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

interface HourEntryFixture {
  readonly projectId: string;
  readonly date: string;
  readonly hours: number;
  readonly status: 'approved' | 'pending';
}

/**
 * Lo que devolvería el panel de Facturación por contrato. Sin dato: mensual y
 * bolsa quedan por facturar con su cuota (HH × valor); "a demanda", sin monto.
 */
function defaultBilling(plan: SupportPlanRecord): CurrentBillingStatus {
  if (plan.planType === 'on_demand') return { billingStatus: null, amountUf: 0, pendingAmountUf: 0 };
  return { billingStatus: 'to_invoice', amountUf: plan.contractedHours * plan.planValueUf, pendingAmountUf: 0, hoursBilled: null };
}

function invoice(planId: string, overrides: Partial<SupportInvoiceRecord> = {}): SupportInvoiceRecord {
  return {
    id: `inv-${planId}`,
    planId,
    periodKey: '2026-09',
    amountUf: 10,
    currency: 'UF',
    hoursBilled: null,
    position: 1,
    targetAmountUf: null,
    folio: '123',
    invoicedAt: new Date('2026-09-01T00:00:00Z'),
    dueAt: null,
    paidAt: null,
    attachmentName: null,
    monthlyPeriodId: null,
    ...overrides,
  } as SupportInvoiceRecord;
}

function setup(input: {
  plans: SupportPlanRecord[];
  hours?: HourEntryFixture[];
  holidays?: string[];
  admins?: string[];
  billing?: Record<string, CurrentBillingStatus>;
  invoices?: SupportInvoiceRecord[];
}) {
  const hours = input.hours ?? [];
  const inRange = (entry: HourEntryFixture, projectIds: readonly string[], from: Date, to: Date) =>
    projectIds.includes(entry.projectId) &&
    entry.date >= from.toISOString().slice(0, 10) &&
    entry.date <= to.toISOString().slice(0, 10);

  const reader = {
    findHolidays: async (from: string, to: string) => (input.holidays ?? []).filter((day) => day >= from && day <= to),
    findActiveAdminTierUsers: async () => (input.admins ?? ['ana', 'pmo']).map(recipient),
  } as unknown as HourReminderReader;
  const plans = {
    listAllActive: async () => input.plans,
    listLinkedProjectIds: async () => [],
  } as unknown as SupportPlanRepository;
  const clients = {
    findCompanyNames: async (ids: readonly string[]) => new Map(ids.map((id) => [id, `Cliente ${id}`])),
  } as unknown as TicketClientReader;
  const projects = { findManyByIds: async () => [] } as unknown as TicketProjectReader;
  const hourEntries = {
    sumApprovedHoursForProjects: async (projectIds: readonly string[], from: Date, to: Date) =>
      hours.filter((e) => e.status === 'approved' && inRange(e, projectIds, from, to)).reduce((sum, e) => sum + e.hours, 0),
    summarize: async (filters: HourEntryFilters) => {
      const matching = hours.filter(
        (e) => e.status === filters.status && inRange(e, filters.projectIds ?? [], filters.dateFrom!, filters.dateTo!),
      );
      return { entries: matching.length, hours: matching.reduce((sum, e) => sum + e.hours, 0) };
    },
  } as unknown as HourEntryRepository;

  const invoices = {
    listByPlanAndPeriod: async (planId: string, periodKey: string) =>
      (input.invoices ?? []).filter((item) => item.planId === planId && item.periodKey === periodKey),
  } as unknown as SupportInvoiceRepository;
  const currentBilling = {
    resolve: async (plan: SupportPlanRecord) => input.billing?.[plan.id] ?? defaultBilling(plan),
  } as unknown as SupportPlanCurrentBillingResolver;

  const sender = new RecordingNotificationSender();
  return {
    sender,
    useCase: new SendSupportBillingDigestUseCase(
      reader,
      plans,
      clients,
      projects,
      hourEntries,
      invoices,
      currentBilling,
      sender,
      silentLogger,
    ),
  };
}

describe('SendSupportBillingDigestUseCase', () => {
  it('envía a cada admin/PMO el monto del panel de Facturación, con su desglose y las HH del mes como contexto', async () => {
    const { sender, useCase } = setup({
      plans: [
        plan({ id: 'p1', clientId: 'amicar', surplusPolicy: 'accumulate', extraHourValueUf: 1.5 }),
        plan({ id: 'p2', clientId: 'asys', surplusPolicy: 'expire' }),
        plan({ id: 'p3', clientId: 'cemin', planType: 'bundle', surplusPolicy: null }),
        plan({ id: 'p4', clientId: 'cbt', planType: 'on_demand', surplusPolicy: null }),
      ],
      hours: [
        { projectId: 'proj-p1', date: '2026-10-05', hours: 3, status: 'approved' },
        { projectId: 'proj-p1', date: '2026-10-20', hours: 2.5, status: 'approved' },
        { projectId: 'proj-p1', date: '2026-09-30', hours: 8, status: 'approved' },
        { projectId: 'proj-p1', date: '2026-10-29', hours: 1, status: 'pending' },
        { projectId: 'proj-p3', date: '2026-10-10', hours: 4, status: 'approved' },
      ],
      billing: {
        // Cuota 50 + 2 HH extra × 1,5.
        p1: { billingStatus: 'to_invoice', amountUf: 53, pendingAmountUf: 0, hoursBilled: 2 },
        p2: { billingStatus: 'invoiced', amountUf: 50, pendingAmountUf: 0 },
        // Bolsa ya facturada y sin excedente nuevo.
        p3: { billingStatus: null, amountUf: 0, pendingAmountUf: 0 },
      },
    });

    const result = (await useCase.execute({ today: '2026-10-30', dryRun: false, onlyOnLastBusinessDay: true })).unwrap();

    expect(result).toMatchObject({ month: '2026-10', skippedNotLastBusinessDay: false, plans: 4, recipients: 2, sent: 2 });
    const digest = sender.supportBillingDigests[0]!;
    expect(digest.monthLabel).toBe('octubre de 2026');
    expect(digest.cutoffDate).toBe('2026-10-30');
    // Por facturar primero, luego lo facturado y al final lo que no cobra. El "a demanda" sin nada
    // también va (el Excel lista todos los contratos vigentes; el cuerpo del correo lo omite).
    expect(
      digest.items.map((i) => [i.clientName, i.contractType, i.status, i.amount, i.baseAmount, i.billedHours, i.hourRate, i.usedHours, i.pendingHours]),
    ).toEqual([
      ['Cliente amicar', 'Mensual · acumulado', 'to_invoice', 53, 50, 2, 1.5, 5.5, 1],
      ['Cliente asys', 'Mensual · con vencimiento', 'invoiced', 50, 0, 0, 1, 0, 0],
      ['Cliente cbt', 'A demanda', 'no_charge', 0, 0, 0, 5, 0, 0],
      ['Cliente cemin', 'Bolsa', 'no_charge', 0, 0, 0, 1, 4, 0],
    ]);
    expect(digest.items[0]).toMatchObject({ planPath: 'p1', currency: 'UF', planType: 'monthly', planValue: 5, contractedHours: 10 });
  });

  it('omite los "a demanda" sin valor hora: nunca tienen nada que cobrar', async () => {
    const { sender, useCase } = setup({
      plans: [
        plan({ id: 'p1', clientId: 'kabeli', planType: 'on_demand', surplusPolicy: null, planValueUf: 0 }),
        plan({ id: 'p2', clientId: 'kdm', planValueUf: 0 }),
      ],
      hours: [{ projectId: 'proj-p1', date: '2026-10-05', hours: 2, status: 'approved' }],
    });

    const result = (await useCase.execute({ today: '2026-10-30', dryRun: false, onlyOnLastBusinessDay: false })).unwrap();

    // El mensual sin valor sí queda: hay que confirmar cuánto se le cobra.
    expect(result.plans).toBe(1);
    expect(sender.supportBillingDigests[0]!.items.map((i) => i.clientName)).toEqual(['Cliente kdm']);
  });

  it('en bolsa informa las HH consumidas desde el inicio del contrato', async () => {
    const { sender, useCase } = setup({
      plans: [plan({ id: 'p1', clientId: 'cemin', planType: 'bundle', surplusPolicy: null, startDate: new Date('2026-08-01T00:00:00Z') })],
      hours: [
        { projectId: 'proj-p1', date: '2026-07-20', hours: 5, status: 'approved' },
        { projectId: 'proj-p1', date: '2026-08-10', hours: 6, status: 'approved' },
        { projectId: 'proj-p1', date: '2026-10-10', hours: 4, status: 'approved' },
      ],
    });

    await useCase.execute({ today: '2026-10-30', dryRun: false, onlyOnLastBusinessDay: false });

    expect(sender.supportBillingDigests[0]!.items[0]).toMatchObject({ consumedHours: 10, usedHours: 4 });
  });

  it('un "a demanda" cobra sus HH al valor hora, aunque sean de meses anteriores', async () => {
    const { sender, useCase } = setup({
      plans: [
        plan({ id: 'p1', clientId: 'cristal', planType: 'on_demand', surplusPolicy: null, planValueUf: 1.2 }),
        plan({ id: 'p2', clientId: 'gmc', planType: 'on_demand', surplusPolicy: null }),
        plan({ id: 'p3', clientId: 'denham', planType: 'on_demand', surplusPolicy: null }),
      ],
      hours: [
        { projectId: 'proj-p1', date: '2026-10-05', hours: 3, status: 'approved' },
        { projectId: 'proj-p2', date: '2026-10-06', hours: 2, status: 'pending' },
        { projectId: 'proj-p3', date: '2026-09-15', hours: 4, status: 'approved' },
      ],
      billing: { p1: { billingStatus: 'to_invoice', amountUf: 6, pendingAmountUf: 0, hoursBilled: 5 } },
    });

    await useCase.execute({ today: '2026-10-30', dryRun: false, onlyOnLastBusinessDay: false });

    // Cristal cobra también HH de meses anteriores sin facturar (5 > 3 del mes): manda el panel, no el mes.
    expect(
      sender.supportBillingDigests[0]!.items.map((i) => [i.clientName, i.status, i.amount, i.baseAmount, i.billedHours, i.hourRate, i.pendingHours]),
    ).toEqual([
      ['Cliente cristal', 'to_invoice', 6, 0, 5, 1.2, 0],
      ['Cliente denham', 'no_charge', 0, 0, 0, 5, 0],
      ['Cliente gmc', 'no_charge', 0, 0, 0, 5, 2],
    ]);
  });

  it('el saldo de una facturación parcial cuenta como por facturar', async () => {
    const { sender, useCase } = setup({
      plans: [plan({ id: 'p1', clientId: 'amicar' })],
      billing: { p1: { billingStatus: 'partially_invoiced', amountUf: 50, pendingAmountUf: 20 } },
    });

    await useCase.execute({ today: '2026-10-30', dryRun: false, onlyOnLastBusinessDay: false });

    expect(sender.supportBillingDigests[0]!.items[0]).toMatchObject({ status: 'partially_invoiced', amount: 20 });
  });

  it('ordena por moneda y de mayor a menor monto', async () => {
    const { sender, useCase } = setup({
      plans: [
        plan({ id: 'p1', clientId: 'a-chico', planValueUf: 1 }),
        plan({ id: 'p2', clientId: 'b-clp', currency: 'CLP', planValueUf: 100_000 }),
        plan({ id: 'p3', clientId: 'c-grande', planValueUf: 9 }),
      ],
    });

    await useCase.execute({ today: '2026-10-30', dryRun: false, onlyOnLastBusinessDay: false });

    expect(sender.supportBillingDigests[0]!.items.map((i) => [i.clientName, i.currency, i.amount])).toEqual([
      ['Cliente c-grande', 'UF', 90],
      ['Cliente a-chico', 'UF', 10],
      ['Cliente b-clp', 'CLP', 1_000_000],
    ]);
  });

  it('informa los folios de las facturas del mes cuando el contrato ya está facturado', async () => {
    const { sender, useCase } = setup({
      plans: [plan({ id: 'p1', clientId: 'amicar' }), plan({ id: 'p2', clientId: 'prisa' })],
      billing: { p1: { billingStatus: 'invoiced', amountUf: 50, pendingAmountUf: 0 } },
      invoices: [
        invoice('p1', { id: 'oct', periodKey: '2026-10', folio: '1519' }),
        invoice('p1', { id: 'sep', periodKey: '2026-09', folio: '1400' }),
        // Por facturar: aunque tenga facturas del mes, no se informan folios.
        invoice('p2', { id: 'p2-oct', periodKey: '2026-10', folio: '1531' }),
      ],
    });

    await useCase.execute({ today: '2026-10-30', dryRun: false, onlyOnLastBusinessDay: false });

    const items = sender.supportBillingDigests[0]!.items;
    expect(items.map((i) => [i.clientName, i.invoiceFolios])).toEqual([
      ['Cliente prisa', []],
      ['Cliente amicar', ['1519']],
    ]);
  });

  it('omite los contratos que terminaron antes del mes y corta las HH en la fecha de término', async () => {
    const { sender, useCase } = setup({
      plans: [
        plan({ id: 'p1', clientId: 'vencido', planType: 'bundle', surplusPolicy: null, endDate: new Date('2026-09-30T00:00:00Z') }),
        plan({ id: 'p2', clientId: 'termina', endDate: new Date('2026-10-15T00:00:00Z') }),
      ],
      hours: [
        { projectId: 'proj-p1', date: '2026-10-05', hours: 3, status: 'approved' },
        { projectId: 'proj-p2', date: '2026-10-10', hours: 2, status: 'approved' },
        { projectId: 'proj-p2', date: '2026-10-20', hours: 5, status: 'approved' },
      ],
    });

    await useCase.execute({ today: '2026-10-30', dryRun: false, onlyOnLastBusinessDay: false });

    expect(sender.supportBillingDigests[0]!.items.map((i) => [i.clientName, i.usedHours])).toEqual([['Cliente termina', 2]]);
  });

  it('solo envía el último día hábil del mes, saltando fines de semana y feriados', async () => {
    const { sender, useCase } = setup({ plans: [plan({ id: 'p1', clientId: 'amicar' })] });

    // 31/10/2026 es sábado: el último hábil es el viernes 30.
    const thursday = (await useCase.execute({ today: '2026-10-29', dryRun: false, onlyOnLastBusinessDay: true })).unwrap();
    expect(thursday.skippedNotLastBusinessDay).toBe(true);
    const saturday = (await useCase.execute({ today: '2026-10-31', dryRun: false, onlyOnLastBusinessDay: true })).unwrap();
    expect(saturday.skippedNotLastBusinessDay).toBe(true);
    expect(sender.supportBillingDigests).toHaveLength(0);

    // Si el viernes 30 fuera feriado, el último hábil pasa a ser el jueves 29.
    const { sender: withHoliday, useCase: holidayUseCase } = setup({
      plans: [plan({ id: 'p1', clientId: 'amicar' })],
      holidays: ['2026-10-30'],
    });
    const result = (await holidayUseCase.execute({ today: '2026-10-29', dryRun: false, onlyOnLastBusinessDay: true })).unwrap();
    expect(result.skippedNotLastBusinessDay).toBe(false);
    expect(withHoliday.supportBillingDigests).toHaveLength(2);
  });

  it('cuenta las HH desde el inicio del contrato y omite los que empiezan después del mes', async () => {
    const { sender, useCase } = setup({
      plans: [
        plan({ id: 'p1', clientId: 'nuevo', startDate: new Date('2026-10-15T00:00:00Z') }),
        plan({ id: 'p2', clientId: 'futuro', startDate: new Date('2026-11-01T00:00:00Z') }),
      ],
      hours: [
        { projectId: 'proj-p1', date: '2026-10-10', hours: 6, status: 'approved' },
        { projectId: 'proj-p1', date: '2026-10-16', hours: 2, status: 'approved' },
      ],
    });

    await useCase.execute({ today: '2026-10-23', dryRun: false, onlyOnLastBusinessDay: false });

    expect(sender.supportBillingDigests[0]!.items.map((i) => [i.clientName, i.usedHours])).toEqual([['Cliente nuevo', 2]]);
  });

  it('en dryRun no envía nada y devuelve lo que se enviaría', async () => {
    const { sender, useCase } = setup({ plans: [plan({ id: 'p1', clientId: 'amicar' })], admins: ['ana', 'pmo'] });

    const result = (
      await useCase.execute({ today: '2026-10-23', dryRun: true, onlyOnLastBusinessDay: false, onlyEmail: 'PMO@kabeli.cl' })
    ).unwrap();

    expect(result).toMatchObject({ recipients: 1, sent: 0 });
    expect(result.preview).toHaveLength(1);
    expect(sender.supportBillingDigests).toHaveLength(0);
  });

  it('un fallo de envío no corta el resto', async () => {
    const { sender, useCase } = setup({ plans: [plan({ id: 'p1', clientId: 'amicar' })] });
    sender.failFor.add('ana@kabeli.cl');

    const result = (await useCase.execute({ today: '2026-10-23', dryRun: false, onlyOnLastBusinessDay: false })).unwrap();

    expect(result).toMatchObject({ sent: 1, failed: 1 });
    expect(sender.supportBillingDigests.map((d) => d.recipientEmail)).toEqual(['pmo@kabeli.cl']);
  });
});
