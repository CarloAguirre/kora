import { useCallback, useReducer } from 'react';
import {
  initialQuotationEditHistory, quotationEditHistoryReducer,
  type QuotationEditHistory,
} from './quotation-edit-history';

/** Una sola máquina de estados para formulario + historial + dirty.
 * No usa setState anidado (seguro bajo React StrictMode y event batching).
 */
export function useQuotationEditHistory<T>() {
  const [state, dispatch] = useReducer(
    quotationEditHistoryReducer<T>, initialQuotationEditHistory<T>(),
  );
  const reset = useCallback((value: T | null) => {
    dispatch({ type: 'reset', value });
  }, []);
  const apply = useCallback((
    update: (current: T) => T, label = 'Editar cotización', group?: string,
  ) => {
    dispatch({ type: 'apply', update, label, group });
  }, []);
  const endGroup = useCallback(() => dispatch({ type: 'end-group' }), []);
  const undo = useCallback(() => dispatch({ type: 'undo' }), []);
  const redo = useCallback(() => dispatch({ type: 'redo' }), []);
  return { state: state as QuotationEditHistory<T>, reset, apply, endGroup, undo, redo };
}
