import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { TextField } from '@/shared/components/ui/TextField';
import { parseQuotationNumeric } from './QuotationNumericInput';

type Props = {
  value: number | null;
  disabled?: boolean;
  onCommit: (value: number | null) => void;
};

const format = (value: number | null) => value === null ? '' : String(value);

/** Editable commercial HH rate. Unlike team capacity, a blank confirmed
 * rate is explicitly allowed and maps to null (missing commercial tariff).
 */
export function QuotationHourlyRateInput({ value, disabled, onCommit }: Props) {
  const [raw, setRaw] = useState(() => format(value));
  const [invalid, setInvalid] = useState(false);
  const editing = useRef(false);
  const cancelling = useRef(false);

  useEffect(() => {
    if (!editing.current) {
      setRaw(format(value));
      setInvalid(false);
    }
  }, [value]);

  const commit = () => {
    editing.current = false;
    if (cancelling.current) {
      cancelling.current = false;
      setRaw(format(value));
      setInvalid(false);
      return;
    }
    // Una cifra legacy sin redondeo comercial no debe invalidarse por abrir
    // y cerrar el campo sin modificarla.
    if (raw.trim() === format(value)) {
      setRaw(format(value));
      setInvalid(false);
      return;
    }
    const next = raw.trim() === ''
      ? null : parseQuotationNumeric(raw, 0, 1_000_000_000, false, 4);
    if (next === null && raw.trim() !== '') {
      setRaw(format(value));
      setInvalid(true);
      return;
    }
    if (next !== value) onCommit(next);
    // Reflejar únicamente valores confirmados por el estado del formulario.
    setRaw(format(value));
    setInvalid(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      event.currentTarget.blur();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cancelling.current = true;
      editing.current = false;
      setRaw(format(value));
      setInvalid(false);
      event.currentTarget.blur();
    }
  };

  return <TextField label="Valor HH" type="text" inputMode="decimal"
    placeholder="Ej. 0,62" disabled={disabled}
    aria-invalid={invalid}
    errorText={invalid ? 'Ingresa una tarifa válida entre 0 y 1.000.000.000, con hasta 4 decimales.' : undefined}
    value={raw} title="El valor se confirma al salir del campo o pulsar Enter."
    onFocus={() => { editing.current = true; }}
    onChange={(event: ChangeEvent<HTMLInputElement>) => {
      setRaw(event.target.value);
      setInvalid(false);
    }}
    onBlur={commit} onKeyDown={handleKeyDown} />;
}
