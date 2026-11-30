import type { SupportBillingDigestItem } from '../../application/ports/notification.port';

/** Ítem del resumen de soportes para los tests de la plantilla y del Excel: mensual por facturar, sin montos. */
export function supportBillingDigestItem(
  overrides: Partial<SupportBillingDigestItem> & Pick<SupportBillingDigestItem, 'clientName'>,
): SupportBillingDigestItem {
  return {
    planPath: `soporte-${overrides.clientName.toLowerCase()}`,
    planName: `Soporte ${overrides.clientName}`,
    planType: 'monthly',
    contractType: 'Mensual · acumulado',
    currency: 'UF',
    status: 'to_invoice',
    amount: 0,
    baseAmount: 0,
    billedHours: 0,
    hourRate: 1.5,
    planValue: 1,
    contractedHours: 10,
    consumedHours: 0,
    usedHours: 0,
    pendingHours: 0,
    invoiceFolios: [],
    ...overrides,
  };
}
