/**
 * Puerto de notificaciones salientes.
 *
 * Se define en términos de intención de negocio ("invita a este usuario"), no
 * de mecanismo ("envía este HTML"). Así cambiar de proveedor de correo, o
 * añadir un canal, no toca ningún caso de uso.
 */

export interface UserInvitation {
  readonly email: string;
  readonly firstName: string;
  readonly invitedByName: string;
  readonly setPasswordToken: string;
  readonly expiresAt: Date;
}

export interface PasswordResetNotification {
  readonly email: string;
  readonly firstName: string;
  readonly resetToken: string;
  readonly expiresAt: Date;
}

export interface AccountStatusNotification {
  readonly email: string;
  readonly firstName: string;
  readonly status: 'active' | 'disabled' | 'blocked';
  readonly reason?: string | undefined;
}

/** Base común de las 3 alertas de facturación/Hito 0 de proyecto — a Gerencia y líder PMO. */
interface ProjectBillingAlertBase {
  readonly recipientEmail: string;
  readonly recipientFirstName: string;
  readonly projectId: string;
  readonly projectName: string;
}

/** "Este proyecto aún no está Aprobado" — quien intentó facturar ya vio el error en pantalla; esto es el aviso aparte a Gerencia/PMO. */
export type ProjectInvoiceBlockedNotification = ProjectBillingAlertBase;

/** El proyecto pasó a Activo automáticamente al facturar el primer tramo (Hito 0). */
export type ProjectAutoActivatedNotification = ProjectBillingAlertBase;

/** Un proyecto `Detenido` se reactivó a Activo al facturar el primer tramo — "alerta de confirmación" del documento. */
export type ProjectReactivatedFromHoldNotification = ProjectBillingAlertBase;

/**
 * Un tramo de pago pasó a "Por facturar" porque el proyecto cumplió su hito
 * (aprobación, cambio de fase o fecha programada) — a Finanzas y Gerencia/PMO.
 */
export interface ProjectPaymentMilestoneReadyNotification extends ProjectBillingAlertBase {
  readonly clientName: string | null;
  readonly milestoneName: string;
  readonly percent: number | null;
  readonly amount: number;
  readonly currency: 'UF' | 'CLP' | 'USD';
  /** Qué hito se cumplió, ya redactado: "el proyecto fue aprobado", "el proyecto entró en Marcha blanca"… */
  readonly reason: string;
}

/** Un día hábil en que el usuario no completó su jornada. */
export interface MissingHoursDay {
  /** `YYYY-MM-DD`. */
  readonly date: string;
  readonly hoursRegistered: number;
}

/**
 * Recordatorio diario (18:00 Chile) a quien registra horas y tiene días hábiles
 * recientes bajo la jornada — ver `SendMissingHoursRemindersUseCase`.
 */
export interface MissingHoursReminderNotification {
  readonly recipientEmail: string;
  readonly recipientFirstName: string;
  readonly expectedHoursPerDay: number;
  /** Todos los días incompletos, en cualquier orden; la plantilla decide cuántos mostrar. */
  readonly days: readonly MissingHoursDay[];
}

export interface PendingHoursDigestItem {
  readonly kind: 'project' | 'no_project' | 'ticket';
  readonly ownerFullName: string;
  /** Proyecto, "Ticket · Proyecto" o la asignación de una hora sin proyecto (Vacaciones, Capacitación...). */
  readonly label: string;
  /** `YYYY-MM-DD`. */
  readonly date: string;
  readonly hours: number;
  readonly daysPending: number;
}

/** Resumen diario (08:00 Chile) a cada aprobador con horas esperando su decisión. */
export interface PendingHoursDigestNotification {
  readonly recipientEmail: string;
  readonly recipientFirstName: string;
  readonly items: readonly PendingHoursDigestItem[];
}

/**
 * Dónde cae un contrato en el resumen del mes, según el panel de Facturación:
 * - `to_invoice`: hay monto por facturar en el período en curso.
 * - `partially_invoiced`: se facturó una parte; queda saldo.
 * - `invoiced`: el período ya está facturado completo.
 * - `no_charge`: nada que facturar este mes (bolsa sin excedente, sin período vigente…).
 */
export type SupportBillingDigestStatus = 'to_invoice' | 'partially_invoiced' | 'invoiced' | 'no_charge';

export interface SupportBillingDigestItem {
  /** Slug (o id) del contrato: arma el enlace a su ficha. */
  readonly planPath: string;
  readonly clientName: string;
  readonly planName: string;
  readonly planType: 'monthly' | 'bundle' | 'on_demand';
  /** Ya redactado: "Mensual · acumulado", "Mensual · con vencimiento", "Bolsa", "A demanda". */
  readonly contractType: string;
  /** Moneda de todos los montos del contrato. */
  readonly currency: 'UF' | 'CLP' | 'USD';
  readonly status: SupportBillingDigestStatus;
  /**
   * El mismo monto que muestra el panel de Facturación: por facturar (`to_invoice`),
   * saldo pendiente (`partially_invoiced`), total facturado (`invoiced`) o 0.
   */
  readonly amount: number;
  /** Solo `to_invoice` en mensual/bolsa: la parte del monto que es cuota o bolsa (el resto es excedente). */
  readonly baseAmount: number;
  /** Solo `to_invoice`: HH que se cobran por hora — excedente en mensual/bolsa, todas en "a demanda". */
  readonly billedHours: number;
  /** Valor de cada una de `billedHours`: hora extra en mensual/bolsa, valor hora en "a demanda". */
  readonly hourRate: number;
  /** Valor hora del contrato tal como está cargado — 0 delata un contrato sin valor configurado. */
  readonly planValue: number;
  /** HH vendidas: por mes en mensual, la bolsa completa en bolsa, 0 en "a demanda". */
  readonly contractedHours: number;
  /** Solo bolsa: HH aprobadas desde el inicio del contrato hasta el cierre del mes. */
  readonly consumedHours: number;
  /** HH aprobadas del contrato en el mes que termina — contexto, no siempre es lo que se cobra. */
  readonly usedHours: number;
  /** HH del mes aún por aprobar — no entran en el monto hasta que se aprueben. */
  readonly pendingHours: number;
  /** Folios de las facturas del mes ya registradas (facturado o facturado parcial). */
  readonly invoiceFolios: readonly string[];
}

/**
 * Resumen de fin de mes (último día hábil) a admin/PMO: los contratos de
 * soporte vigentes y lo que hay que cobrar, con el detalle en un Excel adjunto.
 */
export interface SupportBillingDigestNotification {
  readonly recipientEmail: string;
  readonly recipientFirstName: string;
  /** "octubre de 2026". */
  readonly monthLabel: string;
  /** Día del corte (`YYYY-MM-DD`): hasta aquí llegan las HH y los montos. */
  readonly cutoffDate: string;
  /** Todos los contratos vigentes en el mes, también los "a demanda" sin movimiento (van solo al Excel). */
  readonly items: readonly SupportBillingDigestItem[];
}

/** Por qué le llega el aviso de bolsa a cada destinatario — se lo dice el propio correo. */
export type SupportBundleAlertRecipientRole = 'admin' | 'commercial' | 'leader';

/**
 * Una bolsa de soporte llegó al 80% de consumo (le queda 20% o menos) — a
 * admin/PMO, al responsable comercial del cliente y a los líderes del contrato.
 */
export interface SupportBundleLowBalanceNotification {
  readonly recipientEmail: string;
  readonly recipientFirstName: string;
  /** Uno o más: un mismo usuario puede ser líder y admin a la vez. */
  readonly recipientRoles: readonly SupportBundleAlertRecipientRole[];
  /** Slug (o id) del contrato: arma el enlace a su ficha. */
  readonly planPath: string;
  readonly clientName: string;
  readonly planName: string;
  readonly contractedHours: number;
  /** Las mismas HH consumidas que muestra la ficha del contrato. */
  readonly usedHours: number;
  /** `contractedHours - usedHours`; negativo si ya se pasó de la bolsa. */
  readonly remainingHours: number;
  /** `usedHours / contractedHours` × 100, redondeado a entero. */
  readonly usedPercent: number;
  /** Fin del contrato (`YYYY-MM-DD`), si tiene. */
  readonly endDate: string | null;
  /** Valor de la HH extra una vez agotada la bolsa, en la moneda del contrato. */
  readonly extraHourValue: number;
  readonly currency: 'UF' | 'CLP' | 'USD';
}

/**
 * Correo de respaldo de "Pedir datos a los Líderes PM" (Reporte de equipo): sale
 * cuando el Líder PM no abrió la notificación en Kora dentro de 48 h.
 */
export interface TeamReportDataRequestEmail {
  readonly recipientEmail: string;
  readonly recipientFirstName: string;
  readonly requestedByName: string;
  readonly teamName: string;
  readonly note: string | null;
  readonly items: ReadonlyArray<{
    readonly projectSlug: string;
    readonly projectName: string;
    readonly clientName: string | null;
    /** Ya redactado: "sin fechas", "sin HH asignadas y sin fechas". */
    readonly missing: string;
  }>;
}

/** Aviso de tarea enviada a revisión o devuelta para correcciones. */
export interface ProjectTaskStatusEmail {
  readonly recipientEmail: string;
  readonly recipientFirstName: string;
  readonly kind: 'review_requested' | 'returned';
  readonly projectName: string;
  readonly projectSlug: string;
  readonly taskName: string;
  readonly assigneeName: string | null;
  readonly reason: string | null;
}

export interface NotificationSender {
  sendUserInvitation(invitation: UserInvitation): Promise<void>;
  sendPasswordReset(notification: PasswordResetNotification): Promise<void>;
  sendAccountStatusChanged(notification: AccountStatusNotification): Promise<void>;
  sendProjectInvoiceBlocked(notification: ProjectInvoiceBlockedNotification): Promise<void>;
  sendProjectAutoActivated(notification: ProjectAutoActivatedNotification): Promise<void>;
  sendProjectReactivatedFromHold(notification: ProjectReactivatedFromHoldNotification): Promise<void>;
  sendProjectPaymentMilestoneReady(notification: ProjectPaymentMilestoneReadyNotification): Promise<void>;
  sendMissingHoursReminder(notification: MissingHoursReminderNotification): Promise<void>;
  sendPendingHoursDigest(notification: PendingHoursDigestNotification): Promise<void>;
  sendSupportBillingDigest(notification: SupportBillingDigestNotification): Promise<void>;
  sendSupportBundleLowBalance(notification: SupportBundleLowBalanceNotification): Promise<void>;
  sendTeamReportDataRequest(notification: TeamReportDataRequestEmail): Promise<void>;
  sendProjectTaskStatus(notification: ProjectTaskStatusEmail): Promise<void>;
}

export const NOTIFICATION_SENDER = Symbol('NotificationSender');
