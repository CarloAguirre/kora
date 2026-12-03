import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, err, ok, type ApplicationError, type Clock, type Result } from '@kora/core';
import {
  ProjectNotFoundError,
  ProjectPaymentMilestoneAlreadyPaidError,
  ProjectPaymentMilestoneNotFoundError,
  ProjectPaymentMilestoneNotIssuedError,
} from '../../domain/errors/project.errors';
import { PROJECT_REPOSITORY, type ProjectRepository } from '../../domain/repositories/project.repository';
import {
  PROJECT_PAYMENT_MILESTONE_REPOSITORY,
  type ProjectPaymentMilestoneRepository,
} from '../../domain/repositories/project-payment-milestone.repository';
import { paymentMilestoneReadyReason } from '../services/payment-milestone-trigger.service';
import { progressToday } from '../services/project-progress';
import { AUDIT_RECORDER, type AuditRecorder } from '../../../../shared/application/ports/audit-recorder.port';
import type { ActorContext, UseCase } from '../../../../shared/application/use-case';

export interface VoidProjectPaymentMilestoneInvoiceCommand {
  readonly projectId: string;
  readonly milestoneId: string;
  readonly actor: ActorContext;
}

/**
 * "Borrar factura" de un tramo de proyecto registrada por error — mismo criterio
 * que `VoidSupportInvoiceUseCase`: solo si el tramo está facturado y aún no se
 * paga. Se limpian folio, fechas y PDF, y el tramo vuelve a "Por facturar" si
 * su hito ya se cumplió o a "Pendiente" si se había facturado por adelantado.
 *
 * No deshace Hito 0: si al facturar se activó o reactivó el proyecto, eso queda
 * como está (lo revierte Gerencia a mano si corresponde). El folio borrado
 * queda en la auditoría.
 */
@Injectable()
export class VoidProjectPaymentMilestoneInvoiceUseCase
  implements UseCase<VoidProjectPaymentMilestoneInvoiceCommand, void, ApplicationError>
{
  constructor(
    @Inject(PROJECT_PAYMENT_MILESTONE_REPOSITORY) private readonly milestones: ProjectPaymentMilestoneRepository,
    @Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository,
    @Inject(AUDIT_RECORDER) private readonly audit: AuditRecorder,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(command: VoidProjectPaymentMilestoneInvoiceCommand): Promise<Result<void, ApplicationError>> {
    const milestone = await this.milestones.findById(command.milestoneId);
    if (!milestone || milestone.projectId !== command.projectId) {
      return err(new ProjectPaymentMilestoneNotFoundError(command.milestoneId));
    }
    if (milestone.status === 'paid') return err(new ProjectPaymentMilestoneAlreadyPaidError());
    if (milestone.status !== 'invoiced') return err(new ProjectPaymentMilestoneNotIssuedError());

    const project = await this.projects.findById(milestone.projectId);
    if (!project) return err(new ProjectNotFoundError(milestone.projectId));

    const today = progressToday(this.clock.now());
    const ready = paymentMilestoneReadyReason({ ...milestone, status: 'pending' }, project, today) !== null;
    const status = ready ? 'to_invoice' : 'pending';

    // `update` borra el PDF de la factura al volver a un estado sin facturar.
    await this.milestones.update(command.milestoneId, {
      status,
      invoiceNumber: null,
      issuedAt: null,
      dueAt: null,
      paidAt: null,
    });

    await this.audit.record({
      actor: { userId: command.actor.userId, email: command.actor.email },
      action: 'update',
      entityType: 'project',
      entityId: milestone.projectId,
      metadata: {
        event: 'payment_milestone_invoice_voided',
        milestoneId: milestone.id,
        folio: milestone.invoiceNumber,
        issuedAt: milestone.issuedAt?.toISOString() ?? null,
        amount: milestone.amount,
        statusTo: status,
      },
    });

    return ok(undefined);
  }
}
