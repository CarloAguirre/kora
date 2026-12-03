import { describe, expect, it } from 'vitest';
import type { Logger } from '@kora/core';
import type { SupportProjectSummary } from '@kora/contracts';
import { RecordingNotificationSender } from '../../../../test/fakes';
import type { TicketClientReader } from '../../../tickets/application/ports/ticket-client-reader.port';
import type { TicketProjectReader } from '../../../tickets/application/ports/ticket-project-reader.port';
import type { SupportPlanSummaryBuilder } from '../../../tickets/application/services/support-plan-summary-builder';
import type { SupportPlanRecord, SupportPlanRepository } from '../../../tickets/domain/repositories/support-plan.repository';
import type { HourReminderReader, ReminderRecipient, SupportPlanStakeholders } from '../ports/hour-reminder-reader.port';
import type { ScheduledJobRunRegistry } from '../ports/scheduled-job-run-registry.port';
import { SendSupportBundleAlertsUseCase } from './send-support-bundle-alerts.use-case';

const silentLogger: Logger = {
  debug: () => undefined,
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  child: () => silentLogger,
};

const TODAY = '2026-12-02';

function user(id: string): ReminderRecipient {
  return { userId: id, email: `${id}@kabeli.cl`, firstName: id, fullName: `${id} Pérez` };
}

function bundle(overrides: Partial<SupportPlanRecord> & Pick<SupportPlanRecord, 'id'>): SupportPlanRecord {
  return {
    clientId: `client-${overrides.id}`,
    slug: `soporte-${overrides.id}`,
    projectId: `proj-${overrides.id}`,
    planType: 'bundle',
    scope: 'single',
    surplusPolicy: null,
    status: 'active',
    startDate: new Date('2026-06-01T00:00:00Z'),
    endDate: new Date('2026-12-31T00:00:00Z'),
    contractedHours: 100,
    planValueUf: 1,
    bundleValueUf: 100,
    extraHourValueUf: 1.2,
    currency: 'UF',
    name: `Bolsa ${overrides.id}`,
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
    createdAt: new Date('2026-06-01T00:00:00Z'),
    updatedAt: new Date('2026-06-01T00:00:00Z'),
    ...overrides,
  };
}

interface Fixture {
  readonly plans: SupportPlanRecord[];
  /** HH consumidas por id de contrato. */
  readonly used: Record<string, number>;
  readonly admins?: ReminderRecipient[];
  readonly users?: ReminderRecipient[];
  readonly stakeholders?: Record<string, SupportPlanStakeholders>;
  readonly alreadyRun?: string[];
}

function setup(fixture: Fixture) {
  const notifications = new RecordingNotificationSender();
  const claimed = new Set(fixture.alreadyRun ?? []);
  const users = new Map((fixture.users ?? []).map((u) => [u.userId, u]));

  const reader = {
    findActiveAdminTierUsers: async () => fixture.admins ?? [],
    findActiveUsersByIds: async (ids: readonly string[]) => ids.flatMap((id) => (users.has(id) ? [users.get(id)!] : [])),
    findSupportPlanStakeholders: async (planId: string) =>
      fixture.stakeholders?.[planId] ?? { leaderUserIds: [], commercialUserIds: [] },
  } as unknown as HourReminderReader;
  const plans = { listAllActive: async () => fixture.plans } as unknown as SupportPlanRepository;
  const clients = {
    findCompanyNames: async (ids: readonly string[]) => new Map(ids.map((id) => [id, `Cliente ${id}`])),
  } as unknown as TicketClientReader;
  const projects = { findManyByIds: async () => [] } as unknown as TicketProjectReader;
  const summaries = {
    resolveLinkedProjectIds: async (plan: SupportPlanRecord) => (plan.projectId ? [plan.projectId] : []),
    build: async (plan: SupportPlanRecord) => ({ usedHours: fixture.used[plan.id] ?? 0 }) as SupportProjectSummary,
  } as unknown as SupportPlanSummaryBuilder;
  const runs: ScheduledJobRunRegistry = {
    tryStart: async (jobName, runDate) => {
      const key = `${jobName}|${runDate}`;
      if (claimed.has(key)) return false;
      claimed.add(key);
      return true;
    },
    finish: async () => undefined,
    hasRun: async (jobName, runDate) => claimed.has(`${jobName}|${runDate}`),
  };

  const useCase = new SendSupportBundleAlertsUseCase(
    reader,
    plans,
    clients,
    projects,
    summaries,
    runs,
    notifications,
    silentLogger,
  );
  return { useCase, notifications, claimed };
}

describe('SendSupportBundleAlertsUseCase', () => {
  it('avisa solo las bolsas vigentes con 80% o más consumido', async () => {
    const { useCase, notifications } = setup({
      plans: [
        bundle({ id: 'a' }),
        bundle({ id: 'b' }),
        bundle({ id: 'monthly', planType: 'monthly' }),
        bundle({ id: 'vencida', endDate: new Date('2026-11-30T00:00:00Z') }),
        bundle({ id: 'futura', startDate: new Date('2027-01-01T00:00:00Z') }),
        bundle({ id: 'sin-hh', contractedHours: 0 }),
      ],
      used: { a: 80, b: 79.9, monthly: 500, vencida: 99, futura: 99, 'sin-hh': 10 },
      admins: [user('admin')],
    });

    const result = (await useCase.execute({ today: TODAY, dryRun: false })).unwrap();

    expect(result).toMatchObject({ bundles: 2, overThreshold: 1, alerted: 1, sent: 1, failed: 0 });
    expect(notifications.supportBundleLowBalances).toHaveLength(1);
    expect(notifications.supportBundleLowBalances[0]).toMatchObject({
      planPath: 'soporte-a',
      clientName: 'Cliente client-a',
      planName: 'Bolsa a',
      contractedHours: 100,
      usedHours: 80,
      remainingHours: 20,
      usedPercent: 80,
      endDate: '2026-12-31',
      extraHourValue: 1.2,
      currency: 'UF',
    });
  });

  it('escribe a admin/PMO, líderes y comercial una sola vez por persona, con todos sus roles', async () => {
    const { useCase, notifications } = setup({
      plans: [bundle({ id: 'a' })],
      used: { a: 90 },
      admins: [user('admin'), user('jefa')],
      users: [user('lider'), user('comercial'), user('jefa')],
      stakeholders: { a: { leaderUserIds: ['lider', 'jefa', 'inactivo'], commercialUserIds: ['comercial'] } },
    });

    await useCase.execute({ today: TODAY, dryRun: false });

    const byEmail = Object.fromEntries(notifications.supportBundleLowBalances.map((n) => [n.recipientEmail, n.recipientRoles]));
    expect(byEmail).toEqual({
      'lider@kabeli.cl': ['leader'],
      'comercial@kabeli.cl': ['commercial'],
      'jefa@kabeli.cl': ['leader', 'admin'],
      'admin@kabeli.cl': ['admin'],
    });
  });

  it('no repite el aviso de una bolsa ya avisada, pero sí si se amplió', async () => {
    const plans = [bundle({ id: 'a' })];
    const first = setup({ plans, used: { a: 85 }, admins: [user('admin')] });
    await first.useCase.execute({ today: TODAY, dryRun: false });
    const claimed = [...first.claimed];
    expect(claimed).toEqual(['support_bundle_80:a:100|2026-06-01']);

    const again = setup({ plans, used: { a: 95 }, admins: [user('admin')], alreadyRun: claimed });
    const repeated = (await again.useCase.execute({ today: TODAY, dryRun: false })).unwrap();
    expect(repeated).toMatchObject({ overThreshold: 1, alreadyAlerted: 1, alerted: 0, sent: 0 });

    const extended = setup({ plans: [bundle({ id: 'a', contractedHours: 110 })], used: { a: 95 }, admins: [user('admin')], alreadyRun: claimed });
    const afterExtension = (await extended.useCase.execute({ today: TODAY, dryRun: false })).unwrap();
    expect(afterExtension).toMatchObject({ alreadyAlerted: 0, alerted: 1, sent: 1 });
  });

  it('dryRun no envía ni marca la bolsa, y muestra a quién le llegaría', async () => {
    const { useCase, notifications, claimed } = setup({ plans: [bundle({ id: 'a' })], used: { a: 104.5 }, admins: [user('admin')] });

    const result = (await useCase.execute({ today: TODAY, dryRun: true })).unwrap();

    expect(notifications.supportBundleLowBalances).toHaveLength(0);
    expect(claimed.size).toBe(0);
    expect(result.preview).toEqual([
      expect.objectContaining({
        usedHours: 104.5,
        usedPercent: 104,
        alreadyAlerted: false,
        recipients: [{ email: 'admin@kabeli.cl', roles: ['admin'] }],
      }),
    ]);
  });

  it('onlyEmail envía solo a esa persona aunque la bolsa ya esté avisada, sin tocar el candado', async () => {
    const { useCase, notifications, claimed } = setup({
      plans: [bundle({ id: 'a' })],
      used: { a: 85 },
      admins: [user('admin'), user('otra')],
      alreadyRun: ['support_bundle_80:a:100|2026-06-01'],
    });

    const result = (await useCase.execute({ today: TODAY, dryRun: false, onlyEmail: 'ADMIN@kabeli.cl' })).unwrap();

    expect(result).toMatchObject({ sent: 1 });
    expect(notifications.supportBundleLowBalances.map((n) => n.recipientEmail)).toEqual(['admin@kabeli.cl']);
    expect(claimed.size).toBe(1);
  });

  it('un envío fallido no corta el resto ni deja la bolsa sin marcar', async () => {
    const { useCase, notifications, claimed } = setup({
      plans: [bundle({ id: 'a' })],
      used: { a: 85 },
      admins: [user('admin'), user('otra')],
    });
    notifications.failFor.add('admin@kabeli.cl');

    const result = (await useCase.execute({ today: TODAY, dryRun: false })).unwrap();

    expect(result).toMatchObject({ sent: 1, failed: 1, alerted: 1 });
    expect(claimed.size).toBe(1);
  });
});
