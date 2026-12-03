import { describe, expect, it } from 'vitest';
import { quotationRoadmapWeekOffset, quotationRoadmapWeekTicks } from './quotation-roadmap-weeks';

describe('Roadmap de cotizaciones · etiquetas de semanas relativas', () => {
  it('identifica todas las semanas en horizontes cortos sin duplicarlas', () => {
    expect(quotationRoadmapWeekTicks(0.5)).toEqual([1]);
    expect(quotationRoadmapWeekTicks(3)).toEqual([1, 2, 3]);
    expect(quotationRoadmapWeekTicks(3.5)).toEqual([1, 2, 3, 4]);
    expect(quotationRoadmapWeekTicks(12)).toEqual(
      Array.from({ length: 12 }, (_, i) => i + 1));
  });

  it('reduce las etiquetas sin omitir la última semana de la planificación', () => {
    expect(quotationRoadmapWeekTicks(14)).toEqual([1, 3, 5, 7, 9, 11, 14]);
    expect(quotationRoadmapWeekTicks(24)).toEqual(
      [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 24]);
    const long = quotationRoadmapWeekTicks(520);
    expect(long[0]).toBe(1);
    expect(long[long.length - 1]).toBe(520);
    expect(long.length).toBeLessThanOrEqual(13);
    expect(new Set(long).size).toBe(long.length);
    expect(long.every((week, index) => index === 0 || week > long[index - 1]!))
      .toBe(true);
  });

  it('posiciona las marcas con el mismo origen y horizonte de las barras', () => {
    // Fase S3–S6: la barra empieza tras dos sextos del eje.
    expect(quotationRoadmapWeekOffset(1, 6)).toBe(0);
    expect(quotationRoadmapWeekOffset(3, 6)).toBeCloseTo(33.3333333);
    expect(quotationRoadmapWeekOffset(6, 6)).toBeCloseTo(83.3333333);
    // Duración 1,5 desde semana 3: la última semana (S4) es parcial.
    expect(quotationRoadmapWeekOffset(4, 3.5)).toBeCloseTo(85.7142857);
    expect(quotationRoadmapWeekOffset(1, 0)).toBe(0);
    expect(quotationRoadmapWeekOffset(999, 3)).toBe(100);
  });
});
