import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { TextField } from '@/shared/components/ui/TextField';

type Props = {
  value: number;
  label: string;
  visibleLabel?: string;
  min: number;
  max: number;
  integer?: boolean;
  decimals?: number;
  disabled?: boolean;
  className?: string;
  title?: string;
  /** Use the existing compact input styling in EDT task and total-hour rows. */
  bare?: boolean;
  onCommit: (value: number) => boolean | void;
};

const format = (value: number) => String(value);

/** Validate the whole string, not a partially typed number.
 * A comma is the decimal separator commonly used in Chile.
 */
export function parseQuotationNumeric(
  raw: string, min: number, max: number, integer = false, decimals = 2,
): number | null {
  const text = raw.trim();
  if (!text) return null;
  const numericPattern = integer
    ? /^[0-9]+$/
    : new RegExp('^(?:[0-9]+(?:[.,][0-9]{1,' + decimals +
      '})?|[.,][0-9]{1,' + decimals + '})$');
  if (!numericPattern.test(text)) return null;
  const number = Number(text.replace(',', '.'));
  if (!Number.isFinite(number) || number < min || number > max) return null;
  return number;
}

/** Numeric text input: no browser spinner and no mutations until the edit
 * is confirmed. During typing, temporary empty or partial values are safe.
 */
export function QuotationNumericInput({
  value, label, visibleLabel, min, max, integer = false, decimals = 2,
  disabled = false, className, title, bare = false, onCommit,
}: Props) {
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
    const next = parseQuotationNumeric(raw, min, max, integer, decimals);
    if (next === null) {
      setRaw(format(value));
      setInvalid(true);
      return;
    }
    if (next !== value && onCommit(next) === false) {
      setRaw(format(value));
      setInvalid(true);
      return;
    }
    // La fuente de verdad es el padre. Si el cambio abre una confirmación
    // WBS, cancelar debe seguir mostrando las HH vigentes, no las propuestas.
    // Cuando el padre acepte el cambio, useEffect recibirá el nuevo value.
    setRaw(format(value));
    setInvalid(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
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

  const common = {
    type: 'text' as const,
    inputMode: integer ? 'numeric' as const : 'decimal' as const,
    'aria-label': label,
    'aria-invalid': invalid,
    title: title ?? 'Borra y escribe el número. Intro para aplicar; Esc para cancelar.',
    disabled,
    value: raw,
    onFocus: () => { editing.current = true; },
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      setRaw(event.target.value);
      setInvalid(false);
    },
    onBlur: commit,
    onKeyDown,
  };

  if (bare) {
    return <input {...common} className={className} />;
  }
  return <TextField {...common} className={className} label={visibleLabel}
    errorText={invalid ? 'Valor inválido. Rango permitido: ' + min + ' a ' + max + '.' : undefined} />;
}
