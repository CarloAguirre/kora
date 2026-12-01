import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useQuotationEditHistory } from './useQuotationEditHistory';

describe('Editor de cotización · integración React del historial', () => {
  it('restaura snapshots completos y refleja dirty, Deshacer y Rehacer en el render', () => {
    const { result } = renderHook(() => useQuotationEditHistory<{
      name: string; draft: { people: number; weeks: number; hours: number[] };
    }>());
    act(() => result.current.reset({
      name: 'Versión 1', draft: { people: 3, weeks: 6, hours: [12, 24] },
    }));
    expect(result.current.state.dirty).toBe(false);
    act(() => result.current.apply((form) => ({
      ...form, draft: { people: 2, weeks: 9, hours: [12, 45] },
    }), 'Reducir colaboradores'));
    expect(result.current.state.dirty).toBe(true);
    expect(result.current.state.past).toHaveLength(1);
    act(() => result.current.undo());
    expect(result.current.state.current?.draft).toEqual({
      people: 3, weeks: 6, hours: [12, 24],
    });
    expect(result.current.state.dirty).toBe(false);
    act(() => result.current.redo());
    expect(result.current.state.current?.draft).toEqual({
      people: 2, weeks: 9, hours: [12, 45],
    });
  });

  it('restablece la línea base tras guardar o cambiar de versión sin mezclar historiales', () => {
    const { result } = renderHook(() => useQuotationEditHistory<{ name: string }>());
    act(() => result.current.reset({ name: 'Versión 1' }));
    act(() => result.current.apply((form) =>
      ({ ...form, name: 'Versión 1 editada' })));
    expect(result.current.state.past).toHaveLength(1);
    act(() => result.current.reset({ name: 'Versión 2' }));
    expect(result.current.state.current?.name).toBe('Versión 2');
    expect(result.current.state.dirty).toBe(false);
    expect(result.current.state.past).toHaveLength(0);
    expect(result.current.state.future).toHaveLength(0);
  });
});
