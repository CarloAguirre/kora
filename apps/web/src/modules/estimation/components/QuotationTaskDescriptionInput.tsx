import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import styles from './QuotationPhaseWorkspace.module.css';

type Props = {
  value: string;
  label: string;
  disabled: boolean;
  onCommit?: (description: string) => boolean | void;
};

/** Edición multilinea local: las descripciones pueden incluir enlaces,
 * saltos de línea y detalles por perfil. Solo conciliamos al salir del campo
 * o al pulsar Ctrl/Cmd+Intro; Escape conserva el texto anterior.
 */
export function QuotationTaskDescriptionInput({
  value, label, disabled, onCommit,
}: Props) {
  const [raw, setRaw] = useState(value);
  const [invalid, setInvalid] = useState(false);
  const editing = useRef(false);
  const discardBlur = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!editing.current) {
      setRaw(value);
      setInvalid(false);
    }
  }, [value]);

  useEffect(() => {
    const node = inputRef.current;
    if (!node) return;
    node.style.height = 'auto';
    node.style.height = Math.max(78, Math.min(node.scrollHeight, 240)) + 'px';
  }, [raw]);

  const commit = () => {
    editing.current = false;
    if (discardBlur.current) {
      discardBlur.current = false;
      setRaw(value);
      setInvalid(false);
      return;
    }
    const next = raw.trim();
    if (next === value) {
      setRaw(value);
      setInvalid(false);
      return;
    }
    if (next.length > 4000 || onCommit?.(next) === false) {
      setRaw(value);
      setInvalid(true);
      return;
    }
    // La fuente de verdad es el borrador confirmado por el padre; así no
    // queda una descripción ficticia si el backend/conciliación rechaza la edición.
    setRaw(value);
    setInvalid(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      discardBlur.current = true;
      editing.current = false;
      setRaw(value);
      setInvalid(false);
      event.currentTarget.blur();
    } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      event.currentTarget.blur();
    }
  };

  return (
    <textarea ref={inputRef} className={styles.taskDescriptionInput}
      aria-label={label} aria-invalid={invalid}
      rows={3} maxLength={4000}
      placeholder="Sin descripción"
      title={disabled ? 'Descripción detallada de la tarea' :
        'Editar descripción. Ctrl+Enter para aplicar, Escape para cancelar.'}
      value={raw} readOnly={disabled}
      onFocus={() => { editing.current = true; }}
      onChange={(event) => { setRaw(event.target.value); setInvalid(false); }}
      onKeyDown={onKeyDown} onBlur={commit}
    />
  );
}
