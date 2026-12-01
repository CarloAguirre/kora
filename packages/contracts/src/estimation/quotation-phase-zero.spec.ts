import { describe, expect, it } from 'vitest';
import { quotationPhaseZeroForDisplay, quotationPhaseZeroHasChanged } from './quotation-phase-zero';

describe('Fase 0 de cotizaciones: consumo real vs importe comercial aprobado', () => {
  it('acumula únicamente el valor aprobado actual al visualizar un borrador abierto', () => {
    expect(quotationPhaseZeroForDisplay({
      savedHours: 12, currentApprovedHours: 17,
      status: 'draft', transferred: false,
    })).toBe(17);
    expect(quotationPhaseZeroHasChanged(12, 17)).toBe(true);
  });

  it('mantiene congelado el importe tras envío, aprobación y traspaso', () => {
    for (const status of ['sent', 'approved'] as const) {
      expect(quotationPhaseZeroForDisplay({
        savedHours: 12, currentApprovedHours: 17, status, transferred: false,
      })).toBe(12);
    }
    expect(quotationPhaseZeroForDisplay({
      savedHours: 12, currentApprovedHours: 17,
      status: 'draft', transferred: true,
    })).toBe(12);
  });

  it('respeta centésimas, legacy sin snapshot y también disminuciones por reversión', () => {
    expect(quotationPhaseZeroHasChanged(12.5, 12.50001)).toBe(false);
    expect(quotationPhaseZeroHasChanged(12.5, 12.51)).toBe(true);
    expect(quotationPhaseZeroHasChanged(12.5, 11)).toBe(true);
    expect(quotationPhaseZeroHasChanged(undefined, 0)).toBe(false);
    expect(quotationPhaseZeroHasChanged(undefined, 5)).toBe(true);
    expect(quotationPhaseZeroHasChanged(12, Number.NaN)).toBe(true);
  });

  it('si aún no llega el consumo actualizado, conserva el valor guardado', () => {
    expect(quotationPhaseZeroForDisplay({
      savedHours: 16, currentApprovedHours: undefined,
      status: 'draft', transferred: false,
    })).toBe(16);
  });
});
