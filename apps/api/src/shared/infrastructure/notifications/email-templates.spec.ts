import { describe, expect, it } from 'vitest';
import type { SupportBillingDigestItem } from '../../application/ports/notification.port';
import { renderSupportBillingDigest } from './email-templates';
import { supportBillingDigestItem as item } from './support-billing-digest-item.fixture';

const WEB = 'https://kora.example.cl';

function render(items: SupportBillingDigestItem[]) {
  return renderSupportBillingDigest(
    { recipientEmail: 'pmo@kabeli.cl', recipientFirstName: 'Ana', monthLabel: 'noviembre de 2026', cutoffDate: '2026-11-30', items },
    WEB,
  );
}

describe('renderSupportBillingDigest', () => {
  it('pone el total por moneda en el asunto y el monto con su desglose en cada contrato', () => {
    const email = render([
      item({ clientName: 'Amicar', amount: 40.5, baseAmount: 36, billedHours: 3, usedHours: 14 }),
      item({ clientName: 'Cristal', planType: 'on_demand', contractType: 'A demanda', amount: 23.7, billedHours: 19.75, hourRate: 1.2, pendingHours: 2 }),
      item({ clientName: 'Tierra', currency: 'USD', amount: 1200, baseAmount: 1200 }),
    ]);

    expect(email.subject).toBe('Kora: 64.20 UF + 1.200 USD por facturar en soporte — noviembre de 2026');
    expect(email.text).toContain('Total por facturar: 64.20 UF');
    expect(email.text).toContain('Total por facturar: 1.200 USD');
    expect(email.text).toContain('Amicar: 40.50 UF (Soporte Amicar · Mensual · acumulado · Cuota 36.00 UF + 3h extra × 1.50 UF · 14h aprobadas en el mes)');
    expect(email.text).toContain('Cristal: 23.70 UF (Soporte Cristal · A demanda · 19,75h × 1.20 UF aprobadas sin facturar · ⚠ 2h por aprobar (≈ 2.40 UF más))');
    expect(email.html).toContain(`href="${WEB}/soporte/soporte-amicar"`);
    expect(email.text).toContain('Las HH por aprobar no están incluidas en el monto');
  });

  it('separa lo ya facturado y lo que no cobra este mes, sin sumarlos al total', () => {
    const email = render([
      item({ clientName: 'Amicar', amount: 10, baseAmount: 10 }),
      item({ clientName: 'Asys', status: 'invoiced', amount: 50, invoiceFolios: ['1519'] }),
      item({ clientName: 'Cemin', planType: 'bundle', contractType: 'Bolsa', status: 'no_charge' }),
    ]);

    expect(email.subject).toBe('Kora: 10.00 UF por facturar en soporte — noviembre de 2026');
    expect(email.text).toContain('YA FACTURADO ESTE MES (1)');
    expect(email.text).toContain('  - Asys: 50.00 UF (Soporte Asys · Mensual · acumulado)');
    expect(email.text).toContain('SIN COBRO ESTE MES (1)');
    expect(email.text).toContain('Cemin (Bolsa)');
  });

  it('deja los "a demanda" sin movimiento solo para el Excel y avisa del adjunto', () => {
    const email = render([
      item({ clientName: 'Amicar', amount: 10, baseAmount: 10 }),
      item({ clientName: 'Denham', planType: 'on_demand', contractType: 'A demanda', status: 'no_charge' }),
    ]);

    expect(email.text).not.toContain('Denham');
    expect(email.text).not.toContain('SIN COBRO');
    expect(email.text).toContain('El detalle de todos los contratos va en el Excel adjunto.');
    expect(email.html).toContain('El detalle de todos los contratos va en el Excel adjunto.');
  });

  it('sin nada por facturar lo dice en el asunto', () => {
    const email = render([item({ clientName: 'Asys', status: 'invoiced', amount: 50 })]);

    expect(email.subject).toBe('Kora: soporte de noviembre de 2026, nada pendiente por facturar');
    expect(email.text).toContain('no quedan contratos de soporte por facturar');
  });

  it('escapa los nombres que vienen del usuario', () => {
    const email = render([item({ clientName: '<b>Acme</b>', amount: 1, baseAmount: 1 })]);

    expect(email.html).toContain('&lt;b&gt;Acme&lt;/b&gt;');
    expect(email.html).not.toContain('<b>Acme</b>');
  });
});
