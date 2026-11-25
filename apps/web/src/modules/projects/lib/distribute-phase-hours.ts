import type { ProjectModule } from '@kora/contracts';

const DAY_MS = 86_400_000;

export interface PhaseHoursAllocation {
  readonly segmentId: string;
  readonly name: string;
  readonly teamName: string;
  readonly startDate: string;
  readonly endDate: string;
  /** Días calendario del bloque, inicio y fin incluidos — mismo criterio del avance esperado. */
  readonly days: number;
  readonly proposedHours: number;
}

export interface PhaseHoursDistribution {
  readonly phaseHours: number;
  /** HH que ya tienen asignadas otros bloques de la fase; no se tocan. */
  readonly assignedHours: number;
  /** HH de la fase que quedan por repartir entre los bloques sin HH. */
  readonly availableHours: number;
  readonly allocations: readonly PhaseHoursAllocation[];
}

const calendarDays = (start: string, end: string) =>
  Math.max(1, Math.round((Date.parse(end + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z')) / DAY_MS) + 1);

/**
 * Propuesta para repartir las HH de la fase entre sus bloques SIN HH, en
 * proporción a los días calendario de cada bloque. Solo reparte lo que falta
 * (HH de fase menos HH ya asignadas a otros bloques) y nunca modifica los
 * bloques que ya tienen HH. Redondea a HH enteras (o décimas si lo disponible
 * no es entero) con el método del mayor resto, de modo que la suma cuadre
 * exactamente con lo disponible.
 *
 * Es solo una propuesta: el líder la revisa, puede ajustarla y la confirma.
 */
export function proposePhaseHoursDistribution(module: ProjectModule): PhaseHoursDistribution {
  const phaseHours = module.estimatedHours != null && module.estimatedHours > 0 ? module.estimatedHours : 0;
  const assignedHours = module.segments.reduce((sum, segment) =>
    sum + (segment.estimatedHours != null && segment.estimatedHours > 0 ? segment.estimatedHours : 0), 0);
  const availableHours = Math.max(0, phaseHours - assignedHours);
  const pending = module.segments
    .filter((segment) => segment.estimatedHours == null || segment.estimatedHours <= 0)
    .map((segment) => ({ segment, days: calendarDays(segment.startDate, segment.endDate) }));

  const scale = Number.isInteger(availableHours) ? 1 : 10;
  const units = Math.round(availableHours * scale);
  const totalDays = pending.reduce((sum, item) => sum + item.days, 0);
  const exact = pending.map((item) => totalDays > 0 ? units * item.days / totalDays : 0);
  const floors = exact.map(Math.floor);
  let leftover = units - floors.reduce((sum, value) => sum + value, 0);
  // Mayor resto; a igual resto, el bloque más largo y luego el primero en el Roadmap.
  const order = exact.map((value, index) => ({ index, rest: value - floors[index]! }))
    .sort((a, b) => b.rest - a.rest || pending[b.index]!.days - pending[a.index]!.days || a.index - b.index);
  for (const { index } of order) {
    if (leftover <= 0) break;
    floors[index]! += 1;
    leftover -= 1;
  }

  return {
    phaseHours,
    assignedHours,
    availableHours,
    allocations: pending.map(({ segment, days }, index) => ({
      segmentId: segment.id,
      name: segment.name,
      teamName: segment.teamName,
      startDate: segment.startDate,
      endDate: segment.endDate,
      days,
      proposedHours: floors[index]! / scale,
    })),
  };
}

/** La fase puede repartir HH: tiene HH propias y al menos un bloque sin HH. */
export function canDistributePhaseHours(module: ProjectModule): boolean {
  return module.estimatedHours != null && module.estimatedHours > 0 &&
    module.segments.some((segment) => segment.estimatedHours == null || segment.estimatedHours <= 0);
}
