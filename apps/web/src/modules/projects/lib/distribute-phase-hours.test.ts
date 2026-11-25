import { describe, expect, it } from 'vitest';
import type { ProjectModule } from '@kora/contracts';
import { canDistributePhaseHours, proposePhaseHoursDistribution } from './distribute-phase-hours';

const segment = (id: string, startDate: string, endDate: string, estimatedHours: number | null = null) => ({
  id, teamId: 'team-' + id, teamName: 'Equipo ' + id, name: 'Bloque ' + id,
  startDate, endDate, estimatedHours, members: [],
});

const phase = (estimatedHours: number | null, segments: ReturnType<typeof segment>[]) =>
  ({ id: 'module-1', name: 'Fase', estimatedHours, segments, tasks: [], deliveries: [] }) as unknown as ProjectModule;

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

describe('proposePhaseHoursDistribution', () => {
  it('reparte las HH de la fase según los días calendario de cada bloque', () => {
    const result = proposePhaseHoursDistribution(phase(80, [
      segment('a', '2026-10-01', '2026-10-30'), // 30 días
      segment('b', '2026-10-01', '2026-10-10'), // 10 días
    ]));
    expect(result.availableHours).toBe(80);
    expect(result.allocations.map((item) => item.days)).toEqual([30, 10]);
    expect(result.allocations.map((item) => item.proposedHours)).toEqual([60, 20]);
  });

  it('usa HH enteras y la suma cuadra exactamente con lo disponible', () => {
    const result = proposePhaseHoursDistribution(phase(80, [
      segment('a', '2026-10-19', '2026-11-20'),
      segment('b', '2026-10-19', '2026-10-24'),
      segment('c', '2026-10-19', '2026-11-21'),
      segment('d', '2026-10-25', '2026-11-03'),
      segment('e', '2026-10-26', '2026-11-02'),
      segment('f', '2026-11-12', '2026-11-20'),
    ]));
    const hours = result.allocations.map((item) => item.proposedHours);
    expect(hours.every(Number.isInteger)).toBe(true);
    expect(sum(hours)).toBe(80);
  });

  it('no toca bloques con HH y reparte solo lo que falta', () => {
    const result = proposePhaseHoursDistribution(phase(100, [
      segment('a', '2026-10-01', '2026-10-10', 40),
      segment('b', '2026-10-01', '2026-10-10'),
      segment('c', '2026-10-01', '2026-10-10'),
    ]));
    expect(result.assignedHours).toBe(40);
    expect(result.availableHours).toBe(60);
    expect(result.allocations.map((item) => item.segmentId)).toEqual(['b', 'c']);
    expect(result.allocations.map((item) => item.proposedHours)).toEqual([30, 30]);
  });

  it('usa décimas cuando las HH disponibles no son enteras', () => {
    const result = proposePhaseHoursDistribution(phase(10.5, [
      segment('a', '2026-10-01', '2026-10-01'),
      segment('b', '2026-10-01', '2026-10-01'),
    ]));
    expect(sum(result.allocations.map((item) => item.proposedHours * 10))).toBe(105);
  });

  it('propone 0 cuando las HH de la fase ya están asignadas', () => {
    const result = proposePhaseHoursDistribution(phase(40, [
      segment('a', '2026-10-01', '2026-10-10', 40),
      segment('b', '2026-10-01', '2026-10-10'),
    ]));
    expect(result.availableHours).toBe(0);
    expect(result.allocations[0]?.proposedHours).toBe(0);
  });
});

describe('canDistributePhaseHours', () => {
  it('requiere HH de fase y al menos un bloque sin HH', () => {
    expect(canDistributePhaseHours(phase(80, [segment('a', '2026-10-01', '2026-10-10')]))).toBe(true);
    expect(canDistributePhaseHours(phase(null, [segment('a', '2026-10-01', '2026-10-10')]))).toBe(false);
    expect(canDistributePhaseHours(phase(80, [segment('a', '2026-10-01', '2026-10-10', 80)]))).toBe(false);
    expect(canDistributePhaseHours(phase(80, []))).toBe(false);
  });
});
