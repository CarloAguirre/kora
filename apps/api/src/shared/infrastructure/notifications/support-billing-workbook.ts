import { Workbook, type Borders, type Fill, type Font, type Worksheet } from 'exceljs';
import type {
  SupportBillingDigestItem,
  SupportBillingDigestNotification,
  SupportBillingDigestStatus,
} from '../../application/ports/notification.port';
import { digestBreakdown, formatHours, isIdleSupportBillingItem } from './email-templates';

/**
 * Excel adjunto al resumen de soportes por facturar: una fila por contrato
 * vigente en el mes, con el mismo diseño que el que arma PMO a mano (título,
 * totales por moneda, tabla con filtro y filas en amarillo para revisar).
 *
 * Las observaciones salen de los datos de Kora (`supportBillingObservation`):
 * lo que explica el monto y lo que conviene confirmar antes de facturar.
 */

const NAVY = 'FF1F3A5F';
const FONT = 'Arial';
const FIRST_ROW = 11;

const STATUS_LABELS: Record<SupportBillingDigestStatus, string> = {
  to_invoice: 'Por facturar',
  partially_invoiced: 'Saldo por facturar',
  invoiced: 'Facturado',
  no_charge: 'Sin cobro',
};

/** Formato de Excel del monto según la moneda del contrato. */
const MONEY_FORMATS: Record<SupportBillingDigestItem['currency'], string> = {
  UF: '#,##0.00 "UF"',
  USD: '"US$" #,##0.00',
  CLP: '"$" #,##0',
};

export interface SupportBillingObservation {
  readonly text: string;
  /** Fila en amarillo: hay algo que confirmar antes de facturar. */
  readonly needsReview: boolean;
}

/**
 * Qué explica el monto del contrato y qué revisar. Pura: el Excel solo la
 * pinta. Lo que pide revisión son los casos en que Kora no puede saber si el
 * monto es correcto (contrato sin valor, bolsa o HH que podrían haberse
 * facturado fuera de Kora, HH por aprobar).
 */
export function supportBillingObservation(item: SupportBillingDigestItem): SupportBillingObservation {
  const notes: string[] = [];
  let needsReview = false;
  const review = (note: string) => {
    notes.push(note);
    needsReview = true;
  };
  const idle = isIdleSupportBillingItem(item);

  if (item.planValue === 0 && !idle) review('Contrato sin valor hora cargado en Kora: confirmar el monto.');
  if (item.planType === 'monthly' && item.contractedHours === 0) review('Contrato mensual sin HH contratadas en Kora.');

  if (item.status === 'to_invoice') {
    const breakdown = digestBreakdown(item);
    if (breakdown) notes.push(`${breakdown}.`);
    if (item.planType === 'bundle' && item.baseAmount > 0) {
      review('Primera factura de la bolsa en Kora (se cobra completa): confirmar que no se facturó antes.');
    }
    if (item.planType === 'on_demand' && item.billedHours > item.usedHours + 0.01) {
      review(`Incluye ${formatHours(round2(item.billedHours - item.usedHours))} de meses anteriores sin factura en Kora: confirmar que no se cobraron antes.`);
    }
    const chargedOverage = item.hourRate > 0 ? item.billedHours : 0;
    if (item.planType === 'monthly' && chargedOverage > Math.max(0, item.usedHours - item.contractedHours) + 0.01) {
      review('Incluye excedente de un período anterior sin factura en Kora: confirmar que no se cobró antes.');
    }
  }
  if (item.status === 'partially_invoiced') notes.push(`Saldo de una facturación parcial${folios(item)}.`);
  if (item.status === 'invoiced') notes.push(`Ya facturado${folios(item)}.`);

  if (item.planType === 'bundle') {
    const overage = round2(item.consumedHours - item.contractedHours);
    notes.push(
      `Bolsa de ${formatHours(item.contractedHours)} con ${formatHours(item.consumedHours)} consumidas${overage > 0 ? ` (${formatHours(overage)} desviadas)` : ''}.`,
    );
  }
  if (item.planType === 'monthly' && item.contractedHours > 0 && item.usedHours > item.contractedHours) {
    notes.push(
      `${formatHours(item.usedHours)} contra ${formatHours(item.contractedHours)}/mes contratadas (${formatHours(round2(item.usedHours - item.contractedHours))} desviadas).`,
    );
    if (item.hourRate === 0) notes.push('La hora extra no tiene valor en Kora: el excedente no se cobra.');
  }
  if (item.pendingHours > 0) review(`${formatHours(item.pendingHours)} por aprobar, no incluidas en el monto.`);
  if (idle) notes.push('Sin HH en el mes.');

  return { text: notes.join(' '), needsReview };
}

export async function buildSupportBillingWorkbook(
  input: Pick<SupportBillingDigestNotification, 'monthLabel' | 'cutoffDate' | 'items'>,
): Promise<{ filename: string; content: Buffer }> {
  const monthName = input.monthLabel.split(' de ')[0] ?? input.monthLabel;
  const year = input.cutoffDate.slice(0, 4);
  const title = `${capitalize(monthName)} ${year}`;

  const workbook = new Workbook();
  workbook.creator = 'Kora';
  const sheet = workbook.addWorksheet(`Soporte ${monthName.slice(0, 3)} ${year}`, {
    views: [{ state: 'frozen', xSplit: 2, ySplit: FIRST_ROW - 1, showGridLines: false }],
  });
  sheet.columns = [3, 30, 28, 22, 13, 15, 17, 9, 17, 70].map((width) => ({ width }));

  const items = [...input.items].sort(
    (a, b) => a.clientName.localeCompare(b.clientName, 'es') || a.planName.localeCompare(b.planName, 'es'),
  );
  const lastRow = FIRST_ROW + Math.max(items.length, 1) - 1;

  writeHeader(sheet, title, monthName, input.cutoffDate, lastRow, items);
  writeTable(sheet, items, monthName, lastRow);

  const content = Buffer.from(await workbook.xlsx.writeBuffer());
  return { filename: `Facturacion_soporte_${monthName}_${year}.xlsx`, content };
}

function writeHeader(
  sheet: Worksheet,
  title: string,
  monthName: string,
  cutoffDate: string,
  lastRow: number,
  items: readonly SupportBillingDigestItem[],
): void {
  const [y, m, d] = cutoffDate.split('-');
  sheet.getCell('B2').value = `Facturación de soporte · ${title}`;
  sheet.getCell('B2').font = font({ bold: true, size: 16, color: NAVY });
  sheet.getCell('B3').value =
    `Horas: registro de horas aprobado en Kora (fecha trabajada en ${monthName}) · Montos: panel de Facturación de Kora · Corte ${d}-${m}-${y}`;
  sheet.getCell('B3').font = font({ italic: true, size: 9, color: 'FF6B7280' });

  const range = (column: string) => `${column}${FIRST_ROW}:${column}${lastRow}`;
  const pending = (currency: string) =>
    `SUMIFS(${range('G')},${range('H')},"${currency}",${range('I')},"*por facturar")`;
  // El resultado va calculado junto a la fórmula: las vistas previas (Gmail, celular) no recalculan.
  const toInvoice = items.filter((item) => item.status === 'to_invoice' || item.status === 'partially_invoiced');
  const pendingTotal = (currency: SupportBillingDigestItem['currency']) =>
    round2(toInvoice.filter((item) => item.currency === currency).reduce((sum, item) => sum + item.amount, 0));
  const totals: Array<{ label: string; column: string; formula: string; result: number; format: string }> = [
    {
      label: `Total HH soporte ${monthName}`,
      column: 'B',
      formula: `SUM(${range('F')})`,
      result: round2(items.reduce((sum, item) => sum + item.usedHours, 0)),
      format: '#,##0.00 "HH"',
    },
    { label: 'Total UF por facturar', column: 'D', formula: pending('UF'), result: pendingTotal('UF'), format: MONEY_FORMATS.UF },
    { label: 'Total USD por facturar', column: 'E', formula: pending('USD'), result: pendingTotal('USD'), format: MONEY_FORMATS.USD },
    { label: 'Total CLP por facturar', column: 'F', formula: pending('CLP'), result: pendingTotal('CLP'), format: MONEY_FORMATS.CLP },
  ];
  sheet.mergeCells('B5:C5');
  sheet.mergeCells('B6:C6');
  sheet.getRow(5).height = 28;
  sheet.getRow(6).height = 30;
  for (const total of totals) {
    const label = sheet.getCell(`${total.column}5`);
    label.value = total.label;
    label.font = font({ bold: true, size: 9, color: 'FFFFFFFF' });
    label.fill = solid(NAVY);
    label.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    label.border = thinBorder('FF1F3A5F');

    const value = sheet.getCell(`${total.column}6`);
    value.value = { formula: total.formula, result: total.result };
    value.numFmt = total.format;
    value.font = font({ bold: true, size: 13, color: NAVY });
    value.fill = solid('FFEAF0F7');
    value.alignment = { horizontal: 'center', vertical: 'middle' };
    value.border = thinBorder('FFCBD5E1');
  }

  sheet.getCell('B8').value = '▌ Filas en amarillo: revisar antes de facturar (ver Observación).';
  sheet.getCell('B8').font = font({ size: 9, color: 'FF92400E' });
}

function writeTable(sheet: Worksheet, items: readonly SupportBillingDigestItem[], monthName: string, lastRow: number): void {
  const headers = ['Cliente', 'Contrato', 'Tipo', 'HH vendidas', `HH soporte ${monthName}`, 'Monto', 'Moneda', 'Estado', 'Observación'];
  const header = sheet.getRow(FIRST_ROW - 1);
  header.height = 30;
  headers.forEach((text, index) => {
    const cell = header.getCell(index + 2);
    cell.value = text;
    cell.font = font({ bold: true, size: 10, color: 'FFFFFFFF' });
    cell.fill = solid(NAVY);
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = thinBorder('FF1F3A5F');
  });
  sheet.autoFilter = `B${FIRST_ROW - 1}:J${lastRow}`;

  items.forEach((item, index) => {
    const observation = supportBillingObservation(item);
    const row = sheet.getRow(FIRST_ROW + index);
    row.height = 30;
    row.values = [
      undefined,
      item.clientName,
      item.planName,
      item.contractType,
      soldHours(item),
      item.usedHours,
      item.amount,
      item.currency,
      STATUS_LABELS[item.status],
      observation.text,
    ];
    const background = observation.needsReview ? 'FFFFF7D6' : index % 2 === 0 ? 'FFFFFFFF' : 'FFF7F9FC';
    for (let column = 2; column <= 10; column++) {
      const cell = row.getCell(column);
      cell.fill = solid(background);
      cell.border = thinBorder('FFE5E7EB');
      cell.font = font({ size: 9, color: 'FF374151' });
      cell.alignment = { vertical: 'middle', horizontal: column >= 4 && column <= 9 && column !== 7 ? 'center' : undefined };
    }
    row.getCell(2).font = font({ bold: true, size: 10, color: NAVY });
    row.getCell(6).numFmt = '#,##0.00';
    row.getCell(7).numFmt = MONEY_FORMATS[item.currency];
    row.getCell(7).font = font({ bold: true, size: 10, color: NAVY });
    row.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' };
    row.getCell(10).font = font({ size: 9, color: 'FF4B5563' });
    row.getCell(10).alignment = { vertical: 'middle', wrapText: true };
  });
}

/** "10/mes" en mensual, la bolsa completa en bolsa, "No aplica" en "a demanda" — como en la planilla de PMO. */
function soldHours(item: SupportBillingDigestItem): string {
  if (item.planType === 'on_demand') return 'No aplica';
  const hours = item.contractedHours.toLocaleString('es-CL', { maximumFractionDigits: 2 });
  return item.planType === 'monthly' ? `${hours}/mes` : hours;
}

function folios(item: SupportBillingDigestItem): string {
  if (item.invoiceFolios.length === 0) return '';
  return ` (${item.invoiceFolios.length === 1 ? 'folio' : 'folios'} ${item.invoiceFolios.join(', ')})`;
}

function font(options: Partial<Font> & { color?: string }): Partial<Font> {
  const { color, ...rest } = options;
  return { name: FONT, ...rest, ...(color ? { color: { argb: color } } : {}) };
}

function solid(argb: string): Fill {
  return { type: 'pattern', pattern: 'solid', fgColor: { argb }, bgColor: { argb } };
}

function thinBorder(argb: string): Partial<Borders> {
  const side = { style: 'thin' as const, color: { argb } };
  return { top: side, left: side, bottom: side, right: side };
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
