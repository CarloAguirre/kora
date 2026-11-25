import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ProjectModule } from '@kora/contracts';
import { DistributePhaseHoursModal } from './DistributePhaseHoursModal';

const module = {
  id: 'module-1', name: 'Mejoras y correcciones', estimatedHours: 80, tasks: [], deliveries: [],
  segments: [
    { id: 'dev', teamId: 'team-dev', teamName: 'Desarrollo', name: 'Mejoras',
      startDate: '2026-10-01', endDate: '2026-10-30', estimatedHours: null, members: [] },
    { id: 'ux', teamId: 'team-ux', teamName: 'UX-UI', name: 'Análisis',
      startDate: '2026-10-01', endDate: '2026-10-10', estimatedHours: null, members: [] },
  ],
} as unknown as ProjectModule;

describe('DistributePhaseHoursModal', () => {
  it('muestra la propuesta por duración y la confirma solo cuando el líder lo decide', () => {
    const onConfirm = vi.fn();
    render(<DistributePhaseHoursModal open module={module} onCancel={vi.fn()} onConfirm={onConfirm} />);
    expect(screen.getByLabelText('HH del bloque Mejoras')).toHaveValue(60);
    expect(screen.getByLabelText('HH del bloque Análisis')).toHaveValue(20);
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('HH del bloque Análisis'), { target: { value: '30' } });
    expect(screen.getByText(/supera en 10 HH/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Asignar HH a los 2 bloques' }));
    expect(onConfirm).toHaveBeenCalledWith([
      { segmentId: 'dev', estimatedHours: 60 },
      { segmentId: 'ux', estimatedHours: 30 },
    ]);
  });

  it('no confirma si algún bloque queda sin HH', () => {
    const onConfirm = vi.fn();
    render(<DistributePhaseHoursModal open module={module} onCancel={vi.fn()} onConfirm={onConfirm} />);
    fireEvent.change(screen.getByLabelText('HH del bloque Mejoras'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Asignar HH a los 2 bloques' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText('Debe ser mayor a 0')).toBeInTheDocument();
  });
});
