import { describe, expect, it, vi } from 'vitest';
import { VoidProjectPaymentMilestoneInvoiceUseCase } from './void-project-payment-milestone-invoice.use-case';
import { Project } from '../../domain/entities/project.entity';
import {
  ProjectPaymentMilestoneAlreadyPaidError,
  ProjectPaymentMilestoneNotFoundError,
  ProjectPaymentMilestoneNotIssuedError,
} from '../../domain/errors/project.errors';
import type { ProjectPaymentMilestoneRecord, ProjectPaymentMilestoneRepository } from '../../domain/repositories/project-payment-milestone.repository';
import type { ProjectRepository } from '../../domain/repositories/project.repository';
import type { AuditRecorder } from '../../../../shared/application/ports/audit-recorder.port';
import { FixedClock } from '../../../../test/fakes';

const NOW = new Date('2026-12-03T15:00:00.000Z');
const ACTOR = { userId: 'finance-1', email: 'finance@kabeli.cl' };

function milestone(overrides: Partial<ProjectPaymentMilestoneRecord> = {}): ProjectPaymentMilestoneRecord {
  return {
    id: 'milestone-1',
    projectId: 'project-1',
    name: 'Inicio',
    percent: 50,
    amount: 69,
    invoiceNumber: 'F-123',
    issuedAt: new Date('2026-10-28T00:00:00.000Z'),
    dueAt: new Date('2026-11-27T00:00:00.000Z'),
    status: 'invoiced',
    paidAt: null,
    sortOrder: 0,
    triggerType: 'approval',
    triggerPhase: null,
    triggerDate: null,
    ...overrides,
  };
}

function buildUseCase(target: ProjectPaymentMilestoneRecord) {
  const project = Project.create({
    id: 'project-1',
    name: 'Portal',
    slug: 'portal',
    type: 'development',
    salesStage: 'approved',
    status: 'draft',
    now: NOW,
  }).unwrap();

  const milestones = {
    findById: vi.fn().mockResolvedValue(target),
    update: vi.fn().mockResolvedValue(undefined),
  } as unknown as ProjectPaymentMilestoneRepository;
  const projects = { findById: vi.fn().mockResolvedValue(project) } as unknown as ProjectRepository;
  const audit = { record: vi.fn().mockResolvedValue(undefined) } as unknown as AuditRecorder;

  const useCase = new VoidProjectPaymentMilestoneInvoiceUseCase(milestones, projects, audit, new FixedClock(NOW));
  return { useCase, milestones, audit };
}

const cleared = { invoiceNumber: null, issuedAt: null, dueAt: null, paidAt: null };

describe('VoidProjectPaymentMilestoneInvoiceUseCase', () => {
  it('borra la factura y deja el tramo "Por facturar" si su hito ya se cumplió, con el folio en la auditoría', async () => {
    const { useCase, milestones, audit } = buildUseCase(milestone());
    const result = await useCase.execute({ projectId: 'project-1', milestoneId: 'milestone-1', actor: ACTOR });

    expect(result.isOk()).toBe(true);
    expect(milestones.update).toHaveBeenCalledWith('milestone-1', { status: 'to_invoice', ...cleared });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({ event: 'payment_milestone_invoice_voided', folio: 'F-123' }),
      }),
    );
  });

  it('deja el tramo "Pendiente" si se había facturado antes de cumplirse su hito', async () => {
    const { useCase, milestones } = buildUseCase(
      milestone({ triggerType: 'date', triggerDate: new Date('2027-03-01T00:00:00.000Z') }),
    );
    const result = await useCase.execute({ projectId: 'project-1', milestoneId: 'milestone-1', actor: ACTOR });

    expect(result.isOk()).toBe(true);
    expect(milestones.update).toHaveBeenCalledWith('milestone-1', { status: 'pending', ...cleared });
  });

  it('no borra la factura de un tramo pagado', async () => {
    const { useCase, milestones } = buildUseCase(milestone({ status: 'paid', paidAt: NOW }));
    const result = await useCase.execute({ projectId: 'project-1', milestoneId: 'milestone-1', actor: ACTOR });

    expect(result.isErr() && result.error).toBeInstanceOf(ProjectPaymentMilestoneAlreadyPaidError);
    expect(milestones.update).not.toHaveBeenCalled();
  });

  it('rechaza un tramo que todavía no está facturado', async () => {
    const { useCase } = buildUseCase(milestone({ status: 'to_invoice', invoiceNumber: null, issuedAt: null, dueAt: null }));
    const result = await useCase.execute({ projectId: 'project-1', milestoneId: 'milestone-1', actor: ACTOR });

    expect(result.isErr() && result.error).toBeInstanceOf(ProjectPaymentMilestoneNotIssuedError);
  });

  it('rechaza un tramo de otro proyecto', async () => {
    const { useCase } = buildUseCase(milestone());
    const result = await useCase.execute({ projectId: 'other-project', milestoneId: 'milestone-1', actor: ACTOR });

    expect(result.isErr() && result.error).toBeInstanceOf(ProjectPaymentMilestoneNotFoundError);
  });
});
