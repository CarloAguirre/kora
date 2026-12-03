import { describe, expect, it } from 'vitest';
import type { SupportBillingDigestItem, SupportBundleLowBalanceNotification } from '../../application/ports/notification.port';
import { renderSupportBillingDigest, renderSupportBundleLowBalance } from './email-templates';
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

describe('renderSupportBundleLowBalance', () => {
  const base: SupportBundleLowBalanceNotification = {
    recipientEmail: 'ana@kabeli.cl',
    recipientFirstName: 'Ana',
    recipientRoles: ['commercial', 'admin'],
    planPath: 'soporte-pucv-2',
    clientName: 'PUCV',
    planName: 'Soporte PUCV',
    contractedHours: 192,
    usedHours: 160.5,
    remainingHours: 31.5,
    usedPercent: 83,
    endDate: '2026-12-31',
    extraHourValue: 1.2,
    currency: 'UF',
  };

  it('dice cuánto se consumió y cuánto queda, con enlace al contrato', () => {
    const email = renderSupportBundleLowBalance(base, WEB);

    expect(email.subject).toBe('Kora: la bolsa de soporte de PUCV va en 83% — quedan 31,5h');
    expect(email.text).toContain('La bolsa de soporte Soporte PUCV de PUCV lleva consumido el 83% de sus horas: quedan 31,5h de 192h.');
    expect(email.text).toContain('HH disponibles: 31,5h');
    expect(email.text).toContain('Vigente hasta: 31/12/2026');
    expect(email.text).toContain('se cobran como HH extra a 1.20 UF');
    expect(email.text).toContain('Te llega este aviso como responsable comercial del cliente y administrador de Kora.');
    expect(email.html).toContain(`href="${WEB}/soporte/soporte-pucv-2"`);
  });

  it('una bolsa ya pasada se informa como agotada, con las HH de más', () => {
    const email = renderSupportBundleLowBalance(
      { ...base, usedHours: 200, remainingHours: -8, usedPercent: 104, recipientRoles: ['leader'], endDate: null, extraHourValue: 0 },
      WEB,
    );

    expect(email.subject).toBe('Kora: la bolsa de soporte de PUCV se agotó (104%)');
    expect(email.text).toContain('ya consumió el 104% de sus horas: se pasó en 8h de las 192h contratadas.');
    expect(email.text).toContain('HH sobre la bolsa: 8h');
    expect(email.text).not.toContain('Vigente hasta');
    expect(email.text).not.toContain('HH extra a');
    expect(email.text).toContain('como líder del contrato.');
  });

  it('escapa los nombres que vienen de la BD', () => {
    const email = renderSupportBundleLowBalance({ ...base, clientName: '<b>Acme</b>' }, WEB);
    expect(email.html).not.toContain('<b>Acme</b>');
    expect(email.html).toContain('&lt;b&gt;Acme&lt;/b&gt;');
  });
});
