import type {
  AccountStatusNotification,
  MissingHoursReminderNotification,
  PasswordResetNotification,
  PendingHoursDigestItem,
  PendingHoursDigestNotification,
  ProjectAutoActivatedNotification,
  ProjectInvoiceBlockedNotification,
  ProjectPaymentMilestoneReadyNotification,
  ProjectReactivatedFromHoldNotification,
  SupportBillingDigestItem,
  SupportBillingDigestNotification,
  SupportBundleAlertRecipientRole,
  SupportBundleLowBalanceNotification,
  TeamReportDataRequestEmail,
  ProjectTaskStatusEmail,
  UserInvitation,
} from '../../application/ports/notification.port';

/**
 * Plantillas de los correos de Kora.
 *
 * Funciones puras (datos → asunto + HTML + texto) para poder probarlas sin
 * proveedor. El layout replica el de los correos de Kora v1 —franja lima, logo,
 * saludo, botón azul marino, pie gris— para que el usuario no note el cambio de
 * plataforma. HTML en tablas y estilos en línea: es lo único que respetan
 * Outlook y Gmail por igual.
 */

export interface RenderedEmail {
  readonly subject: string;
  readonly html: string;
  readonly text: string;
}

const FONT = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const NAVY = '#122235';
const MUTED = '#64748b';
const BORDER = '#e5e7eb';

/**
 * Logo servido siempre desde producción, no desde `WEB_APP_URL`: en local y en
 * ambientes de prueba esa URL es `localhost` o un host privado, y el cliente de
 * correo (o el proxy de imágenes de Gmail) no puede descargarlo.
 */
const KORA_LOGO_URL = 'https://kora.kabeli.cl/images/kora-logo-pdf.png';

/** Todo dato de usuario (nombres, motivos, nombres de proyecto) pasa por aquí antes de entrar al HTML. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatDateTime(date: Date): string {
  return date.toLocaleString('es-CL', {
    timeZone: 'America/Santiago',
    dateStyle: 'long',
    timeStyle: 'short',
  });
}

interface LayoutInput {
  readonly webAppUrl: string;
  readonly subject: string;
  readonly firstName: string;
  /** Párrafos ya escapados (o un bloque `<table>` ya armado, que se inserta sin envolver). */
  readonly paragraphs: readonly string[];
  readonly action?: { readonly label: string; readonly url: string };
  readonly footer: string;
}

function layout(input: LayoutInput): string {
  // Un bloque `<table>` (p.ej. `detailTable`) va tal cual: una tabla dentro de `<p>` es HTML inválido.
  const paragraphs = input.paragraphs
    .map((p) =>
      p.startsWith('<table') ? p : `<p style="margin:0 0 12px; font-size:15px; line-height:22px; color:${MUTED};">${p}</p>`,
    )
    .join('\n              ');

  const action = input.action
    ? `<tr>
            <td class="kora-px" style="padding:12px 40px 4px;">
              <a href="${escapeHtml(input.action.url)}" style="display:inline-block; background-color:${NAVY}; color:#ffffff; text-decoration:none; font-family:${FONT}; font-size:15px; font-weight:600; padding:12px 24px; border-radius:8px;">
                ${escapeHtml(input.action.label)}
              </a>
            </td>
          </tr>`
    : '';

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(input.subject)}</title>
<style>
  @media (max-width: 600px) {
    .kora-container { width: 100% !important; }
    .kora-px { padding-left: 24px !important; padding-right: 24px !important; }
  }
</style>
</head>
<body style="margin:0; padding:0; background-color:#f1f3f5;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f3f5;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" class="kora-container" width="600" cellpadding="0" cellspacing="0" style="width:600px; max-width:600px; background-color:#ffffff; border-radius:12px; border:1px solid ${BORDER};">
          <tr>
            <td style="padding:0; border-radius:12px 12px 0 0; background-color:#bbfd53; line-height:4px; font-size:4px;">&nbsp;</td>
          </tr>
          <tr>
            <td class="kora-px" style="padding:32px 40px 20px;">
              <img src="${KORA_LOGO_URL}" width="120" height="61" alt="Kora" style="display:block; border:0; outline:none;">
            </td>
          </tr>
          <tr>
            <td class="kora-px" style="padding:4px 40px 0; font-family:${FONT};">
              <p style="margin:0 0 6px; font-size:20px; line-height:28px; font-weight:700; color:${NAVY};">Hola ${escapeHtml(input.firstName)},</p>
              ${paragraphs}
            </td>
          </tr>
          ${action}
          <tr>
            <td class="kora-px" style="padding:20px 40px 32px; font-family:${FONT}; font-size:12px; line-height:18px; color:#94a3b8;">
              <hr style="border:none; border-top:1px solid ${BORDER}; margin:0 0 16px;">
              ${escapeHtml(input.footer)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/** Versión texto plano: la usan clientes sin HTML y mejora la entregabilidad. */
function plainText(firstName: string, lines: readonly string[], footer: string): string {
  return [`Hola ${firstName},`, '', ...lines, '', '—', footer].join('\n');
}

function setPasswordUrl(webAppUrl: string, token: string): string {
  return `${webAppUrl}/definir-contrasena?token=${encodeURIComponent(token)}`;
}

function projectUrl(webAppUrl: string, projectId: string): string {
  return `${webAppUrl}/proyectos/${encodeURIComponent(projectId)}`;
}

const AUTOMATIC_FOOTER = 'Este es un correo automático de Kora. No respondas a este mensaje.';

export function renderUserInvitation(input: UserInvitation, webAppUrl: string): RenderedEmail {
  const subject = 'Kora: te dieron acceso a la plataforma';
  const url = setPasswordUrl(webAppUrl, input.setPasswordToken);
  const expires = formatDateTime(input.expiresAt);
  const footer = 'Si no esperabas esta invitación, puedes ignorar este mensaje.';

  return {
    subject,
    html: layout({
      webAppUrl,
      subject,
      firstName: input.firstName,
      paragraphs: [
        `${escapeHtml(input.invitedByName)} te dio acceso a Kora. Para entrar, define tu contraseña.`,
        `El enlace vence el ${escapeHtml(expires)} (hora de Chile).`,
      ],
      action: { label: 'Definir mi contraseña', url },
      footer,
    }),
    text: plainText(
      input.firstName,
      [
        `${input.invitedByName} te dio acceso a Kora. Para entrar, define tu contraseña:`,
        url,
        '',
        `El enlace vence el ${expires} (hora de Chile).`,
      ],
      footer,
    ),
  };
}

export function renderPasswordReset(input: PasswordResetNotification, webAppUrl: string): RenderedEmail {
  const subject = 'Kora: restablece tu contraseña';
  const url = setPasswordUrl(webAppUrl, input.resetToken);
  const expires = formatDateTime(input.expiresAt);
  const footer = 'Si no pediste este cambio, ignora este mensaje: tu contraseña actual sigue funcionando.';

  return {
    subject,
    html: layout({
      webAppUrl,
      subject,
      firstName: input.firstName,
      paragraphs: [
        'Recibimos una solicitud para restablecer tu contraseña de Kora.',
        `El enlace vence el ${escapeHtml(expires)} y solo puede usarse una vez.`,
      ],
      action: { label: 'Restablecer contraseña', url },
      footer,
    }),
    text: plainText(
      input.firstName,
      [
        'Recibimos una solicitud para restablecer tu contraseña de Kora:',
        url,
        '',
        `El enlace vence el ${expires} y solo puede usarse una vez.`,
      ],
      footer,
    ),
  };
}

const STATUS_COPY: Record<AccountStatusNotification['status'], { subject: string; body: string }> = {
  active: {
    subject: 'Kora: tu cuenta está activa',
    body: 'Tu cuenta de Kora fue reactivada. Ya puedes iniciar sesión.',
  },
  disabled: {
    subject: 'Kora: tu cuenta fue deshabilitada',
    body: 'Tu cuenta de Kora fue deshabilitada y ya no puedes iniciar sesión.',
  },
  blocked: {
    subject: 'Kora: tu cuenta fue bloqueada',
    body: 'Tu cuenta de Kora fue bloqueada y ya no puedes iniciar sesión.',
  },
};

export function renderAccountStatusChanged(
  input: AccountStatusNotification,
  webAppUrl: string,
): RenderedEmail {
  const copy = STATUS_COPY[input.status];
  const reason = input.reason?.trim();
  const footer = 'Si crees que es un error, contacta a un administrador de Kora.';

  return {
    subject: copy.subject,
    html: layout({
      webAppUrl,
      subject: copy.subject,
      firstName: input.firstName,
      paragraphs: [copy.body, ...(reason ? [`Motivo: ${escapeHtml(reason)}`] : [])],
      ...(input.status === 'active'
        ? { action: { label: 'Ir a Kora', url: `${webAppUrl}/login` } }
        : {}),
      footer,
    }),
    text: plainText(
      input.firstName,
      [copy.body, ...(reason ? [`Motivo: ${reason}`] : [])],
      footer,
    ),
  };
}

type ProjectAlert =
  | ProjectInvoiceBlockedNotification
  | ProjectAutoActivatedNotification
  | ProjectReactivatedFromHoldNotification;

function renderProjectAlert(
  input: ProjectAlert,
  webAppUrl: string,
  subject: string,
  body: (projectName: string) => string,
): RenderedEmail {
  const url = projectUrl(webAppUrl, input.projectId);

  return {
    subject,
    html: layout({
      webAppUrl,
      subject,
      firstName: input.recipientFirstName,
      paragraphs: [body(`<strong style="color:${NAVY};">${escapeHtml(input.projectName)}</strong>`)],
      action: { label: 'Ver proyecto', url },
      footer: AUTOMATIC_FOOTER,
    }),
    text: plainText(input.recipientFirstName, [body(input.projectName), '', url], AUTOMATIC_FOOTER),
  };
}

export function renderProjectInvoiceBlocked(
  input: ProjectInvoiceBlockedNotification,
  webAppUrl: string,
): RenderedEmail {
  return renderProjectAlert(
    input,
    webAppUrl,
    `Kora: factura bloqueada en ${input.projectName}`,
    (name) =>
      `Se intentó facturar un hito del proyecto ${name}, pero el proyecto aún no está Aprobado. La factura no se emitió.`,
  );
}

export function renderProjectAutoActivated(
  input: ProjectAutoActivatedNotification,
  webAppUrl: string,
): RenderedEmail {
  return renderProjectAlert(
    input,
    webAppUrl,
    `Kora: ${input.projectName} pasó a Activo`,
    (name) =>
      `Se facturó el primer tramo (Hito 0) del proyecto ${name}, por lo que pasó automáticamente a Activo.`,
  );
}

/** Mismo formato que `formatMoney` del front: UF con 2 decimales, CLP/USD con separador de miles chileno. */
export function formatMoney(value: number, currency: ProjectPaymentMilestoneReadyNotification['currency']): string {
  if (currency === 'UF') return `${value.toFixed(2)} UF`;
  return `${value.toLocaleString('es-CL', { maximumFractionDigits: 2 })} ${currency}`;
}

/** Filas "etiqueta: valor" del detalle del tramo — tabla, no `<dl>`: Outlook no la respeta. */
function detailTable(rows: ReadonlyArray<readonly [string, string]>): string {
  const cells = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 12px; font-size:13px; color:${MUTED}; border-bottom:1px solid ${BORDER}; width:40%;">${escapeHtml(label)}</td>` +
        `<td style="padding:8px 12px; font-size:14px; font-weight:600; color:${NAVY}; border-bottom:1px solid ${BORDER};">${escapeHtml(value)}</td></tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 16px; border:1px solid ${BORDER}; border-radius:8px; border-collapse:separate; font-family:${FONT};">${cells}</table>`;
}

export function renderProjectPaymentMilestoneReady(
  input: ProjectPaymentMilestoneReadyNotification,
  webAppUrl: string,
): RenderedEmail {
  const subject = `Kora: tramo "${input.milestoneName}" por facturar en ${input.projectName}`;
  const url = `${webAppUrl}/facturacion`;
  const amount = formatMoney(input.amount, input.currency);
  const rows: Array<readonly [string, string]> = [
    ['Proyecto', input.projectName],
    ...(input.clientName ? [['Cliente', input.clientName] as const] : []),
    ['Tramo', input.percent !== null ? `${input.milestoneName} (${input.percent.toLocaleString('es-CL')}%)` : input.milestoneName],
    ['Monto', amount],
  ];
  const intro = (name: string, milestone: string, reason: string, status: string) =>
    `El proyecto ${name} cumplió el hito del tramo ${milestone}: ${reason}. El tramo quedó en estado ${status}.`;

  return {
    subject,
    html: layout({
      webAppUrl,
      subject,
      firstName: input.recipientFirstName,
      paragraphs: [
        intro(
          `<strong style="color:${NAVY};">${escapeHtml(input.projectName)}</strong>`,
          `<strong style="color:${NAVY};">${escapeHtml(input.milestoneName)}</strong>`,
          escapeHtml(input.reason),
          `<strong style="color:${NAVY};">Por facturar</strong>`,
        ),
        detailTable(rows),
        'Emite la factura y regístrala en Kora (folio y fecha de emisión) para dejar el tramo como Facturado.',
      ],
      action: { label: 'Ir a Facturación', url },
      footer: AUTOMATIC_FOOTER,
    }),
    text: plainText(
      input.recipientFirstName,
      [
        intro(input.projectName, input.milestoneName, input.reason, 'Por facturar'),
        '',
        ...rows.map(([label, value]) => `${label}: ${value}`),
        '',
        'Emite la factura y regístrala en Kora (folio y fecha de emisión) para dejar el tramo como Facturado:',
        url,
      ],
      AUTOMATIC_FOOTER,
    ),
  };
}

export function renderProjectReactivatedFromHold(
  input: ProjectReactivatedFromHoldNotification,
  webAppUrl: string,
): RenderedEmail {
  return renderProjectAlert(
    input,
    webAppUrl,
    `Kora: ${input.projectName} se reactivó`,
    (name) =>
      `El proyecto ${name} estaba Detenido y se reactivó a Activo al facturar el primer tramo (Hito 0). Confirma que el cambio es correcto.`,
  );
}

// ─────────────────────────── Recordatorios de horas ───────────────────────────

/** Cuántos días se listan en el recordatorio: los más recientes; el resto se resume en una línea. */
const MAX_MISSING_DAYS_SHOWN = 20;
/** Cuántas solicitudes se listan en el resumen del aprobador; el resto se resume en una línea. */
const MAX_DIGEST_ITEMS_SHOWN = 60;

const WEEKDAYS_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/** `2026-10-13` → `Lunes 13/10`. La fecha ya es local (Chile): se lee en UTC para no correrla un día. */
function formatWeekdayDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number) as [number, number, number];
  const weekday = WEEKDAYS_ES[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${weekday} ${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`;
}

/** `2026-10-13` → `13/10/2026`. */
function formatShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

export function formatHours(hours: number): string {
  return `${hours.toLocaleString('es-CL', { maximumFractionDigits: 2 })}h`;
}

function plural(count: number, singular: string, pluralForm: string): string {
  return count === 1 ? singular : pluralForm;
}

/** Filas "dato | valor a la derecha" — misma tabla que `detailTable`, con la segunda columna alineada a la derecha. */
function listTable(rows: ReadonlyArray<{ readonly main: string; readonly sub?: string; readonly value: string }>): string {
  const cells = rows
    .map(
      (row) =>
        `<tr><td style="padding:10px 12px; border-bottom:1px solid ${BORDER}; vertical-align:top;">` +
        `<div style="font-size:14px; font-weight:600; color:${NAVY};">${row.main}</div>` +
        (row.sub ? `<div style="margin-top:2px; font-size:13px; color:${MUTED};">${row.sub}</div>` : '') +
        `</td><td style="padding:10px 12px; border-bottom:1px solid ${BORDER}; font-size:13px; font-weight:600; color:${NAVY}; text-align:right; white-space:nowrap; vertical-align:top;">${row.value}</td></tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 16px; border:1px solid ${BORDER}; border-radius:8px; border-collapse:separate; font-family:${FONT};">${cells}</table>`;
}

export function renderMissingHoursReminder(input: MissingHoursReminderNotification, webAppUrl: string): RenderedEmail {
  const total = input.days.length;
  const newestFirst = [...input.days].sort((a, b) => b.date.localeCompare(a.date));
  const shown = newestFirst.slice(0, MAX_MISSING_DAYS_SHOWN).reverse();
  const hidden = total - shown.length;

  const subject = `Kora: te faltan ${total} ${plural(total, 'día', 'días')} por registrar horas`;
  const url = `${webAppUrl}/horas`;
  const footer = 'Este es un correo automático de Kora. Si ya registraste estas horas, puedes ignorar este mensaje.';
  const intro = `No completaste tus ${input.expectedHoursPerDay} horas registradas para ${plural(total, 'el siguiente día', 'los siguientes días')}:`;
  const describe = (hours: number) =>
    hours > 0 ? `${formatHours(hours)} de ${formatHours(input.expectedHoursPerDay)}` : 'sin registrar';
  const olderNote =
    hidden > 0
      ? `Y ${hidden} ${plural(hidden, 'día más antiguo', 'días más antiguos')} también sin completar — revisa tu historial en Kora.`
      : null;

  return {
    subject,
    html: layout({
      webAppUrl,
      subject,
      firstName: input.recipientFirstName,
      paragraphs: [
        escapeHtml(intro),
        listTable(shown.map((day) => ({ main: escapeHtml(formatWeekdayDate(day.date)), value: escapeHtml(describe(day.hoursRegistered)) }))),
        ...(olderNote ? [escapeHtml(olderNote)] : []),
      ],
      action: { label: 'Registrar horas', url },
      footer,
    }),
    text: plainText(
      input.recipientFirstName,
      [
        intro,
        '',
        ...shown.map((day) => `  - ${formatWeekdayDate(day.date)} (${describe(day.hoursRegistered)})`),
        ...(olderNote ? ['', olderNote] : []),
        '',
        `Registrar horas: ${url}`,
      ],
      footer,
    ),
  };
}

const DIGEST_SECTIONS: ReadonlyArray<{ readonly kind: PendingHoursDigestItem['kind']; readonly title: string }> = [
  { kind: 'project', title: 'Horas de proyecto' },
  { kind: 'no_project', title: 'Horas sin proyecto' },
  { kind: 'ticket', title: 'Horas de soporte (tickets)' },
];

export function renderPendingHoursDigest(input: PendingHoursDigestNotification, webAppUrl: string): RenderedEmail {
  const total = input.items.length;
  const totalHours = input.items.reduce((sum, item) => sum + item.hours, 0);
  const shown = [...input.items]
    .sort((a, b) => a.date.localeCompare(b.date) || a.ownerFullName.localeCompare(b.ownerFullName))
    .slice(0, MAX_DIGEST_ITEMS_SHOWN);
  const hidden = total - shown.length;

  const subject = `Kora: tienes ${total} ${plural(total, 'solicitud de horas', 'solicitudes de horas')} por aprobar`;
  const url = `${webAppUrl}/horas/aprobaciones`;
  const footer = 'Este es un correo automático de Kora. Si ya revisaste estas horas, puedes ignorar este mensaje.';
  const intro = `Tienes ${total} ${plural(total, 'solicitud pendiente', 'solicitudes pendientes')} de aprobar en Kora (${formatHours(totalHours)} en total).`;
  const pendingFor = (item: PendingHoursDigestItem) =>
    `${item.daysPending} ${plural(item.daysPending, 'día', 'días')} pendiente`;
  const olderNote = hidden > 0 ? `Y ${hidden} ${plural(hidden, 'solicitud más', 'solicitudes más')} — revísalas en Kora.` : null;

  const htmlSections: string[] = [];
  const textSections: string[] = [];
  for (const section of DIGEST_SECTIONS) {
    const items = shown.filter((item) => item.kind === section.kind);
    if (items.length === 0) continue;
    htmlSections.push(
      `<strong style="font-size:12px; letter-spacing:0.04em; text-transform:uppercase; color:${MUTED};">${escapeHtml(section.title)}</strong>`,
      listTable(
        items.map((item) => ({
          main: escapeHtml(item.ownerFullName),
          sub: escapeHtml(`${item.label} · ${formatShortDate(item.date)} · ${pendingFor(item)}`),
          value: escapeHtml(formatHours(item.hours)),
        })),
      ),
    );
    textSections.push(
      '',
      `${section.title}:`,
      ...items.map((item) => `  - ${item.ownerFullName} · ${item.label} · ${formatHours(item.hours)} (${formatShortDate(item.date)}, ${pendingFor(item)})`),
    );
  }

  return {
    subject,
    html: layout({
      webAppUrl,
      subject,
      firstName: input.recipientFirstName,
      paragraphs: [escapeHtml(intro), ...htmlSections, ...(olderNote ? [escapeHtml(olderNote)] : [])],
      action: { label: 'Ir a aprobar horas', url },
      footer,
    }),
    text: plainText(
      input.recipientFirstName,
      [intro, '', `Ir a aprobar horas: ${url}`, ...textSections, ...(olderNote ? ['', olderNote] : [])],
      footer,
    ),
  };
}

// ─────────────────────────── Facturación de soporte ───────────────────────────

const WARNING = '#b45309';
type DigestCurrency = SupportBillingDigestItem['currency'];
const DIGEST_CURRENCIES: readonly DigestCurrency[] = ['UF', 'CLP', 'USD'];

/** Lo que falta facturar, sumado por moneda — nunca se mezclan UF, CLP y USD en una cifra. */
function digestTotals(items: readonly SupportBillingDigestItem[]): Array<{ currency: DigestCurrency; amount: number }> {
  return DIGEST_CURRENCIES.map((currency) => ({
    currency,
    amount:
      Math.round(items.filter((item) => item.currency === currency).reduce((sum, item) => sum + item.amount, 0) * 100) / 100,
  })).filter((total) => total.amount > 0);
}

/** De dónde sale el monto: "Cuota 36,00 UF + 3h extra × 1,50 UF", "14h × 1,20 UF", "Saldo de una facturación parcial". */
export function digestBreakdown(item: SupportBillingDigestItem): string | null {
  if (item.status === 'partially_invoiced') return 'Saldo de una facturación parcial';
  if (item.status !== 'to_invoice') return null;
  const perHour = (label: string) => `${formatHours(item.billedHours)}${label} × ${formatMoney(item.hourRate, item.currency)}`;
  if (item.planType === 'on_demand') return `${perHour('')} aprobadas sin facturar`;
  const base = item.baseAmount > 0 ? `${item.planType === 'bundle' ? 'Bolsa' : 'Cuota'} ${formatMoney(item.baseAmount, item.currency)}` : null;
  // HH extra sin valor (hora extra en 0) no suman al monto: mostrarlas haría creer que se cobran.
  const extra = item.billedHours > 0 && item.hourRate > 0 ? perHour(' extra') : null;
  return [base, extra].filter(Boolean).join(' + ') || null;
}

/** Lo que conviene revisar antes de facturar: HH por aprobar (con su monto estimado en "a demanda"). */
function digestWarnings(item: SupportBillingDigestItem): string[] {
  if (item.pendingHours <= 0) return [];
  const estimate = item.planType === 'on_demand' ? ` (≈ ${formatMoney(item.pendingHours * item.hourRate, item.currency)} más)` : '';
  return [`${formatHours(item.pendingHours)} por aprobar${estimate}`];
}

/** "A demanda" sin monto ni HH en el mes: va solo al Excel, en el correo sería ruido. */
export function isIdleSupportBillingItem(item: SupportBillingDigestItem): boolean {
  return item.planType === 'on_demand' && item.status === 'no_charge' && item.usedHours === 0 && item.pendingHours === 0;
}

function digestSectionTitle(text: string): string {
  return `<strong style="color:${NAVY}; font-size:14px;">${escapeHtml(text)}</strong>`;
}

/** Totales destacados arriba del correo — una fila por moneda. */
function digestTotalsTable(totals: ReadonlyArray<{ currency: DigestCurrency; amount: number }>): string {
  const rows = totals
    .map(
      (total) =>
        `<tr><td style="padding:10px 16px; font-size:14px; color:${MUTED};">Total por facturar${totals.length > 1 ? ` en ${total.currency}` : ''}</td>` +
        `<td style="padding:10px 16px; font-size:22px; font-weight:700; color:${NAVY}; text-align:right; white-space:nowrap;">${escapeHtml(formatMoney(total.amount, total.currency))}</td></tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 16px; background-color:#f8fafc; border:1px solid ${BORDER}; border-radius:8px; border-collapse:separate; font-family:${FONT};">${rows}</table>`;
}

export function renderSupportBillingDigest(input: SupportBillingDigestNotification, webAppUrl: string): RenderedEmail {
  const toInvoice = input.items.filter((item) => item.status === 'to_invoice' || item.status === 'partially_invoiced');
  const invoiced = input.items.filter((item) => item.status === 'invoiced');
  const noCharge = input.items.filter((item) => item.status === 'no_charge' && !isIdleSupportBillingItem(item));
  const totals = digestTotals(toInvoice);
  const totalsLabel = totals.map((total) => formatMoney(total.amount, total.currency)).join(' + ');

  const subject =
    totals.length > 0
      ? `Kora: ${totalsLabel} por facturar en soporte — ${input.monthLabel}`
      : `Kora: soporte de ${input.monthLabel}, nada pendiente por facturar`;
  const url = `${webAppUrl}/facturacion`;
  const planUrl = (item: SupportBillingDigestItem) => `${webAppUrl}/soporte/${encodeURIComponent(item.planPath)}`;
  const count = toInvoice.length;
  const intro =
    count > 0
      ? `Termina ${input.monthLabel}. Hay ${count} ${plural(count, 'contrato de soporte', 'contratos de soporte')} por facturar, con los mismos montos del panel de Facturación:`
      : `Termina ${input.monthLabel} y no quedan contratos de soporte por facturar.`;
  const attachmentNote = 'El detalle de todos los contratos va en el Excel adjunto.';
  const hasPending = toInvoice.some((item) => item.pendingHours > 0);
  const pendingFooter = hasPending
    ? 'Las HH por aprobar no están incluidas en el monto hasta que se aprueben: revísalas antes de emitir la factura.'
    : null;

  const subLines = (item: SupportBillingDigestItem, withBreakdown: boolean) => {
    const context = item.usedHours > 0 ? `${formatHours(item.usedHours)} aprobadas en el mes` : null;
    const lines = [escapeHtml(`${item.planName} · ${item.contractType}`)];
    const detail = [withBreakdown ? digestBreakdown(item) : null, context].filter(Boolean).join(' · ');
    if (detail) lines.push(escapeHtml(detail));
    const warnings = digestWarnings(item);
    if (warnings.length > 0) lines.push(`<span style="color:${WARNING};">⚠ ${escapeHtml(warnings.join(' · '))}</span>`);
    return lines.join('<br>');
  };
  const row = (item: SupportBillingDigestItem, withBreakdown: boolean) => ({
    main: `<a href="${escapeHtml(planUrl(item))}" style="color:${NAVY}; text-decoration:none;">${escapeHtml(item.clientName)}</a>`,
    sub: subLines(item, withBreakdown),
    value: escapeHtml(formatMoney(item.amount, item.currency)),
  });
  const noChargeLine = noCharge.map((item) => `${item.clientName} (${item.contractType})`).join(' · ');

  const textItem = (item: SupportBillingDigestItem, withBreakdown: boolean) => {
    const detail = [
      `${item.planName} · ${item.contractType}`,
      withBreakdown ? digestBreakdown(item) : null,
      item.usedHours > 0 ? `${formatHours(item.usedHours)} aprobadas en el mes` : null,
      ...digestWarnings(item).map((warning) => `⚠ ${warning}`),
    ].filter(Boolean);
    return `  - ${item.clientName}: ${formatMoney(item.amount, item.currency)} (${detail.join(' · ')})`;
  };

  return {
    subject,
    html: layout({
      webAppUrl,
      subject,
      firstName: input.recipientFirstName,
      paragraphs: [
        escapeHtml(intro),
        ...(count > 0
          ? [digestTotalsTable(totals), digestSectionTitle(`Por facturar (${count})`), listTable(toInvoice.map((item) => row(item, true)))]
          : []),
        ...(pendingFooter ? [escapeHtml(pendingFooter)] : []),
        ...(invoiced.length > 0
          ? [digestSectionTitle(`Ya facturado este mes (${invoiced.length})`), listTable(invoiced.map((item) => row(item, false)))]
          : []),
        ...(noCharge.length > 0
          ? [`${digestSectionTitle(`Sin cobro este mes (${noCharge.length})`)}<br>${escapeHtml(noChargeLine)}`]
          : []),
        escapeHtml(attachmentNote),
      ],
      action: { label: 'Ir a Facturación', url },
      footer: AUTOMATIC_FOOTER,
    }),
    text: plainText(
      input.recipientFirstName,
      [
        intro,
        ...(count > 0
          ? [
              '',
              ...totals.map((total) => `Total por facturar: ${formatMoney(total.amount, total.currency)}`),
              '',
              `POR FACTURAR (${count})`,
              ...toInvoice.map((item) => textItem(item, true)),
            ]
          : []),
        ...(pendingFooter ? ['', pendingFooter] : []),
        ...(invoiced.length > 0
          ? ['', `YA FACTURADO ESTE MES (${invoiced.length})`, ...invoiced.map((item) => textItem(item, false))]
          : []),
        ...(noCharge.length > 0 ? ['', `SIN COBRO ESTE MES (${noCharge.length})`, `  ${noChargeLine}`] : []),
        '',
        attachmentNote,
        `Ir a Facturación: ${url}`,
      ],
      AUTOMATIC_FOOTER,
    ),
  };
}

// ─────────────────────────── Bolsa de soporte por agotarse ───────────────────────────

const DANGER = '#b91c1c';

const BUNDLE_ROLE_LABELS: Record<SupportBundleAlertRecipientRole, string> = {
  admin: 'administrador de Kora',
  commercial: 'responsable comercial del cliente',
  leader: 'líder del contrato',
};

/** "a, b y c". */
function joinWithY(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;
}

/** Barra de consumo en tablas (Outlook no respeta `div` con ancho). */
function usageBar(percent: number, color: string): string {
  const filled = Math.min(Math.max(Math.round(percent), 0), 100);
  const rest = 100 - filled;
  return (
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 6px; border-collapse:separate; border-radius:6px; overflow:hidden;"><tr>` +
    `<td width="${filled}%" style="height:10px; line-height:10px; font-size:0; background-color:${color};">&nbsp;</td>` +
    (rest > 0 ? `<td width="${rest}%" style="height:10px; line-height:10px; font-size:0; background-color:${BORDER};">&nbsp;</td>` : '') +
    `</tr></table>`
  );
}

export function renderSupportBundleLowBalance(input: SupportBundleLowBalanceNotification, webAppUrl: string): RenderedEmail {
  const exhausted = input.remainingHours <= 0;
  const percent = `${input.usedPercent}%`;
  const subject = exhausted
    ? `Kora: la bolsa de soporte de ${input.clientName} se agotó (${percent})`
    : `Kora: la bolsa de soporte de ${input.clientName} va en ${percent} — quedan ${formatHours(input.remainingHours)}`;
  const url = `${webAppUrl}/soporte/${encodeURIComponent(input.planPath)}`;
  const color = exhausted ? DANGER : WARNING;

  const intro = (client: string, plan: string, pct: string, balance: string) =>
    exhausted
      ? `La bolsa de soporte ${plan} de ${client} ya consumió el ${pct} de sus horas: ${balance}.`
      : `La bolsa de soporte ${plan} de ${client} lleva consumido el ${pct} de sus horas: ${balance}.`;
  const balanceText = exhausted
    ? input.remainingHours < 0
      ? `se pasó en ${formatHours(-input.remainingHours)} de las ${formatHours(input.contractedHours)} contratadas`
      : `no le quedan horas de las ${formatHours(input.contractedHours)} contratadas`
    : `quedan ${formatHours(input.remainingHours)} de ${formatHours(input.contractedHours)}`;

  const extraHour = input.extraHourValue > 0 ? formatMoney(input.extraHourValue, input.currency) : null;
  const rows: Array<readonly [string, string]> = [
    ['Cliente', input.clientName],
    ['Contrato', input.planName],
    ['HH contratadas', formatHours(input.contractedHours)],
    ['HH consumidas', `${formatHours(input.usedHours)} (${percent})`],
    [exhausted ? 'HH sobre la bolsa' : 'HH disponibles', formatHours(Math.abs(input.remainingHours))],
    ...(input.endDate ? [['Vigente hasta', formatShortDate(input.endDate)] as const] : []),
    ...(extraHour ? [['Valor HH extra', extraHour] as const] : []),
  ];
  const advice = exhausted
    ? `Coordina con el cliente la renovación o ampliación de la bolsa${extraHour ? `: mientras tanto, las horas que pasen de la bolsa se cobran como HH extra a ${extraHour}` : ''}.`
    : `Es buen momento para coordinar con el cliente la renovación o ampliación de la bolsa, antes de que se agote${extraHour ? `: las horas que pasen de la bolsa se cobran como HH extra a ${extraHour}` : ''}.`;
  const why = `Te llega este aviso como ${joinWithY(input.recipientRoles.map((role) => BUNDLE_ROLE_LABELS[role]))}.`;
  const strong = (value: string) => `<strong style="color:${NAVY};">${escapeHtml(value)}</strong>`;

  return {
    subject,
    html: layout({
      webAppUrl,
      subject,
      firstName: input.recipientFirstName,
      paragraphs: [
        intro(
          strong(input.clientName),
          strong(input.planName),
          `<strong style="color:${color};">${escapeHtml(percent)}</strong>`,
          escapeHtml(balanceText),
        ),
        usageBar(input.usedPercent, color),
        detailTable(rows),
        escapeHtml(advice),
        `<span style="font-size:13px;">${escapeHtml(why)}</span>`,
      ],
      action: { label: 'Ver contrato', url },
      footer: AUTOMATIC_FOOTER,
    }),
    text: plainText(
      input.recipientFirstName,
      [
        intro(input.clientName, input.planName, percent, balanceText),
        '',
        ...rows.map(([label, value]) => `${label}: ${value}`),
        '',
        advice,
        '',
        `Ver contrato: ${url}`,
        '',
        why,
      ],
      AUTOMATIC_FOOTER,
    ),
  };
}

// ─────────────────────────── Reporte de equipo ───────────────────────────

export function renderTeamReportDataRequest(input: TeamReportDataRequestEmail, webAppUrl: string): RenderedEmail {
  const total = input.items.length;
  const subject = `Kora: ${input.requestedByName} te pide completar datos de ${total} ${plural(total, 'proyecto', 'proyectos')}`;
  const intro = `${input.requestedByName} (líder del equipo ${input.teamName}) necesita que completes estos datos para su reporte de equipo. Te lo avisamos en Kora hace 48 horas.`;
  const footer = 'Este es un correo automático de Kora. Cuando completes el dato, la solicitud se cierra sola.';
  const label = (item: TeamReportDataRequestEmail['items'][number]) =>
    item.clientName ? `${item.clientName} — ${item.projectName}` : item.projectName;

  return {
    subject,
    html: layout({
      webAppUrl,
      subject,
      firstName: input.recipientFirstName,
      paragraphs: [
        escapeHtml(intro),
        listTable(
          input.items.map((item) => ({
            main: `<a href="${escapeHtml(projectUrl(webAppUrl, item.projectSlug))}" style="color:${NAVY};">${escapeHtml(label(item))}</a>`,
            value: escapeHtml(item.missing),
          })),
        ),
        ...(input.note ? [`<strong>Nota:</strong> ${escapeHtml(input.note)}`] : []),
      ],
      action: { label: 'Abrir Kora', url: webAppUrl },
      footer,
    }),
    text: plainText(
      input.recipientFirstName,
      [
        intro,
        '',
        ...input.items.map((item) => `  - ${label(item)}: ${item.missing} — ${projectUrl(webAppUrl, item.projectSlug)}`),
        ...(input.note ? ['', `Nota: ${input.note}`] : []),
      ],
      footer,
    ),
  };
}


// ─────────────────────────── Revisión de tareas ───────────────────────────

export function renderProjectTaskStatus(input: ProjectTaskStatusEmail, webAppUrl: string): RenderedEmail {
  const returned = input.kind === 'returned';
  const subject = returned
    ? `Kora: tu tarea "${input.taskName}" necesita correcciones`
    : `Kora: tarea "${input.taskName}" pendiente de aprobación`;
  const url = projectUrl(webAppUrl, input.projectSlug);
  const detail = returned
    ? `La tarea "${input.taskName}" del proyecto "${input.projectName}" fue devuelta para correcciones.`
    : `La tarea "${input.taskName}" del proyecto "${input.projectName}" está completada y espera tu aprobación.`;
  return {
    subject,
    html: layout({
      webAppUrl, subject, firstName: input.recipientFirstName,
      paragraphs: [
        escapeHtml(detail),
        ...(input.assigneeName && !returned ? [`Colaborador: ${escapeHtml(input.assigneeName)}`] : []),
        ...(returned && input.reason ? [`<strong>Motivo de devolución:</strong> ${escapeHtml(input.reason)}`] : []),
      ],
      action: { label: returned ? 'Ver tarea devuelta' : 'Revisar tarea', url },
      footer: AUTOMATIC_FOOTER,
    }),
    text: plainText(input.recipientFirstName, [
      detail,
      ...(input.assigneeName && !returned ? ['Colaborador: ' + input.assigneeName] : []),
      ...(returned && input.reason ? ['Motivo de devolución: ' + input.reason] : []),
      'Abrir proyecto: ' + url,
    ], AUTOMATIC_FOOTER),
  };
}
