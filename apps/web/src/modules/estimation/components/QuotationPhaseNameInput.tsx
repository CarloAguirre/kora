import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import styles from './QuotationPhaseWorkspace.module.css';

type Props = {
  value: string;
  disabled?: boolean;
  onCommit: (name: string) => boolean | void;
};

/**
 * El título comercial no debe recalcular la EDT por cada carácter: los
 * contratos normalizan espacios finales, necesarios mientras se escribe
 * la siguiente palabra. Mantener el valor temporal hasta blur/Intro.
 */
export function QuotationPhaseNameInput({ value, disabled = false, onCommit }: Props) {
  const [raw, setRaw] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const editing = useRef(false);
  const discardBlur = useRef(false);

  // Actualizaciones externas (guardar, deshacer o cambiar la versión) solo
  // reemplazan el texto cuando el usuario no está editando este input.
  useEffect(() => {
    if (!editing.current) {
      setRaw(value);
      setError(null);
    }
  }, [value]);

  const commit = () => {
    editing.current = false;
    if (discardBlur.current) {
      discardBlur.current = false;
      return;
    }
    const normalized = raw.trim();
    if (!normalized) {
      setRaw(value);
      setError('El nombre de la fase no puede estar vacío.');
      return;
    }
    if (normalized !== value && onCommit(normalized) === false) {
      setRaw(value);
      setError('No se pudo actualizar el nombre de la fase.');
      return;
    }
    setRaw(normalized);
    setError(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      event.currentTarget.blur();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      discardBlur.current = true;
      editing.current = false;
      setRaw(value);
      setError(null);
      event.currentTarget.blur();
    }
  };

  return (
    <>
      <input type="text" value={raw} disabled={disabled} maxLength={300}
        aria-invalid={Boolean(error)}
        title="Escribe el nombre completo. Intro o salir del campo para aplicarlo; Esc para cancelar."
        onFocus={() => { editing.current = true; }}
        onChange={(event) => {
          setRaw(event.target.value);
          setError(null);
        }}
        onBlur={commit} onKeyDown={handleKeyDown}
      />
      {error && <span role="alert" className={styles.phaseNameError}>
        {error}
      </span>}
    </>
  );
}
