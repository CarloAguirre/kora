import { Workbook } from 'exceljs';
import { describe, expect, it } from 'vitest';
import { supportBillingDigestItem as item } from './support-billing-digest-item.fixture';
import { buildSupportBillingWorkbook, supportBillingObservation } from './support-billing-workbook';

const YELLOW = 'FFFFF7D6';

describe('supportBillingObservation', () => {
  it('explica el monto mensual y las HH desviadas sin pedir revisión', () => {
    const observation = supportBillingObservation(
      item({ clientName: 'Hotel', amount: 51.38, baseAmount: 37.5, billedHours: 18.5, hourRate: 0.75, contractedHours: 50, usedHours: 47.75 }),
    );
    // 18,5 HH extra con 47,75 de 50 usadas en el mes: el excedente es de un período anterior.
    expect(observation.text).toBe(
      'Cuota 37.50 UF + 18,5h extra × 0.75 UF. Incluye excedente de un período anterior sin factura en Kora: confirmar que no se cobró antes.',
    );
    expect(observation.needsReview).toBe(true);

    const ok = supportBillingObservation(item({ clientName: 'Gold', amount: 40, baseAmount: 37.5, contractedHours: 50, usedHours: 60, billedHours: 10, hourRate: 0.25 }));
    expect(ok).toEqual({ text: 'Cuota 37.50 UF + 10h extra × 0.25 UF. 60h contra 50h/mes contratadas (10h desviadas).', needsReview: false });
  });

  it('con hora extra sin valor cobra solo la cuota y no muestra el excedente como cobro', () => {
    const observation = supportBillingObservation(
      item({ clientName: 'Patty', currency: 'CLP', amount: 150_000, baseAmount: 150_000, billedHours: 95.5, hourRate: 0, planValue: 30_000, contractedHours: 5, usedHours: 47 }),
    );
    expect(observation).toEqual({
      text: 'Cuota 150.000 CLP. 47h contra 5h/mes contratadas (42h desviadas). La hora extra no tiene valor en Kora: el excedente no se cobra.',
      needsReview: false,
    });
  });

  it('pide revisar el "a demanda" que arrastra HH de meses anteriores', () => {
    const observation = supportBillingObservation(
      item({ clientName: 'Cristal', planType: 'on_demand', contractType: 'A demanda', contractedHours: 0, amount: 76.01, billedHours: 84.45, hourRate: 0.9, usedHours: 19.75 }),
    );
    expect(observation.text).toContain('Incluye 64,7h de meses anteriores sin factura en Kora');
    expect(observation.needsReview).toBe(true);
  });

  it('pide revisar la primera factura de una bolsa e informa su consumo', () => {
    const observation = supportBillingObservation(
      item({ clientName: 'Cemin', planType: 'bundle', contractType: 'Bolsa', amount: 38.25, baseAmount: 22.5, billedHours: 21, hourRate: 0.75, contractedHours: 30, consumedHours: 51 }),
    );
    expect(observation.text).toContain('Primera factura de la bolsa en Kora');
    expect(observation.text).toContain('Bolsa de 30h con 51h consumidas (21h desviadas).');
    expect(observation.needsReview).toBe(true);
  });

  it('marca los contratos sin valor y las HH por aprobar; el "a demanda" sin movimiento no pide nada', () => {
    expect(supportBillingObservation(item({ clientName: 'KDM', status: 'no_charge', planValue: 0, usedHours: 6.5 })).needsReview).toBe(true);
    expect(supportBillingObservation(item({ clientName: 'Prime', amount: 10, baseAmount: 10, pendingHours: 2 })).text).toContain(
      '2h por aprobar, no incluidas en el monto.',
    );
    expect(
      supportBillingObservation(item({ clientName: 'Denham', planType: 'on_demand', status: 'no_charge', planValue: 0, contractedHours: 0 })),
    ).toEqual({ text: 'Sin HH en el mes.', needsReview: false });
  });

  it('informa el folio de lo ya facturado', () => {
    expect(supportBillingObservation(item({ clientName: 'Asys', status: 'invoiced', amount: 50, invoiceFolios: ['1519'] })).text).toBe(
      'Ya facturado (folio 1519).',
    );
  });
});

describe('buildSupportBillingWorkbook', () => {
  it('arma la hoja con totales por moneda, una fila por contrato en orden alfabético y las filas a revisar en amarillo', async () => {
    const { filename, content } = await buildSupportBillingWorkbook({
      monthLabel: 'noviembre de 2026',
      cutoffDate: '2026-11-30',
      items: [
        item({ clientName: 'Siegfried', amount: 7.5, baseAmount: 7.5, contractedHours: 15, usedHours: 9 }),
        item({ clientName: 'Amicar', amount: 8, baseAmount: 8, usedHours: 14, pendingHours: 1 }),
        item({ clientName: 'Tierra', currency: 'USD', amount: 987.5, baseAmount: 250, usedHours: 9.5 }),
        item({ clientName: 'Asys', status: 'invoiced', amount: 50, invoiceFolios: ['1519'] }),
      ],
    });

    expect(filename).toBe('Facturacion_soporte_noviembre_2026.xlsx');
    const workbook = new Workbook();
    await workbook.xlsx.load(content as unknown as ArrayBuffer);
    const sheet = workbook.worksheets[0]!;

    expect(sheet.name).toBe('Soporte nov 2026');
    expect(sheet.getCell('B2').value).toBe('Facturación de soporte · Noviembre 2026');
    expect(sheet.getCell('B3').value).toContain('Corte 30-11-2026');
    expect(sheet.getRow(10).values).toEqual([
      undefined,
      undefined,
      'Cliente',
      'Contrato',
      'Tipo',
      'HH vendidas',
      'HH soporte noviembre',
      'Monto',
      'Moneda',
      'Estado',
      'Observación',
    ]);
    expect([11, 12, 13, 14].map((row) => sheet.getCell(`B${row}`).value)).toEqual(['Amicar', 'Asys', 'Siegfried', 'Tierra']);
    expect(sheet.getCell('E11').value).toBe('10/mes');
    expect(sheet.getCell('I12').value).toBe('Facturado');
    expect(sheet.getCell('G14').numFmt).toBe('"US$" #,##0.00');

    // Los totales solo suman lo que falta facturar: Asys (facturado) queda fuera.
    expect((sheet.getCell('D6').value as { formula: string }).formula).toBe('SUMIFS(G11:G14,H11:H14,"UF",I11:I14,"*por facturar")');
    expect((sheet.getCell('B6').value as { formula: string }).formula).toBe('SUM(F11:F14)');
    // El resultado va guardado: las vistas previas sin cálculo (Gmail, celular) igual muestran el total.
    expect((sheet.getCell('D6').value as { result: number }).result).toBe(15.5);
    expect((sheet.getCell('E6').value as { result: number }).result).toBe(987.5);
    expect((sheet.getCell('B6').value as { result: number }).result).toBe(32.5);

    // Amicar tiene HH por aprobar: fila en amarillo. Siegfried no.
    expect((sheet.getCell('B11').fill as { fgColor: { argb: string } }).fgColor.argb).toBe(YELLOW);
    expect((sheet.getCell('B13').fill as { fgColor: { argb: string } }).fgColor.argb).not.toBe(YELLOW);
    expect(sheet.autoFilter).toBe('B10:J14');
  });
});
