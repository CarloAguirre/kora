import type { Logger } from '@kora/core';
import type { Resend } from 'resend';
import type { MailSettings } from '../../../config/app-config.service';
import type {
  AccountStatusNotification,
  MissingHoursReminderNotification,
  NotificationSender,
  PasswordResetNotification,
  PendingHoursDigestNotification,
  ProjectAutoActivatedNotification,
  ProjectInvoiceBlockedNotification,
  ProjectPaymentMilestoneReadyNotification,
  ProjectReactivatedFromHoldNotification,
  SupportBillingDigestNotification,
  SupportBundleLowBalanceNotification,
  TeamReportDataRequestEmail,
  ProjectTaskStatusEmail,
  UserInvitation,
} from '../../application/ports/notification.port';
import {
  renderAccountStatusChanged,
  renderMissingHoursReminder,
  renderPasswordReset,
  renderPendingHoursDigest,
  renderProjectAutoActivated,
  renderProjectInvoiceBlocked,
  renderProjectPaymentMilestoneReady,
  renderProjectReactivatedFromHold,
  renderSupportBillingDigest,
  renderSupportBundleLowBalance,
  renderTeamReportDataRequest,
  renderProjectTaskStatus,
  renderUserInvitation,
  type RenderedEmail,
} from './email-templates';
import { buildSupportBillingWorkbook } from './support-billing-workbook';

/** La parte del SDK que se usa: permite probar el adaptador sin red. */
export type ResendEmailsClient = Pick<Resend['emails'], 'send'>;

export class NotificationDeliveryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotificationDeliveryError';
  }
}

/**
 * Envía las notificaciones por Resend, desde el dominio propio `kora.kabeli.cl`
 * (los correos de Kora v1 salían de `kora-correos.online`; v1 ya no envía nada).
 *
 * El SDK no lanza: devuelve `{ data, error }`. Aquí se convierte el error en
 * excepción porque es el contrato que esperan los casos de uso —los que tratan
 * el aviso como opcional ya lo envuelven en try/catch—.
 *
 * No se registra el cuerpo ni los enlaces: llevan tokens de un solo uso.
 */
export class ResendNotificationSender implements NotificationSender {
  constructor(
    private readonly emails: ResendEmailsClient,
    private readonly settings: MailSettings,
    private readonly logger: Logger,
  ) {}

  sendUserInvitation(invitation: UserInvitation): Promise<void> {
    return this.deliver('user_invitation', invitation.email, renderUserInvitation(invitation, this.settings.webAppUrl));
  }

  sendPasswordReset(notification: PasswordResetNotification): Promise<void> {
    return this.deliver('password_reset', notification.email, renderPasswordReset(notification, this.settings.webAppUrl));
  }

  sendAccountStatusChanged(notification: AccountStatusNotification): Promise<void> {
    return this.deliver(
      'account_status_changed',
      notification.email,
      renderAccountStatusChanged(notification, this.settings.webAppUrl),
    );
  }

  sendProjectInvoiceBlocked(notification: ProjectInvoiceBlockedNotification): Promise<void> {
    return this.deliver(
      'project_invoice_blocked',
      notification.recipientEmail,
      renderProjectInvoiceBlocked(notification, this.settings.webAppUrl),
    );
  }

  sendProjectAutoActivated(notification: ProjectAutoActivatedNotification): Promise<void> {
    return this.deliver(
      'project_auto_activated',
      notification.recipientEmail,
      renderProjectAutoActivated(notification, this.settings.webAppUrl),
    );
  }

  sendProjectReactivatedFromHold(notification: ProjectReactivatedFromHoldNotification): Promise<void> {
    return this.deliver(
      'project_reactivated_from_hold',
      notification.recipientEmail,
      renderProjectReactivatedFromHold(notification, this.settings.webAppUrl),
    );
  }

  sendProjectPaymentMilestoneReady(notification: ProjectPaymentMilestoneReadyNotification): Promise<void> {
    return this.deliver(
      'project_payment_milestone_ready',
      notification.recipientEmail,
      renderProjectPaymentMilestoneReady(notification, this.settings.webAppUrl),
    );
  }

  sendMissingHoursReminder(notification: MissingHoursReminderNotification): Promise<void> {
    return this.deliver(
      'missing_hours_reminder',
      notification.recipientEmail,
      renderMissingHoursReminder(notification, this.settings.webAppUrl),
    );
  }

  sendPendingHoursDigest(notification: PendingHoursDigestNotification): Promise<void> {
    return this.deliver(
      'pending_hours_digest',
      notification.recipientEmail,
      renderPendingHoursDigest(notification, this.settings.webAppUrl),
    );
  }

  async sendSupportBillingDigest(notification: SupportBillingDigestNotification): Promise<void> {
    const workbook = await buildSupportBillingWorkbook(notification);
    return this.deliver(
      'support_billing_digest',
      notification.recipientEmail,
      renderSupportBillingDigest(notification, this.settings.webAppUrl),
      [workbook],
    );
  }

  sendSupportBundleLowBalance(notification: SupportBundleLowBalanceNotification): Promise<void> {
    return this.deliver(
      'support_bundle_low_balance',
      notification.recipientEmail,
      renderSupportBundleLowBalance(notification, this.settings.webAppUrl),
    );
  }

  sendTeamReportDataRequest(notification: TeamReportDataRequestEmail): Promise<void> {
    return this.deliver(
      'team_report_data_request',
      notification.recipientEmail,
      renderTeamReportDataRequest(notification, this.settings.webAppUrl),
    );
  }

  sendProjectTaskStatus(notification: ProjectTaskStatusEmail): Promise<void> {
    return this.deliver('project_task_' + notification.kind, notification.recipientEmail,
      renderProjectTaskStatus(notification, this.settings.webAppUrl));
  }

  private async deliver(
    kind: string,
    to: string,
    email: RenderedEmail,
    attachments: ReadonlyArray<{ filename: string; content: Buffer }> = [],
  ): Promise<void> {
    const redirectTo = this.settings.redirectTo;
    const recipient = redirectTo ?? to;
    const subject = redirectTo ? `[para ${to}] ${email.subject}` : email.subject;

    const { data, error } = await this.emails.send({
      from: this.settings.from,
      to: recipient,
      subject,
      html: email.html,
      text: email.text,
      ...(attachments.length > 0 ? { attachments: [...attachments] } : {}),
      // Etiquetas visibles en el panel de Resend: separan los envíos de v2 de los de v1.
      tags: [
        { name: 'app', value: 'kora2' },
        { name: 'kind', value: kind },
      ],
    });

    if (error) {
      this.logger.error('[notificación] Resend rechazó el envío', {
        kind,
        to: recipient,
        error: error.message,
        errorName: error.name,
      });
      throw new NotificationDeliveryError(`No se pudo enviar el correo (${kind}): ${error.message}`);
    }

    this.logger.info('[notificación] Correo enviado', {
      kind,
      to: recipient,
      ...(redirectTo ? { originalTo: to } : {}),
      resendId: data?.id ?? null,
    });
  }
}
